// QuickPay lab config: VULNERABLE build.
// Paste the firebaseConfig snippet from Firebase Console > Project settings > Your apps.
// (The Firebase web apiKey is meant to be public. It identifies the project, it does not authorize anything.)
export const firebaseConfig = {
  apiKey: "REPLACE_ME",
  authDomain: "REPLACE_ME.firebaseapp.com",
  projectId: "REPLACE_ME",
  appId: "REPLACE_ME",
};

// BUG 2: a Gemini key shipped to every browser that loads this page.
// Unlike the Firebase apiKey above, this one IS a credential: whoever holds it spends your quota.
export const GEMINI_API_KEY = "REPLACE_WITH_AI_STUDIO_KEY";

// Use any model that AI Studio shows as available on your key's tier.
export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// BUG 3: the "Account assistant" backend (agent-server/vulnerable.js).
// On your laptop: http://localhost:8787 (stage-driven; for a big room do not tunnel it, see README step 4).
export const AGENT_URL = "http://localhost:8787";
