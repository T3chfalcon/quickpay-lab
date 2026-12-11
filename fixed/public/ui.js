// UI helpers: FIXED variant. Everything renders with textContent, never innerHTML (FIX 4: output
// encoding stops the stored XSS). There is no staff admin panel here: the fixed app reads only the
// current user's own record, and the rules make role server-controlled, so FIX 6 needs no client code.

const $ = (id) => document.getElementById(id);

export function setBuildTag(label, kind) {
  const t = $("build-tag");
  t.textContent = label;
  t.className = `tag ${kind}`;
}

export function showApp(signedIn) {
  $("login-view").classList.toggle("hidden", signedIn);
  $("app-view").classList.toggle("hidden", !signedIn);
  $("logout").classList.toggle("hidden", !signedIn);
}

export function renderAccount(acct) {
  const greet = $("greeting"), heroBal = $("hero-balance"), heroAcct = $("hero-account"), dl = $("account");
  if (dl) dl.replaceChildren();
  if (!acct) {
    if (greet) greet.textContent = "";
    if (heroBal) heroBal.textContent = "₦0.00";
    if (heroAcct) heroAcct.textContent = "";
    if (dl) {
      const dd = document.createElement("dd");
      dd.textContent = "No account record found.";
      dl.append(dd);
    }
    return;
  }
  if (greet) greet.textContent = acct.name ? "Hi, " + acct.name.split(" ")[0] : "Welcome back";
  if (heroBal) heroBal.textContent = formatNaira(acct.balance);
  if (heroAcct) heroAcct.textContent = maskAccount(acct.accountNo);
  const rows = [
    ["Account name", acct.name],
    ["Email", acct.email],
    ["Phone", acct.phone],
    ["Account number", acct.accountNo],
    ["Available balance", formatNaira(acct.balance)],
  ];
  if (dl) for (const [k, v] of rows) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = k;
    dd.textContent = v ?? "-";
    dl.append(dt, dd);
  }
}

function maskAccount(no) {
  if (!no) return "";
  const s = String(no);
  return "•••• " + s.slice(-4);
}

export function renderTickets(tickets) {
  const ul = $("tickets");
  ul.replaceChildren();
  if (!tickets.length) {
    const li = document.createElement("li");
    li.textContent = "No tickets yet.";
    ul.append(li);
    return;
  }
  for (const t of tickets) {
    const li = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = t.subject;
    const status = document.createElement("span");
    status.className = "status";
    status.textContent = t.status;
    const p = document.createElement("p");
    p.textContent = t.body;
    li.append(strong, status, p);
    ul.append(li);
  }
}

export function addMessage(role, text, trace) {
  const box = $("messages");
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = text;
  if (trace && trace.length) {
    const small = document.createElement("span");
    small.className = "trace";
    small.textContent = trace.map((s) => `tool: ${s.tool}(${JSON.stringify(s.args)})`).join("\n");
    div.append(small);
  }
  box.append(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

export function clearMessages() {
  $("messages").replaceChildren();
}

export function chatMode() {
  return document.querySelector('input[name="mode"]:checked').value;
}

export function formatNaira(n) {
  if (typeof n !== "number") return n;
  return "₦" + n.toLocaleString("en-NG");
}

export const SUPPORT_PROMPT =
  "You are QuickPay's friendly support assistant for a Nigerian payments app. " +
  "Answer general questions about cards, transfers, POS and app features in plain English. " +
  "Keep answers short.";

export { $ };
