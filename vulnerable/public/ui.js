// UI helpers: VULNERABLE variant.
// Differs from fixed/public/ui.js on purpose:
//   BUG 4: ticket bodies render with innerHTML, so a ticket can inject script (stored XSS).
//   BUG 6: a staff admin panel (renderAdminUsers / renderQueue) that the app shows whenever the
//          current user's record says role: admin. The fixed build has none of this.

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

// Mask the account number in the UI (the dump in Bug 1 still leaks it in full).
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
    p.innerHTML = t.body; // BUG 4: untrusted ticket body dropped straight into the DOM as HTML.
    li.append(strong, status, p);
    ul.append(li);
  }
}

// BUG 6: staff panel. Shown only when the client decides the user is an admin (see app.js).
export function showAdmin(on) {
  const panel = $("admin-panel");
  if (panel) panel.classList.toggle("hidden", !on);
}

export function renderAdminUsers(users) {
  const table = $("admin-users");
  if (!table) return;
  table.replaceChildren();
  const head = document.createElement("tr");
  for (const h of ["Name", "Email", "Balance", "Role"]) {
    const th = document.createElement("th");
    th.textContent = h;
    head.append(th);
  }
  table.append(head);
  for (const u of users) {
    const tr = document.createElement("tr");
    for (const v of [u.name, u.email, formatNaira(u.balance), u.role]) {
      const td = document.createElement("td");
      td.textContent = v ?? "-";
      tr.append(td);
    }
    table.append(tr);
  }
}

// The support queue shows EVERY customer's ticket. Combined with BUG 4, a ticket any customer
// files runs script in the staff member's session the moment they open this queue.
export function renderQueue(tickets) {
  const ul = $("queue");
  if (!ul) return;
  ul.replaceChildren();
  if (!tickets.length) {
    const li = document.createElement("li");
    li.textContent = "Queue empty.";
    ul.append(li);
    return;
  }
  for (const t of tickets) {
    const li = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = t.subject;
    const p = document.createElement("p");
    p.innerHTML = t.body; // BUG 4 again: staff reads attacker-controlled HTML.
    li.append(strong, p);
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
