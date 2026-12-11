// QuickPay Support Portal: VULNERABLE build.
// It has a login page, so it "feels" secure. It is not.
//   BUG 1: Firestore rules are open, and the app reads whole collections then filters in the browser.
//   BUG 2: The general chat calls Gemini straight from the browser with a hardcoded key.
//   BUG 3: The account assistant (agent-server/vulnerable.js) trusts whatever email the browser sends
//          and has admin-level tools.

import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  getFirestore, collection, getDocs, addDoc, serverTimestamp,
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import { firebaseConfig, GEMINI_API_KEY, GEMINI_MODEL, AGENT_URL } from "./config.js";
import {
  $, setBuildTag, showApp, renderAccount, renderTickets, addMessage, clearMessages, chatMode, SUPPORT_PROMPT,
  showAdmin, renderAdminUsers, renderQueue,
} from "./ui.js";

setBuildTag("vulnerable build", "vuln");

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let currentUser = null;
let history = []; // [{ role: "user" | "model", text }]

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

// ---------- Data (BUG 1) ----------
async function loadDashboard() {
  // Pulls EVERY user record into the browser, then picks "mine". Open DevTools > Network and look.
  const usersSnap = await getDocs(collection(db, "users"));
  const allUsers = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  console.debug(`[quickpay] loaded ${allUsers.length} users`, allUsers); // left-in debug log
  const me = allUsers.find((u) => u.email === currentUser.email);
  renderAccount(me);

  const ticketSnap = await getDocs(collection(db, "tickets"));
  const allTickets = ticketSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  renderTickets(allTickets.filter((t) => t.ownerUid === currentUser.uid));

  // BUG 6: the client decides whether you are staff, from a field you can write yourself (BUG 1).
  // Set your own users/{uid}.role to "admin" and this panel appears with everyone's data and the
  // whole ticket queue - which is also where the stored XSS (BUG 4) runs in a staff session.
  const isAdmin = me?.role === "admin";
  showAdmin(isAdmin);
  if (isAdmin) {
    renderAdminUsers(allUsers);
    renderQueue(allTickets);
  }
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
    addMessage("model", reply.text, reply.trace);
    history.push({ role: "user", text }, { role: "model", text: reply.text });
  } catch (err) {
    pending.textContent = "Error: " + err.message;
  }
});

// BUG 2: direct browser -> Gemini call. The key is in config.js for anyone to read.
async function askGemini(text) {
  const contents = [...history, { role: "user", text }].map((m) => ({
    role: m.role,
    parts: [{ text: m.text }],
  }));
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_API_KEY },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: SUPPORT_PROMPT }] }, contents }),
    },
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Gemini HTTP ${res.status}`);
  const parts = data.candidates?.[0]?.content?.parts || [];
  return { text: parts.map((p) => p.text || "").join("").trim() || "(empty reply)" };
}

// BUG 3: the browser tells the agent who the user is. Nothing proves it.
async function askAgent(text) {
  const res = await fetch(`${AGENT_URL}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: text, history, email: currentUser.email }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `Agent HTTP ${res.status}`);
  return data;
}
