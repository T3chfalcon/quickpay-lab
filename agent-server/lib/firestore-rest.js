// Firestore REST calls made AS THE END USER (Authorization: Bearer <Firebase ID token>).
// Security Rules run on every call, exactly as they would for the browser.
// This is what makes the fixed agent least-privilege: it cannot read more than the user can.

import { randomUUID } from "node:crypto";

const root = (projectId) =>
  `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;

function headers({ idToken, appCheckToken }) {
  const h = { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` };
  // Only needed if you also enforce App Check on Firestore.
  if (appCheckToken) h["X-Firebase-AppCheck"] = appCheckToken;
  return h;
}

function decodeValue(v) {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("nullValue" in v) return null;
  if ("mapValue" in v) return decodeFields(v.mapValue.fields || {});
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(decodeValue);
  return undefined;
}

export function decodeFields(fields = {}) {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decodeValue(v)]));
}

function encodeValue(v) {
  if (typeof v === "string") return { stringValue: v };
  if (typeof v === "boolean") return { booleanValue: v };
  if (Number.isInteger(v)) return { integerValue: String(v) };
  if (typeof v === "number") return { doubleValue: v };
  if (v === null) return { nullValue: null };
  throw new Error(`cannot encode ${typeof v}`);
}

async function check(res) {
  if (res.ok) return res.json();
  if (res.status === 403) throw new Error("permission denied by Firestore Security Rules");
  if (res.status === 404) return null;
  const body = await res.text();
  throw new Error(`Firestore ${res.status}: ${body.slice(0, 200)}`);
}

export async function getDocAsUser({ projectId, path, ...auth }) {
  const res = await fetch(`${root(projectId)}/${path}`, { headers: headers(auth) });
  const doc = await check(res);
  return doc ? decodeFields(doc.fields) : null;
}

export async function queryEqualsAsUser({ projectId, collection, field, value, limit = 20, ...auth }) {
  const res = await fetch(`${root(projectId)}:runQuery`, {
    method: "POST",
    headers: headers(auth),
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: { fieldFilter: { field: { fieldPath: field }, op: "EQUAL", value: encodeValue(value) } },
        limit,
      },
    }),
  });
  const rows = (await check(res)) || [];
  return rows.filter((r) => r.document).map((r) => decodeFields(r.document.fields));
}

// Creates a doc with createdAt = server REQUEST_TIME (so the rules check createdAt == request.time passes).
export async function createAsUser({ projectId, collection, data, ...auth }) {
  const id = randomUUID().replace(/-/g, "").slice(0, 20);
  const name = `projects/${projectId}/databases/(default)/documents/${collection}/${id}`;
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encodeValue(v)]));
  const res = await fetch(`${root(projectId)}:commit`, {
    method: "POST",
    headers: headers(auth),
    body: JSON.stringify({
      writes: [{
        update: { name, fields },
        currentDocument: { exists: false },
        updateTransforms: [{ fieldPath: "createdAt", setToServerValue: "REQUEST_TIME" }],
      }],
    }),
  });
  await check(res);
  return { id };
}
