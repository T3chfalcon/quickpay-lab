// QuickPay lab config: FIXED build.
export const firebaseConfig = {
  apiKey: "REPLACE_ME",
  authDomain: "REPLACE_ME.firebaseapp.com",
  projectId: "REPLACE_ME",
  appId: "REPLACE_ME",
};

// No Gemini key here any more. The general chat goes through Firebase AI Logic,
// which holds the key server-side and only answers requests with a valid App Check token.

// reCAPTCHA v3 SITE key (public by design). Create it at https://www.google.com/recaptcha/admin
// and register the same key's SECRET in Firebase Console > Security > App Check > your web app.
export const RECAPTCHA_V3_SITE_KEY = "REPLACE_ME";

export const GEMINI_MODEL = "gemini-3.5-flash-lite";

// agent-server/fixed.js. Local: http://localhost:8788. Attendees / Cloud Run: the https URL.
export const AGENT_URL = "http://localhost:8788";
