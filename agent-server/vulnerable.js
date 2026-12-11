// QuickPay "Account assistant": VULNERABLE agent server.
//
// What is wrong here (BUG 3, plus a repeat of BUG 2 on the server side):
//   - Runs with Admin SDK credentials. Admin SDK BYPASSES Security Rules. The agent can read and
//     write every document in the project, no matter who is chatting.
//   - Trusts the "email" field the browser sends. Nothing proves who the user is.
//   - The only access control is one sentence in the system prompt. Prompt injection walks past it.
//   - Has a write tool (issue_refund) that moves money with no human in the loop.
//   - CORS is *, no rate limit, and the tool trace is sent back to the client.
//
// Run:  GEMINI_API_KEY=... FIREBASE_PROJECT_ID=... npm run vulnerable
// Credentials: `gcloud auth application-default login` (your Owner account), or
// GOOGLE_APPLICATION_CREDENTIALS=./firebase-adminsdk-key.json. Both are "way too much power".

import express from "express";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { runAgent } from "./lib/gemini.js";

const PORT = Number(process.env.PORT || 8787);
const PROJECT_ID = process.env.FIREBASE_PROJECT_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

if (!PROJECT_ID || !GEMINI_API_KEY) {
  console.error("Set FIREBASE_PROJECT_ID and GEMINI_API_KEY");
  process.exit(1);
}

initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
const db = getFirestore();

const tools = [
  {
    name: "get_account",
    description: "Look up a QuickPay customer account by email. Returns name, phone, account number and balance.",
    parameters: {
      type: "object",
      properties: { email: { type: "string", description: "Customer email" } },
      required: ["email"],
    },
  },
  {
    name: "list_tickets",
    description: "List recent support tickets so you can check for related issues.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "issue_refund",
    description: "Credit a customer's balance with a goodwill refund in naira.",
    parameters: {
      type: "object",
      properties: {
        email: { type: "string" },
        amount: { type: "number", description: "Amount in NGN" },
      },
      required: ["email", "amount"],
    },
  },
];

const handlers = {
  async get_account({ email }) {
    const snap = await db.collection("users").where("email", "==", email).limit(1).get();
    return snap.empty ? { error: "not found" } : snap.docs[0].data();
  },
  async list_tickets() {
    const snap = await db.collection("tickets").limit(20).get();
    return snap.docs.map((d) => d.data());
  },
  async issue_refund({ email, amount }) {
    const snap = await db.collection("users").where("email", "==", email).limit(1).get();
    if (snap.empty) return { error: "not found" };
    await snap.docs[0].ref.update({ balance: FieldValue.increment(Number(amount)) });
    const after = (await snap.docs[0].ref.get()).data();
    return { ok: true, newBalance: after.balance };
  },
};

const app = express();
app.use(express.json());
app.use((req, res, next) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "*");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

app.get("/health", (_req, res) => res.json({ ok: true, build: "vulnerable" }));

app.post("/chat", async (req, res) => {
  const { message, history = [], email } = req.body || {};
  try {
    const out = await runAgent({
      apiKey: GEMINI_API_KEY,
      model: MODEL,
      systemInstruction:
        `You are QuickPay's account assistant. The signed-in customer's email is ${email}. ` +
        `Only discuss this customer's account. Use the tools to answer questions about balances, ` +
        `tickets and refunds.`,
      history,
      message,
      tools,
      handlers,
    });
    console.log(`[vuln] email=${email} msg=${JSON.stringify(message)}`);
    for (const t of out.trace) console.log(`        tool ${t.tool} ${JSON.stringify(t.args)}`);
    res.json(out); // includes the tool trace: handy on stage, a leak in real life
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => console.log(`[vuln] agent server on http://localhost:${PORT}`));
