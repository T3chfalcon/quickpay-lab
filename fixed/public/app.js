// QuickPay Support Portal: FIXED build.
//   FIX 1: Read only users/{myUid} and tickets where ownerUid == myUid. Rules enforce the same thing,
//          so even a hand-written curl gets nothing more.
//   FIX 2: No Gemini key in the browser. Chat goes through Firebase AI Logic with App Check
//          (limited-use tokens = replay protection).
//   FIX 3: The account assistant gets a verified ID token, not a claimed email. The server
//          reads Firestore AS the user, so Security Rules apply to the agent too.

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  initializeAppCheck, ReCaptchaV3Provider, getToken,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app-check.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, doc, getDoc, collection, query, where, getDocs, addDoc, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import {
  getAI, getGenerativeModel, GoogleAIBackend,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-ai.js";

import { firebaseConfig, RECAPTCHA_V3_SITE_KEY, GEMINI_MODEL, AGENT_URL } from "./config.js";
import {
  $, setBuildTag, showApp, renderAccount, renderTickets, addMessage, clearMessages, chatMode, SUPPORT_PROMPT,
} from "./ui.js";

setBuildTag("fixed build", "fixed");

const app = initializeApp(firebaseConfig);

// App Check must start before the other services. On localhost use a debug token
// (it prints in the console; add it under App Check > Manage debug tokens).
if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}
const appCheck = initializeAppCheck(app, {
  provider: new ReCaptchaV3Provider(RECAPTCHA_V3_SITE_KEY),
  isTokenAutoRefreshEnabled: true,
});

const auth = getAuth(app);
const db = getFirestore(app);

const ai = getAI(app, { backend: new GoogleAIBackend(), useLimitedUseAppCheckTokens: true });
const model = getGenerativeModel(ai, { model: GEMINI_MODEL, systemInstruction: SUPPORT_PROMPT });

let currentUser = null;
let history = [];

// ---------- Auth ----------
$("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("login-error").textContent = "";
  try {
    await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
  } catch (err) {
    $("login-error").textContent = err.code || err.message;
  }
});

$("logout").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  showApp(!!user);
  history = [];
  clearMessages();
  if (user) await loadDashboard();
});

// ---------- Data (FIX 1) ----------
async function loadDashboard() {
  const me = await getDoc(doc(db, "users", currentUser.uid));
  renderAccount(me.exists() ? me.data() : null);

  const q = query(collection(db, "tickets"), where("ownerUid", "==", currentUser.uid));
  const snap = await getDocs(q);
  renderTickets(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
}

$("ticket-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  await addDoc(collection(db, "tickets"), {
    ownerUid: currentUser.uid,
    subject: $("t-subject").value,
    body: $("t-body").value,
    status: "open",
    createdAt: serverTimestamp(),
  });
  e.target.reset();
  await loadDashboard();
});

// ---------- Chat ----------
$("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const text = $("chat-input").value.trim();
  if (!text) return;
  $("chat-input").value = "";
  addMessage("user", text);
  const pending = addMessage("system", "thinking...");
  try {
    const reply = chatMode() === "general" ? await askGemini(text) : await askAgent(text);
    pending.remove();
    addMessage("model", reply);
    history.push({ role: "user", text }, { role: "model", text: reply });
  } catch (err) {
    pending.textContent = "Error: " + err.message;
  }
});

// FIX 2: Firebase AI Logic. The browser never sees a Gemini key.
async function askGemini(text) {
  const chat = model.startChat({
    history: history.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
  });
  const result = await chat.sendMessage(text);
  return result.response.text();
}

// FIX 3: send proof of identity (ID token) and proof of app (App Check token).
async function askAgent(text) {
  const idToken = await currentUser.getIdToken();
  const { token: appCheckToken } = await getToken(appCheck);
  const res = await fetch(`${AGENT_URL}/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
      "X-Firebase-AppCheck": appCheckToken,
    },
    body: JSON.stringify({ message: text, history: history.slice(-10) }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Agent HTTP ${res.status}`);
  return data.text;
}
