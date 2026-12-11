# Firebase + Gemini security checklist

Run this on your own projects. Each item has a quick test.

## Firestore and Storage rules

- [ ] No `if true` and no test-mode date rule anywhere. Test: `curl "https://firestore.googleapis.com/v1/projects/<id>/databases/(default)/documents/<collection>"` should return 403.
- [ ] Rules start from deny and open per collection, per owner (`request.auth.uid == ...`).
- [ ] Sensitive fields (balance, role, isAdmin, plan) are not writable from clients. Check write rules, not just read rules.
- [ ] Creates validate shape: `keys().hasOnly([...])`, types, sizes, `ownerUid == request.auth.uid`.
- [ ] Your app never fetches a whole collection and filters in JS.
- [ ] Storage: no public buckets. Test: `curl "https://firebasestorage.googleapis.com/v0/b/<bucket>/o"` should return 403.
- [ ] Rules have tests in the Emulator Suite and run in CI.

## API keys and secrets

- [ ] No Gemini (or any AI) key in frontend code, mobile apps or public repos. Search your built JS, not just source.
- [ ] Browser and mobile AI calls go through Firebase AI Logic or your own backend.
- [ ] Any key that was ever public is deleted and replaced, not just removed from code.
- [ ] Old unrestricted Google API keys are restricted to the APIs they need, or replaced.
- [ ] Server-side keys live in Secret Manager, not in env files or the repo.
- [ ] No secret lives in a client-readable database. Moving a key from frontend JS into Firestore or RTDB is not hiding it. Test: `curl` the collection and grep for secrets.
- [ ] Budget alerts and quota caps are set on every project with AI APIs.

## Output encoding and client-side trust

- [ ] Untrusted data (user input, stored records, AI output) renders with `textContent` or proper escaping, never `innerHTML`. Encode on output, do not try to block HTML on input.
- [ ] A Content-Security-Policy that forbids inline event handlers is set, as defense in depth against stored XSS.
- [ ] The client never decides authorization from a field it can write (`role`, `isAdmin`, `plan`). The server decides; the UI only reflects it.
- [ ] Privilege fields are server-owned: a client cannot set its own role, and rules reject writes to them.
- [ ] Data read by a browser and data read by an LLM are both untrusted. The same stored string can carry an XSS payload for a human and a prompt injection for a model.

## App Check

- [ ] App Check is enforced for Firebase AI Logic (Security > App Check > APIs).
- [ ] Consider enforcing it for Firestore, Storage and your own backends too.
- [ ] Limited-use tokens (replay protection) on for AI Logic.
- [ ] You know App Check proves "my app", not "this user". It never replaces rules or auth.

## AI agents and IAM

- [ ] The agent gets user identity from a verified token, never from the request body or the prompt.
- [ ] Tools do not take a user id or email the model can choose.
- [ ] The agent reads data with the user's permissions where possible, so rules still apply.
- [ ] No tool can move money, delete data or email customers without a human approval step.
- [ ] Tool results and documents are treated as untrusted input (indirect prompt injection).
- [ ] Each backend or agent runs as its own service account with only the roles it needs. Not the default compute account, not Editor, not Owner.
- [ ] Rate limits and size limits on every AI endpoint. CORS allowlist, not `*`.
- [ ] Tool traces and system prompts are not sent back to the client.
- [ ] Agent tool calls are logged so you can see what it did.

## After any finding

- [ ] Rotate exposed credentials first, then fix code.
- [ ] Check Firestore usage and Gemini usage graphs for activity you did not cause.
