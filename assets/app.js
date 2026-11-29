/* MacAttribute.app — UI. Plain script (no build step) so the library also works from file://. */
(function () {
"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const Graph = window.MacAttributeGraph, Demo = window.MacAttributeDemo;
const ICON = {
  book: '<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  wrench: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  pack: '<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.7 5 7.7-5"/><path d="m7.5 4.27 9 5.15"/>',
  cloud: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/><path d="m9 15 2 2 4-4"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
};
const svg = k => `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
const SITE = "https://macattribute.app";

/* ================= library ================= */
const LIB = window.MACATTRIBUTE_LIBRARY || { attributes: [], packs: [] };
const ATTRS = LIB.attributes.map(a => ({ id: a.id, name: a.name, cat: a.category, type: a.dataType, ctx: a.executionContext, ver: a.version,
  desc: a.description, out: a.exampleOutput, script: a.script, os: a.minimumOS, status: a.status, path: a.path, author: a.author,
  refs: a.references || [], actions: a.actions || [],
  changelog: a.changelog || [{ version: a.version, date: "", changes: "Initial release." }] }));
const byId = id => ATTRS.find(a => a.id === id);
const PACKS = LIB.packs.map(p => ({ id: p.id, n: p.name, d: p.description, ids: p.attributes }));
const cmpVer = (a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
/* Every deployed library attribute carries a marker so the app can track id + version in the tenant */
const markScript = (s, id, ver) => s.replace(/^(#![^\n]*\n)/, `$1# MacAttribute: ${id}@${ver} · ${SITE}\n`);
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function payload(a, prefix) {
  if (a.custom) return { displayName: prefix + a.name, attributeName: a.name, description: a.desc, type: a.type, ctx: a.ctx,
    fileName: slug(a.name) + ".sh", script: a.script, example: a.out };
  return { displayName: prefix + a.name, attributeName: a.name, description: `${a.desc}\nMacAttribute: ${a.id}@${a.ver} · ${SITE}`,
    type: a.type, ctx: a.ctx, fileName: a.id + ".sh", script: markScript(a.script, a.id, a.ver), example: a.out };
}

/* ================= state ================= */
const S = { view: "library", cat: "All", sel: ATTRS[0]?.id, picked: new Set(), tenant: null, deployed: null, loadErr: null, loading: false,
  dsel: null, dtab: "results", rq: "", rstate: "", run: new Map() };
const depByLib = id => (S.deployed || []).find(d => d.libId === id);
const depByTid = tid => (S.deployed || []).find(d => d.tid === tid);
const hasUpdate = d => { const a = d && d.libId && byId(d.libId); return !!(a && d.libVer && cmpVer(a.ver, d.libVer) > 0); };

function errText(e) {
  if (!e) return "Unknown error";
  if (e.status === 403) return `Access denied (403). Your account needs an Intune role that can read/write device scripts, and the app needs admin consent for the Graph permissions. Graph said: ${e.message}`;
  if (e.status === 401) return "Your sign-in expired. Sign in again.";
  if (/popup_window_error|empty_window_error/.test(e.errorCode || "")) return "Your browser blocked the Microsoft consent popup. Allow popups for this site, then click Deploy again.";
  if (/user_cancelled/.test(e.errorCode || "")) return "The Microsoft consent window was closed before write access was granted. Click Deploy again to retry.";
  if (/interaction_in_progress/.test(e.errorCode || "")) return "Another Microsoft sign-in window is still open. Finish or close it, then try again.";
  return (e.status ? `Graph ${e.status}${e.code ? " " + e.code : ""}: ` : "") + (e.message || String(e));
}

/* ================= tenant ================= */
/* Call synchronously inside a click handler, before any await: browsers only allow the
 * Microsoft consent popup when it opens directly from the click. */
function writeAccess() {
  return S.tenant && S.tenant.needsWriteConsent && S.tenant.needsWriteConsent() ? S.tenant.consentWrite() : Promise.resolve();
}
async function connect(provider) {
  S.tenant = provider; S.deployed = null; S.run.clear(); S.dsel = null; S.org = null; S.acctOpen = false;
  if (provider.organization) provider.organization().then(o => { if (S.tenant === provider) { S.org = o; renderAuth(); } }, () => {});
  renderAuth(); renderNav(); renderLib(); renderPacks();
  await loadDeployed();
}
async function loadDeployed() {
  if (!S.tenant) return;
  S.loading = true; S.loadErr = null; rerenderTenantViews();
  try { S.deployed = await S.tenant.list(); }
  catch (e) { S.loadErr = e; S.deployed = null; }
  S.loading = false; S.run.clear();
  renderNav(); renderLib(); renderPacks(); rerenderTenantViews();
}
async function runStates(tid, force) {
  const c = S.run.get(tid);
  if (c && !force && (c.states || c.promise)) return c.promise || c.states;
  const promise = S.tenant.runStates(tid).then(states => { S.run.set(tid, { states }); return states; },
    err => { S.run.set(tid, { err }); throw err; });
  S.run.set(tid, { promise });
  return promise;
}
function rerenderTenantViews() { if (S.view === "deploy") renderDeploy(); if (S.view === "fleet") renderFleet(); }
async function signOut() {
  const t = S.tenant; S.tenant = null; S.deployed = null; S.run.clear();
  try { sessionStorage.removeItem("macattribute.demo"); } catch (e) {}
  renderAuth(); renderNav(); renderLib(); renderPacks(); rerenderTenantViews();
  if (t && t.kind === "graph") await t.signOut(); else toast("Left the demo tenant");
}
async function signIn() {
  if (!Graph.configured()) { openConnect(); return; }
  try { await Graph.signIn(); } catch (e) { toast(errText(e)); openConnect(e); }
}
function startDemo() { try { sessionStorage.setItem("macattribute.demo", "1"); } catch (e) {} closeModal(); connect(Demo); toast("Demo tenant: sample data, nothing is sent anywhere"); }

/* ================= nav + auth ================= */
const NAV = [["library", "book", "Library", () => ATTRS.length + " attributes"], ["builder", "wrench", "Builder", () => "Templates & Jamf import"],
  ["packs", "pack", "Attribute Bundles", () => PACKS.length + " curated sets"],
  ["deploy", "cloud", "Deployments", () => !S.tenant ? "Sign in to Intune" : S.deployed ? S.deployed.length + " in your tenant" : S.loadErr ? "Could not load" : "Loading…"],
  ["fleet", "chart", "Fleet Explorer", () => S.tenant ? "Results across your Macs" : "Sign in to Intune"]];
function renderNav() {
  $("nav").innerHTML = NAV.map(([v, ic, t, s]) => `<button role="tab" data-v="${v}" aria-selected="${S.view === v}"><span class="ic">${svg(ic)}</span><div><div class="tt">${t}</div><div class="ts">${esc(s())}</div></div></button>`).join("");
}
function go(v) {
  S.view = v; renderNav();
  document.querySelectorAll(".view").forEach(x => x.classList.toggle("on", x.id === "v-" + v));
  history.replaceState(null, "", "#" + v);
  rerenderTenantViews();
  if (v === "library") fitList();
}
function renderAuth() {
  const a = S.tenant && S.tenant.account, demo = S.tenant && S.tenant.kind === "demo", o = S.org;
  $("auth").innerHTML = a
    ? `<div class="acct"><button class="conn" id="acctbtn" aria-haspopup="true" aria-expanded="${!!S.acctOpen}" title="${esc(o ? o.name + " · " + o.domain : a.username)}">
        <span class="dot"></span><span class="txt"><span class="l1">${esc(o ? o.name : demo ? "Demo tenant" : "Connected to Intune")}</span><span class="l2">${esc(o && o.domain ? o.domain : a.username)}</span></span>${svg("chev")}</button>
      ${S.acctOpen ? `<div class="acctmenu" role="menu">
        <div class="am-head"><div class="am-org">${esc(o ? o.name : demo ? "Demo tenant" : "Your tenant")}</div>${o && o.domain ? `<div class="am-dom">${esc(o.domain)}</div>` : ""}</div>
        <dl class="am-kv"><dt>Tenant ID</dt><dd><code>${esc(o ? o.id : a.tenant)}</code><button class="copy" data-copy="${esc(o ? o.id : a.tenant)}">Copy</button></dd>
          <dt>Signed in as</dt><dd>${esc(a.username)}</dd>${demo ? `<dt>Data</dt><dd>Sample data, nothing is sent to Intune</dd>` : ""}</dl>
        <div class="am-act"><button class="btn sm" data-act="signin">${demo ? "Sign in to your own tenant" : "Switch account"}</button><button class="btn sm" id="signout">${svg("out")}${demo ? "Leave demo" : "Sign out"}</button></div>
      </div>` : ""}</div>`
    : `<div class="authbtns"><button class="btn demo" data-act="demo" title="Explore with sample data. Nothing is sent to Intune.">Demo tenant</button><button class="btn primary" data-act="signin">Sign in to Intune</button></div>`;
  $("demobanner").style.display = demo ? "" : "none";
}
function needSignIn(what) {
  return `<div class="empty"><div class="big">Sign in to see ${what}</div>
    <p>MacAttribute uses delegated Microsoft Graph permissions. It talks to Intune directly from your browser, with no MacAttribute server in between.</p>
    <div class="actions" style="justify-content:center"><button class="btn primary" data-act="signin">Sign in to Intune</button><button class="btn" data-act="demo">Explore a demo tenant</button></div>
    ${Graph.configured() && !Graph.builtinClient() ? `<p style="margin:14px 0 0"><button class="linkbtn" data-act="connect">Change Client ID</button></p>` : ""}</div>`;
}
const loadingHtml = t => `<div class="loading"><span class="spin"></span>${esc(t)}</div>`;

/* ---- connect / app registration ---- */
function openConnect(err) {
  const builtin = Graph.builtinClient(), local = location.protocol === "file:";
  openModal(`${dh("Connect to Intune", "Sign in with your own Entra ID account. Tokens stay in your browser.")}
  <div class="db">
    ${err ? `<div class="errbox"><b>Sign-in failed.</b> ${esc(errText(err))}</div>` : ""}
    ${local ? `<div class="errbox"><b>Opened from a file.</b> Microsoft sign-in needs http(s). Run <code>./scripts/serve.sh</code> and open <code>http://localhost:5180/</code>.</div>` : ""}
    ${builtin ? `<p class="hint">This site has a built-in app registration. Sign in, and a Global Administrator approves the permissions once for your tenant.</p>` : `
    <p class="hint" style="margin-top:0">This copy of MacAttribute has no built-in app registration, so use your own (one-time, about 3 minutes):</p>
    <ol class="steplist">
      <li>Entra admin center → <b>App registrations</b> → New registration. Name it <code>MacAttribute</code>, single tenant.</li>
      <li>Platform <b>Single-page application</b>, redirect URI <code>${esc(Graph.redirectUri())}</code></li>
      <li>API permissions → Microsoft Graph → <b>Delegated</b>: <code>DeviceManagementScripts.ReadWrite.All</code>, <code>DeviceManagementManagedDevices.Read.All</code>, <code>Group.Read.All</code> → Grant admin consent.</li>
      <li>Paste the Application (client) ID and Directory (tenant) ID below.</li>
    </ol>
    <div class="field"><label for="cid">Application (client) ID</label><input type="text" id="cid" value="${esc(Graph.clientId())}" placeholder="00000000-0000-0000-0000-000000000000"></div>
    <div class="field"><label for="tid">Directory (tenant) ID or domain</label><input type="text" id="tid" value="${esc(Graph.tenantId() === "organizations" ? "" : Graph.tenantId())}" placeholder="contoso.onmicrosoft.com"></div>
    <p class="hint">Saved in this browser only.</p>`}
  </div>
  <div class="df"><button class="btn" data-act="demo">Explore a demo tenant instead</button><span class="grow"></span><button class="btn" data-act="close">Cancel</button>
    <button class="btn primary" data-act="${builtin ? "dosignin" : "saveclient"}" ${local ? "disabled" : ""}>Sign in</button></div>`);
}

/* ================= library view ================= */
const CATS = ["All", ...new Set(ATTRS.map(a => a.cat))];
/* Attributes in the CIS bundle get a small mark in the list and detail, and match a "cis" search */
const CIS = new Set((PACKS.find(p => p.id === "cis-baseline") || { ids: [] }).ids);
const cisPill = id => CIS.has(id) ? `<span class="pill cis" title="Part of the CIS Benchmark Check bundle">CIS</span>` : "";
function libRows() {
  const q = $("q").value.toLowerCase();
  return ATTRS.filter(a => (S.cat === "All" || a.cat === S.cat) && (!q || (a.name + a.desc + a.cat + a.id + (CIS.has(a.id) ? " cis" : "")).toLowerCase().includes(q)));
}
function depPill(id) {
  const d = depByLib(id); if (!d) return "";
  return hasUpdate(d) ? `<span class="pill warn">Tenant v${esc(d.libVer)}</span>` : `<span class="pill good">Deployed</span>`;
}
function renderLib() {
  $("cats").innerHTML = CATS.map(c => `<button class="chip${c === S.cat ? " on" : ""}" data-cat="${esc(c)}" aria-pressed="${c === S.cat}">${esc(c)}<span class="n">${c === "All" ? ATTRS.length : ATTRS.filter(a => a.cat === c).length}</span></button>`).join("");
  const rows = libRows();
  if (rows.length && !rows.some(a => a.id === S.sel)) S.sel = rows[0].id;
  const n = S.picked.size;
  $("list").innerHTML = rows.map(a => `<div class="item${a.id === S.sel && (!n || S.peek) ? " sel" : ""}${S.picked.has(a.id) ? " picked" : ""}" data-id="${a.id}">
    <input type="checkbox" data-pick="${a.id}" ${S.picked.has(a.id) ? "checked" : ""} aria-label="Select ${esc(a.name)}">
    <div class="body"><div class="t">${esc(a.name)}<span class="grow"></span>${depPill(a.id)}${cisPill(a.id)}<span class="pill type">${a.type}</span></div>
    <div class="d">${esc(a.desc)}</div></div></div>`).join("") || `<div class="hint">No attributes match.</div>`;
  fitList();
  if (n && !S.peek) { renderSelection(rows); return; }
  const a = byId(S.sel);
  if (!rows.length || !a) { $("detail").innerHTML = `<div class="hint">Nothing selected.</div>`; return; }
  const d = depByLib(a.id);
  $("detail").innerHTML = (n ? `<div class="selbanner"><div><b>${n} attribute${n > 1 ? "s" : ""} selected</b><span>${S.picked.has(a.id) ? "This one is in the selection" : "This one is not in the selection"}</span></div><span class="grow"></span>
      ${S.picked.has(a.id) ? `<button class="btn sm" data-act="unpick" data-id="${a.id}">Remove</button>` : `<button class="btn sm" data-act="pickone" data-id="${a.id}">+ Add to selection</button>`}
      <button class="btn sm" data-act="selback">← Back to selection</button><button class="btn sm primary" data-act="bulkdeploy">Deploy ${n}…</button></div>` : "") + `
    <h3>${esc(a.name)}</h3>
    <div class="meta"><span class="pill blue">${esc(a.cat)}</span>${cisPill(a.id)}<span class="pill type">${a.type}</span><span class="pill">${a.ctx === "user" ? "User context" : "Runs as root"}</span><span class="pill">v${a.ver}</span>${a.status !== "stable" ? `<span class="pill warn">${esc(a.status)}</span>` : ""}${depPill(a.id)}</div>
    <p>${esc(a.desc)}</p>
    <dl class="kv"><dt>ID</dt><dd>${a.id}</dd><dt>Example output</dt><dd>${esc(a.out)}</dd><dt>Supported</dt><dd>macOS ${esc(a.os)}+</dd><dt>Source</dt><dd><a href="https://github.com/Simsen/MacAttribute/tree/main/${esc(a.path)}" target="_blank" rel="noopener noreferrer">${esc(a.path)}/</a></dd></dl>
    ${actionsBox(a)}
    <div class="code"><div class="bar"><span>${esc(a.path)}/script.zsh</span><button class="copy" data-copy="${esc(a.script)}">Copy</button></div><pre>${esc(a.script)}</pre></div>
    <div class="actions"><button class="btn" data-act="dl" data-id="${a.id}">Download</button><button class="btn" data-act="test" data-id="${a.id}">Test on this Mac…</button><button class="btn" data-act="customize" data-id="${a.id}">Customize</button>
      <button class="btn primary" data-act="deploy1" data-id="${a.id}">${d ? (hasUpdate(d) ? `Update to v${a.ver}…` : "Redeploy…") : "Deploy to Intune…"}</button></div>
    ${a.refs.length ? `<p class="refs">Inspired by ${a.refs.map(r => `<a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a>`).join(", ")}</p>` : ""}
    <section style="margin-top:18px"><h2>Version history</h2><ul class="versions">${a.changelog.map(c => `<li><b>v${esc(c.version)}</b> <span>${esc(c.date)}</span><br>${esc(c.changes)}</li>`).join("")}</ul></section>`;
}

/* Show 15 attributes, then scroll: size the list to end at the 15th item (items differ in height) */
const LIST_ROWS = 15;
function fitList() {
  const list = $("list"), items = list.querySelectorAll(".item");
  if (!list.offsetParent) return; // hidden view: measured again when Library opens
  if (getComputedStyle(list).overflowY === "visible" || items.length <= LIST_ROWS) { list.style.maxHeight = ""; list.classList.remove("more"); return; }
  const last = items[LIST_ROWS - 1];
  const top = list.getBoundingClientRect().top - list.scrollTop;
  list.style.maxHeight = Math.ceil(last.getBoundingClientRect().bottom - top + 24) + "px";
  list.classList.add("more");
}
window.addEventListener("resize", () => { if (S.view === "library") fitList(); });

/* "What to do with the result": per-attribute guidance from metadata.actions */
function actionsBox(a, compact) {
  if (!a || !a.actions.length) return "";
  const rows = a.actions.map(x => `<tr><td><span class="when">${esc(x.when)}</span></td><td>${esc(x.then)}</td></tr>`).join("");
  return `<div class="actbox${compact ? " compact" : ""}"><div class="acthead"><b>What to do with the result</b><button class="linkbtn" data-act="guide">How results drive policies and apps →</button></div>
    <table><tbody>${rows}</tbody></table></div>`;
}
function openGuide() {
  openModal(`${dh("Using attribute results in policies and apps", "Custom attributes measure. You decide what to change, and where.")}<div class="db guide">
    <ol class="gsteps">
      <li><strong class="gt">Measure first</strong><span>Deploy the attribute to all Macs, or the <b>Privacy Review</b> bundle, a week or two before you restrict anything. Results come in as each Mac runs the script and checks in.</span></li>
      <li><strong class="gt">Find the Macs that need action</strong><span>In <b>Fleet Explorer</b>, filter on a value (for example <code>Off</code> or <code>Not escrowed</code>) and sort the columns. Each attribute's <b>What to do with the result</b> table says what each value means.</span></li>
      <li><strong class="gt">Talk to the users</strong><span>Before you block something people use, such as iCloud Desktop &amp; Documents or AirDrop, export the list (<b>Export CSV</b>), tell the affected users, and give them an alternative such as OneDrive.</span></li>
      <li><strong class="gt">Act with a policy, app or script</strong><span>Assign the fix (FileVault policy, Defender, Company Portal, a Restrictions profile) to a group that contains those Macs. See the limits below.</span></li>
      <li><strong class="gt">Track progress</strong><span>Leave the attribute deployed. Device results and Fleet Explorer show the change as Macs report. <b>Export JSON/CSV</b> to share it or load it into Power BI.</span></li>
    </ol>
    <div class="glimit"><b>What Intune can and can't target on</b>
      <ul>
        <li><b>Assignment filters</b> for macOS support properties like model, OS version, CPU architecture, ownership and device name. They <b>can't read custom attribute values</b>. If a filter property already covers your case (for example Intel vs Apple silicon), use the filter directly.</li>
        <li><b>Entra dynamic groups</b> can't read custom attribute values either. They can read <code>extensionAttribute1–15</code> on the Entra device, so an automation (Azure Automation or a Logic App calling Microsoft Graph) can copy a result there and a dynamic group can pick it up.</li>
        <li><b>Simplest route</b>: export the Macs that need action and add them to a static Entra group, then assign the policy or app to that group. Remove them again once the attribute shows they're fixed.</li>
        <li><b>Compliance</b>: custom compliance for macOS was on Microsoft's 2026 roadmap. Check its current status on Microsoft Learn before you rely on attribute values for compliance.</li>
      </ul></div>
    <p class="hint">The measure-first approach is inspired by Oktay Sari's <a href="https://allthingscloud.blog/macos-impact-analysis-intune/" target="_blank" rel="noopener noreferrer">macOS Impact Analysis with Intune: Measure Twice, Restrict Once</a>.</p>
  </div><div class="df"><span class="grow"></span><button class="btn primary" data-act="close">Got it</button></div>`);
}

/* Right pane while several attributes are ticked: review them and deploy or export together */
function renderSelection(rows) {
  const sel = [...S.picked].map(byId).filter(Boolean), n = sel.length;
  const count = k => sel.filter(k).length;
  const types = ["string", "integer", "date"].map(t => [t, count(a => a.type === t)]).filter(x => x[1]).map(([t, c]) => `${c} ${t}`).join(" · ");
  const user = count(a => a.ctx === "user"), inT = count(a => depByLib(a.id)), upd = count(a => { const d = depByLib(a.id); return d && hasUpdate(d); }),
    pre = count(a => a.status !== "stable"), unpicked = rows.filter(a => !S.picked.has(a.id)).length;
  $("detail").innerHTML = `
    <div class="selhead"><div><h3>${n} attribute${n > 1 ? "s" : ""} selected</h3>
      <div class="hint">Review the scripts, then deploy them together with one assignment or export them as a bundle.</div></div>
      <button class="linkbtn" data-act="pickclear">Clear</button></div>
    <div class="meta"><span class="pill type">${types}</span>${user ? `<span class="pill">${user} in user context</span>` : ""}${inT ? `<span class="pill good">${inT} already in tenant</span>` : ""}${upd ? `<span class="pill warn">${upd} update${upd > 1 ? "s" : ""} available</span>` : ""}${pre ? `<span class="pill warn">${pre} preview</span>` : ""}</div>
    <ul class="sellist">${sel.map(a => { const open = S.selOpen === a.id; return `<li class="${open ? "open" : ""}">
      <div class="selrow"><button class="selname" data-act="selopen" data-id="${a.id}" aria-expanded="${open}"><span class="chev">${open ? "▾" : "▸"}</span>${esc(a.name)}</button>
        <span class="grow"></span>${depPill(a.id)}${cisPill(a.id)}<span class="pill type">${a.type}</span><span class="pill">${a.ctx === "user" ? "User" : "Root"}</span><span class="pill">v${a.ver}</span>
        <button class="iconbtn" data-act="unpick" data-id="${a.id}" title="Remove from selection" aria-label="Remove ${esc(a.name)}">×</button></div>
      ${open ? `<p>${esc(a.desc)}</p><div class="code"><div class="bar"><span>${esc(a.path)}/script.zsh</span><button class="copy" data-copy="${esc(a.script)}">Copy</button></div><pre>${esc(a.script)}</pre></div>` : ""}
    </li>`; }).join("")}</ul>
    ${unpicked ? `<button class="linkbtn" data-act="pickall">+ Add all ${rows.length} shown</button>` : ""}
    <div class="selfoot"><button class="btn" data-act="bulkdl">Export bundle</button>
      <button class="btn primary big" data-act="bulkdeploy">Deploy ${n} to Intune…</button></div>`;
}

/* ================= builder ================= */
const TPL = {
  appver: { type: "string", name: "app-version", label: "Microsoft Edge Version", hint: "Reads CFBundleShortVersionString from the app bundle and returns Not installed when the app is missing.",
    fields: [["path", "App path", "/Applications/Microsoft Edge.app"]], ex: "131.0.2903.70",
    gen: f => `APP=${q(f.path)}\nif [[ -d "$APP" ]]; then\n  /usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$APP/Contents/Info.plist" 2>/dev/null || echo "Unknown"\nelse\n  echo "Not installed"\nfi` },
  appinst: { type: "string", name: "app-installed", label: "Microsoft Edge Installed", hint: "A simple Installed / Not installed value, handy for dynamic group rules.",
    fields: [["path", "App path", "/Applications/Microsoft Edge.app"]], ex: "Installed",
    gen: f => `[[ -d ${q(f.path)} ]] && echo "Installed" || echo "Not installed"` },
  pkg: { type: "string", name: "pkg-receipt", label: "Defender Package Version", hint: "Queries the installer receipt database. Use this for agents and frameworks that aren't .app bundles.",
    fields: [["pkgid", "Package identifier", "com.microsoft.wdav"]], ex: "101.25092.0004",
    gen: f => `v=$(/usr/sbin/pkgutil --pkg-info ${q(f.pkgid)} 2>/dev/null | /usr/bin/awk '/^version:/ {print $2}')\necho \${v:-Not installed}` },
  plist: { type: "string", name: "plist-value", label: "MAU Update Channel", hint: "Reads a single key from a managed or local preference domain.",
    fields: [["domain", "Domain or plist path", "/Library/Managed Preferences/com.microsoft.autoupdate2"], ["key", "Key", "ChannelName"]], ex: "Current",
    gen: f => `v=$(/usr/bin/defaults read ${q(f.domain)} ${q(f.key)} 2>/dev/null)\necho \${v:-Not set}` },
  proc: { type: "string", name: "process-running", label: "Defender Daemon Running", hint: "Uses pgrep with an exact match on the process name.",
    fields: [["proc", "Process name", "wdavdaemon"]], ex: "Running",
    gen: f => `/usr/bin/pgrep -x ${q(f.proc)} >/dev/null && echo "Running" || echo "Not running"` },
  file: { type: "string", name: "path-exists", label: "MAU Folder Present", hint: "Checks for a file or folder at a fixed path.",
    fields: [["fpath", "Path", "/Library/Application Support/Microsoft/MAU2.0"]], ex: "Present",
    gen: f => `[[ -e ${q(f.fpath)} ]] && echo "Present" || echo "Missing"` },
};
/* Shell-quote user input so a path like  it's"$(rm -rf)  can never break out */
function q(s) { return "'" + String(s).replace(/'/g, "'\\''") + "'"; }
const B = { mode: "tpl", ctx: "system", type: "string", script: "", ex: "", file: "attribute.zsh", changes: [], nameTouched: false };
function renderFields() {
  const t = TPL[$("tpl").value];
  $("tplfields").innerHTML = t.fields.map(([k, l, v]) => `<div class="field"><label for="f-${k}">${l}</label><input type="text" id="f-${k}" data-f="${k}" value="${esc(v)}"></div>`).join("");
  $("tplhint").textContent = t.hint + " User input is shell-quoted automatically.";
  if (!B.nameTouched) $("bnm").value = t.label;
  gen();
}
function gen() {
  if (B.mode === "tpl") {
    const t = TPL[$("tpl").value], f = {};
    document.querySelectorAll("[data-f]").forEach(i => f[i.dataset.f] = i.value);
    B.script = `#!/bin/zsh\n# Generated by MacAttribute Builder — template: ${t.name}\n# Execution context: ${B.ctx === "user" ? "signed-in user" : "system (root)"} · Return type: ${t.type}\n${t.gen(f)}`;
    B.type = t.type; B.ex = t.ex; B.file = t.name + ".zsh"; B.changes = [];
  } else jamfConvert();
  $("bout").textContent = B.script || "# Paste a Jamf extension attribute or a script on the left";
  $("bname").textContent = B.file; $("btype").textContent = B.type; $("bctx").textContent = B.ctx === "user" ? "user" : "root";
  $("bex").textContent = B.ex; $("bexrow").style.display = B.ex ? "" : "none";
  $("bchanges").innerHTML = B.changes.map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join("");
  ["bdl", "btest", "bdeploy"].forEach(id => $(id).disabled = !B.script);
}
function jamfConvert() {
  const raw = $("jamfin").value.trim(); B.changes = []; B.ex = "";
  if (!raw) { B.script = ""; return; }
  let script = raw, name = "", type = B.type || "string";
  if (/^<\?xml|<extensionAttribute|<computer_extension_attribute/.test(raw)) {
    const doc = new DOMParser().parseFromString(raw, "application/xml");
    if (doc.querySelector("parsererror")) { B.script = ""; B.changes = [["warn", "Could not parse the XML. Paste the script instead."]]; return; }
    const t = s => doc.querySelector(s)?.textContent.trim() || "";
    name = t("displayName") || t("name");
    script = t("scriptContentsMac") || t("input_type > script") || t("script");
    const jt = (t("dataType") || t("data_type")).toLowerCase();
    type = jt.startsWith("int") ? "integer" : jt.startsWith("date") ? "date" : "string";
    B.changes.push(["fix", `Read Jamf XML export: “${name || "unnamed"}”, data type ${jt || "string"} → Intune ${type}`]);
    if (!script) { B.script = ""; B.changes.push(["warn", "No Mac script found in the XML. Popup-menu and directory-service EAs can't be converted."]); return; }
  }
  const n = (script.match(/<\/?result>/g) || []).length;
  script = script.replace(/<\/?result>/g, "");
  if (n) B.changes.push(["fix", `Removed ${n} <result> tag${n > 1 ? "s" : ""}. Intune uses the script's standard output as the value.`]);
  if (!/^#!/.test(script)) { script = "#!/bin/zsh\n" + script; B.changes.push(["fix", "Added #!/bin/zsh shebang"]); }
  if (/\/usr\/local\/jamf\/bin\/jamf|\bjamf\s+(recon|policy)/.test(script)) B.changes.push(["warn", "Calls the jamf binary, which won't exist on Intune-managed Macs"]);
  if (/\/Library\/Application Support\/JAMF/i.test(script)) B.changes.push(["warn", "Reads Jamf-specific paths that won't exist after migration"]);
  if (/\$[3-9]\b/.test(script)) B.changes.push(["warn", "Uses Jamf script parameters ($3+). Intune doesn't pass parameters, so hard-code the values."]);
  if (type === "date") B.changes.push(["warn", "Jamf dates use “YYYY-MM-DD hh:mm:ss”. Intune expects ISO 8601. Use: date -u +%Y-%m-%dT%H:%M:%SZ"]);
  if (/(^|[^/\w])(defaults|awk|grep|sed|cut)\s/m.test(script)) B.changes.push(["warn", "Uses binaries without absolute paths (e.g. defaults instead of /usr/bin/defaults). It will work, but absolute paths are safer under root."]);
  B.script = script; B.type = type; B.file = (name ? slug(name) : "imported-script") + ".zsh";
  if (name && !B.nameTouched) $("bnm").value = name;
}
function builderAttr() {
  const nm = $("bnm").value.trim() || "Custom attribute";
  return { id: "custom-" + slug(nm), name: nm, cat: "Custom", type: B.type, ctx: B.ctx, ver: "1.0.0",
    desc: B.mode === "jamf" ? "Imported or edited in MacAttribute Builder" : "Built from the " + TPL[$("tpl").value].name + " template in MacAttribute Builder",
    out: B.ex || "", script: B.script, status: "preview", custom: true };
}

/* ================= packs ================= */
function renderPacks() {
  const signed = !!(S.tenant && S.deployed);
  $("packlist").innerHTML = PACKS.map(p => {
    const n = p.ids.length, dep = p.ids.filter(depByLib), dn = dep.length, upd = dep.filter(i => hasUpdate(depByLib(i))).length, missing = n - dn;
    const status = !signed ? `<span class="pill blue">${n} attributes</span>`
      : dn === n ? `<span class="pkstat done">✓ All ${n} deployed</span>`
      : dn ? `<span class="pkstat part">${dn} of ${n} deployed</span>` : `<span class="pkstat none">Not deployed</span>`;
    const chips = p.ids.map(i => { const a = byId(i), d = depByLib(i);
      if (!signed || !d) return `<span class="pkchip">${esc(a?.name)}</span>`;
      return hasUpdate(d) ? `<span class="pkchip upd" title="Tenant runs v${esc(d.libVer)}, library has v${a.ver}">↑ ${esc(a.name)} <small>v${esc(d.libVer)} → v${a.ver}</small></span>`
        : `<span class="pkchip dep" title="Deployed as ${esc(d.displayName)}">✓ ${esc(a.name)}</span>`; }).join("");
    const primary = !signed || !dn ? `<button class="btn primary" data-act="packdeploy" data-p="${p.id}">Deploy bundle…</button>`
      : missing ? `<button class="btn primary" data-act="packdeploy" data-p="${p.id}" data-only="missing">Deploy ${missing} missing…</button>`
      : upd ? `<button class="btn primary" data-act="packdeploy" data-p="${p.id}" data-only="updates">Update ${upd}…</button>`
      : `<button class="btn" data-act="packdeploy" data-p="${p.id}">Redeploy…</button>`;
    return `<div class="card packrow${signed && dn === n ? " done" : ""}">
      <div class="pk-main">
        <div class="pk-title"><h3>${esc(p.n)}</h3>${status}${signed && upd ? `<span class="pkstat upd">${upd} update${upd > 1 ? "s" : ""}</span>` : ""}</div>
        <p>${esc(p.d)}</p>
        ${signed ? `<div class="pkbar" title="${dn} of ${n} deployed"><i style="width:${dn / n * 100}%"></i></div>` : ""}
        <div class="pkchips">${chips}</div>
      </div>
      <div class="pk-act">${primary}<div class="pk-sec"><button class="btn" data-act="packreview" data-p="${p.id}">Review scripts</button><button class="btn" data-act="packdl" data-p="${p.id}">Export</button></div></div>
    </div>`; }).join("");
}

/* ================= deployments ================= */
const ago = d => { if (!d) return "—"; const h = Math.round((Date.now() - d) / 3600e3); return h < 1 ? "just now" : h < 48 ? h + "h ago" : Math.floor(h / 24) + "d ago"; };
const fmtDate = s => s ? new Date(s).toISOString().slice(0, 10) : "";
const assignChips = d => (d.allDevices ? `<span class="gchip">All devices</span>` : "") + (d.allUsers ? `<span class="gchip">All users</span>` : "")
  + d.include.map(g => `<span class="gchip">${esc(g.name)}</span>`).join("") + d.exclude.map(g => `<span class="gchip ex">− ${esc(g.name)}</span>`).join("")
  || `<span class="hint">Not assigned</span>`;
function rbar(c) {
  if (!c) return `<span class="hint">—</span>`;
  if (c.err) return `<span class="st bad">Error</span>`;
  if (!c.states) return `<span class="spin"></span>`;
  const t = { ok: 0, fail: 0, pend: 0 }; c.states.forEach(s => s.state === "success" ? t.ok++ : s.state === "failed" ? t.fail++ : t.pend++);
  const n = c.states.length, p = x => n ? x / n * 100 : 0;
  return `<div class="rbar"><i style="width:${p(t.ok)}%;background:var(--ok)"></i><i style="width:${p(t.fail)}%;background:var(--destructive)"></i><i style="width:${p(t.pend)}%;background:var(--border-strong)"></i></div>
  <div class="rtxt">${t.ok} ok · ${t.fail} failed · ${t.pend} pending</div>`;
}
function renderDeploy() {
  const box = $("deploybody");
  if (!S.tenant) { box.innerHTML = needSignIn("the attributes deployed in your tenant"); return; }
  if (S.loading && !S.deployed) { box.innerHTML = loadingHtml("Loading custom attributes from Intune…"); return; }
  if (S.loadErr) { box.innerHTML = `<div class="errbox"><b>Could not load custom attributes.</b> ${esc(errText(S.loadErr))}</div><button class="btn" data-act="reload">Try again</button>`; return; }
  const D = S.deployed || [];
  if (!D.length) { box.innerHTML = `<div class="empty"><div class="big">No custom attributes in this tenant yet</div><p>Deploy one from the Library, a bundle, or the Builder.</p><button class="btn primary" data-act="gotolib">Open the Library</button></div>`; return; }
  /* load run states for all rows in the background (small batches) */
  D.forEach(d => { if (!S.run.has(d.tid)) runStates(d.tid).then(() => { if (S.view === "deploy") updateBars(); }, () => { if (S.view === "deploy") updateBars(); }); });
  if (!S.dsel || !depByTid(S.dsel)) S.dsel = D[0].tid;
  const upd = D.filter(hasUpdate).length, lib = D.filter(d => d.libId).length;
  const groups = new Set(D.flatMap(d => d.include.map(g => g.name).concat(d.allDevices ? ["All devices"] : [])));
  box.innerHTML = `
  <div class="stats">
    <div class="stat"><div class="k">Custom attributes</div><div class="v">${D.length}</div><div class="s">${lib} from the MacAttribute library</div></div>
    <div class="stat"><div class="k">Assigned to</div><div class="v">${groups.size}</div><div class="s">${esc([...groups].slice(0, 3).join(", ") + (groups.size > 3 ? "…" : ""))}</div></div>
    <div class="stat"><div class="k">Device results</div><div class="v" id="okpct">…</div><div class="s" id="failn">loading run states</div></div>
    <div class="stat"><div class="k">Updates available</div><div class="v" style="${upd ? "color:var(--warning)" : ""}">${upd}</div><div class="s">newer version in the library</div></div>
  </div>
  <div class="toolrow"><span class="hint">Click a row for device results, assignments and version.</span><span class="grow"></span>
    <button class="btn" data-act="reload">Refresh</button>${upd ? `<button class="btn" data-act="updall">Update all (${upd})</button>` : ""}<button class="btn" data-act="depexport">Export JSON</button><button class="btn" data-act="gotolib">Add from library</button></div>
  <div class="tablewrap"><table><thead><tr><th>Attribute</th><th>Type</th><th>Runs as</th><th>Version</th><th>Assignments</th><th>Device results</th><th>Modified</th></tr></thead><tbody>
  ${D.map(d => `<tr class="click${d.tid === S.dsel ? " sel" : ""}" data-dsel="${d.tid}">
    <td><b>${esc(d.displayName)}</b></td><td class="mono">${d.type}</td><td>${d.ctx === "user" ? "User" : "Root"}</td>
    <td class="mono">${d.libId ? `v${esc(d.libVer)} ${hasUpdate(d) ? `<span class="pill warn">→ v${byId(d.libId).ver}</span>` : `<span class="pill good">latest</span>`}` : `<span class="pill">not in library</span>`}</td>
    <td class="wraptext"><div class="gchips">${assignChips(d)}</div></td>
    <td data-bar="${d.tid}">${rbar(S.run.get(d.tid))}</td><td>${fmtDate(d.modified)}</td></tr>`).join("")}
  </tbody></table></div>
  <div id="ddetail"></div>`;
  updateBars(); renderDDetail();
}
function updateBars() {
  document.querySelectorAll("[data-bar]").forEach(td => td.innerHTML = rbar(S.run.get(td.dataset.bar)));
  const all = (S.deployed || []).map(d => S.run.get(d.tid)).filter(c => c && c.states).flatMap(c => c.states);
  const settled = (S.deployed || []).every(d => { const c = S.run.get(d.tid); return c && !c.promise; });
  if ($("okpct") && !all.length && settled) { $("okpct").textContent = "—"; $("failn").textContent = "No device has reported yet"; }
  if ($("okpct") && all.length) { const ok = all.filter(s => s.state === "success").length; $("okpct").textContent = Math.round(ok / all.length * 100) + "%"; $("failn").textContent = all.filter(s => s.state === "failed").length + " failed device runs"; }
  if (S.dtab === "results" && $("rbody")) renderResults();
}
let GP = null; // active group picker state
function renderDDetail() {
  const d = depByTid(S.dsel); if (!d || !$("ddetail")) return;
  const a = d.libId && byId(d.libId), up = hasUpdate(d);
  let body = "";
  if (S.dtab === "results") {
    body = `<div id="rsum"></div>
      <div class="toolrow"><div class="seg rstates" id="rstates"></div><input type="search" id="rq" placeholder="Filter devices or values…" style="flex:1;min-width:180px" value="${esc(S.rq)}">
      <button class="btn" data-act="rrefresh">Refresh</button><button class="btn" data-act="rcsv">Export CSV</button></div>
      <div class="tablewrap rwrap"><table><thead><tr><th>Device</th><th>User</th><th>State</th><th>Value</th><th>Last run</th></tr></thead><tbody id="rbody"></tbody></table></div>
      ${a ? actionsBox(a, true) : `<p class="hint" style="margin-top:12px"><button class="linkbtn" data-act="guide">How results drive policies and apps →</button></p>`}`;
  } else if (S.dtab === "assign") {
    GP = newGP({ include: d.include.slice(), exclude: d.exclude.slice(), allDevices: d.allDevices });
    body = `<p class="hint" style="margin:0 0 10px">Saving replaces the attribute's assignments in Intune. Excluded groups win over included groups.</p><div id="gp"></div>
      <div class="actions"><button class="btn primary" data-act="saveassign">Save assignments</button></div>`;
  } else {
    const current = a ? markScript(a.script, a.id, a.ver) : "";
    body = up ? `<p class="hint" style="margin:0 0 10px">Your tenant runs <b>v${esc(d.libVer)}</b>. The library has <b>v${a.ver}</b>: ${esc(a.changelog[0].changes)}</p>
      <div class="code"><div class="bar"><span>v${esc(d.libVer)} (tenant) → v${a.ver} (library)</span></div><div class="diff">${diffLines(d.script, current)}</div></div>
      <div class="actions"><button class="btn primary" data-act="upd1">Update to v${a.ver}</button><button class="btn" data-act="test" data-id="${a.id}">Test v${a.ver} on this Mac…</button></div>`
      : `<p class="hint" style="margin:0 0 10px">${d.libId ? (a ? `The tenant runs the latest library version (v${esc(d.libVer)}).` : `Library attribute ${esc(d.libId)} is no longer in the library.`) : "Not from the MacAttribute library, so there's no version tracking."}</p>
      <div class="code"><div class="bar"><span>Script in Intune · ${esc(d.fileName || "")}</span><button class="copy" data-copy="${esc(d.script)}">Copy</button></div><pre>${esc(d.script)}</pre></div>`;
  }
  $("ddetail").innerHTML = `<div class="dpanel">
    <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><h3>${esc(d.displayName)}</h3><span class="pill type">${d.type}</span><span class="pill">${d.ctx === "user" ? "User context" : "Runs as root"}</span>
      <span class="grow"></span><button class="btn sm danger" data-act="remove">Remove from Intune</button></div>
    <div class="subtabs"><button data-dtab="results" class="${S.dtab === "results" ? "on" : ""}">Device results</button><button data-dtab="assign" class="${S.dtab === "assign" ? "on" : ""}">Assignments</button>
      <button data-dtab="version" class="${S.dtab === "version" ? "on" : ""}">Version${up ? ` <span class="pill warn">update</span>` : ""}</button></div>${body}</div>`;
  if (S.dtab === "results") renderResults();
  if (S.dtab === "assign") gpSearch();
}
function resultRows() {
  const c = S.run.get(S.dsel), q = S.rq.toLowerCase();
  return ((c && c.states) || []).filter(x => (!S.rstate || x.state === S.rstate) && (!q || (x.deviceName + " " + x.user + " " + x.value + " " + x.note).toLowerCase().includes(q)));
}
function renderResults() {
  const d = depByTid(S.dsel), c = S.run.get(S.dsel);
  if (!c || c.promise) { $("rsum").innerHTML = ""; $("rstates").innerHTML = ""; $("rbody").innerHTML = `<tr><td colspan="5">${loadingHtml("Loading device run states…")}</td></tr>`; return; }
  if (c.err) { $("rsum").innerHTML = ""; $("rstates").innerHTML = ""; $("rbody").innerHTML = `<tr><td colspan="5" class="wraptext"><div class="errbox" style="margin:0">${esc(errText(c.err))}</div></td></tr>`; return; }
  const all = c.states, cnt = k => all.filter(x => x.state === k).length;
  /* state filter as counted buttons */
  $("rstates").innerHTML = [["", "All", all.length], ["success", "OK", cnt("success")], ["failed", "Failed", cnt("failed")], ["pending", "Pending", cnt("pending")]]
    .map(([k, l, n]) => `<button class="${S.rstate === k ? "on" : ""}${k === "failed" && n ? " bad" : ""}" data-rstate="${k}">${l} <span>${n}</span></button>`).join("");
  /* the same error on many Macs: say it once, above the table */
  const fails = all.filter(x => x.state === "failed"), groups = new Map();
  fails.forEach(x => groups.set(x.note || "No error message", (groups.get(x.note || "No error message") || 0) + 1));
  const top = [...groups.entries()].sort((p, q) => q[1] - p[1]).slice(0, 3), a = d.libId && byId(d.libId), up = hasUpdate(d);
  $("rsum").innerHTML = fails.length ? `<div class="errsum">
      <div class="eh"><b>${fails.length} of ${all.length} Mac${all.length > 1 ? "s" : ""} failed to run this script</b>${top.length === 1 ? " with the same error:" : ". Most common errors:"}</div>
      ${top.map(([m, n]) => `<div class="eg"><code>${esc(m)}</code>${top.length > 1 || n < fails.length ? `<span class="hint">${n} Mac${n > 1 ? "s" : ""}</span>` : ""}</div>`).join("")}
      ${up ? `<div class="efix"><div><b>v${a.ver} is in the library.</b> ${esc(a.changelog[0].changes)}</div><button class="btn primary sm" data-act="upd1">Update to v${a.ver}</button></div>`
        : `<div class="hint">A script error means the script didn't run correctly, not that the Mac is out of compliance. Check the script, test it on a Mac, then redeploy.</div>`}
    </div>` : "";
  $("rbody").innerHTML = resultRows().map(x => {
    const g = x.state === "success" ? grade(d.libId, x.value) : "";
    const v = d.libId === "hardware-battery-cycles" && x.value === "-1" ? "-1 (no battery)" : x.value;
    const cell = x.state === "success" ? (g ? `<span class="st ${g}">${esc(v)}</span>` : esc(v))
      : x.state === "failed" ? (groups.size === 1 && fails.length > 1 ? `<span class="errtxt" title="${esc(x.note || "")}">Script error</span> <span class="hint">(see above)</span>`
        : `<span class="errtxt" title="Script error">${esc(x.note || "Script error")}</span>`)
      : `<span class="hint">${esc(x.note || (x.state === "notapplicable" ? "Not applicable" : "Not run yet"))}</span>`;
    return `<tr><td class="dev">${esc(x.deviceName)}</td><td>${esc(x.user)}</td>
    <td><span class="st ${x.state === "success" ? "good" : x.state === "failed" ? "bad" : "none"}">${x.state === "notapplicable" ? "Not applicable" : x.state === "success" ? "OK" : x.state[0].toUpperCase() + x.state.slice(1)}</span></td>
    <td class="${x.state === "success" ? "mono" : "wraptext"}">${cell}</td>
    <td>${ago(x.lastRun)}</td></tr>`; }).join("") || `<tr><td colspan="5" class="hint">${all.length ? "No devices match." : "No device has reported yet. Results appear after the next check-in."}</td></tr>`;
}
function diffLines(a, b) {
  const A = a.split("\n"), Bv = b.split("\n"), m = A.length, n = Bv.length, L = Array.from({ length: m + 1 }, () => new Int16Array(n + 1));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--) L[i][j] = A[i] === Bv[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < m && j < n) { if (A[i] === Bv[j]) { out.push(["same", A[i]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push(["del", A[i++]]); else out.push(["add", Bv[j++]]); }
  while (i < m) out.push(["del", A[i++]]); while (j < n) out.push(["add", Bv[j++]]);
  return out.map(([k, t]) => `<div class="${k}">${esc(t) || " "}</div>`).join("");
}

/* ---- value grading for known library attributes ---- */
function grade(id, raw) {
  const v = raw, n = Number(raw);
  const G = { "security-filevault": { On: "good", Encrypting: "warn", Off: "bad" }, "security-firewall": { On: "good", Off: "bad", "Block all": "good" }, "security-sip": { Enabled: "good", Disabled: "bad" },
    "identity-psso": { Registered: "good", Pending: "warn", "Not registered": "bad" }, "mdm-enrollment": { ADE: "good", "User-approved": "warn", "Not enrolled": "bad" } };
  if (G[id]) return G[id][v] || "";
  if (id === "identity-securetoken") return v === "None" ? "bad" : "good";
  if (id === "apps-defender") return v === "Not installed" ? "bad" : "";
  if (id === "security-local-admin-count") return n === 0 ? "good" : n === 1 ? "warn" : "bad";
  if (id === "security-local-admins") return v === "None" ? "good" : v.includes(",") ? "bad" : "warn";
  if (id === "hardware-battery-cycles") return n < 0 ? "" : n > 800 ? "bad" : n > 600 ? "warn" : "";
  if (id === "hardware-free-disk") return n < 25 ? "bad" : n < 50 ? "warn" : "";
  if (id === "os-uptime-days") return n > 21 ? "bad" : n > 10 ? "warn" : "";
  return "";
}

/* ---- group picker (deploy dialog + assignments tab) ---- */
let gpTimer = null, gpSeq = 0;
/* The skeleton (incl. the search input) is built once per picker so typing never loses focus;
   later renders only update the selected chips, mode buttons and the results list. */
function renderGP() {
  const box = $("gp"); if (!box || !GP) return;
  if (box.dataset.gp !== String(GP.id)) {
    box.dataset.gp = GP.id;
    box.innerHTML = `<div class="gp">
      <div class="row" style="margin-bottom:8px"><label class="chk"><input type="checkbox" id="gpall"> All devices</label><span class="grow"></span>
        <div class="seg" style="width:220px"><button data-gpmode="include">Include</button><button data-gpmode="exclude">Exclude</button></div></div>
      <div class="sel" id="gpsel"></div>
      <div class="row"><input type="search" id="gpq" autocomplete="off"></div>
      <div class="res" id="gpres"></div></div>`;
    $("gpq").value = GP.q;
  }
  $("gpall").checked = GP.allDevices;
  box.querySelectorAll("[data-gpmode]").forEach(b => b.classList.toggle("on", b.dataset.gpmode === GP.mode));
  $("gpq").placeholder = `Search Entra groups to ${GP.mode}…`;
  $("gpsel").innerHTML = GP.include.map(g => `<span class="selg">${esc(g.name)}<button data-gprm="include:${g.id}" aria-label="Remove">×</button></span>`).join("")
    + GP.exclude.map(g => `<span class="selg ex">− ${esc(g.name)}<button data-gprm="exclude:${g.id}" aria-label="Remove">×</button></span>`).join("")
    || `<span class="hint">${GP.allDevices ? "Assigned to all devices." : "No groups selected."}</span>`;
  const taken = new Set(GP.include.concat(GP.exclude).map(g => g.id));
  $("gpres").innerHTML = GP.results === null ? `<div><span class="spin"></span><span class="hint">Searching…</span></div>`
    : GP.err ? `<div><span class="hint">${esc(errText(GP.err))}</span></div>`
    : GP.results.map(g => `<div><span class="grow">${esc(g.name)}</span>${g.dynamic ? `<span class="pill">dynamic</span>` : ""}${taken.has(g.id) ? `<span class="hint">added</span>` : `<button class="btn sm" data-gpadd="${g.id}">${GP.mode === "include" ? "Include" : "Exclude"}</button>`}</div>`).join("") || `<div><span class="hint">No groups found.</span></div>`;
}
function newGP(a) { return Object.assign({ id: ++gpSeq, include: [], exclude: [], allDevices: false, q: "", results: null, err: null, mode: "include" }, a || {}); }
function gpSearch() {
  clearTimeout(gpTimer); GP.results = null; GP.err = null; renderGP(); const g0 = GP, q0 = GP.q;
  gpTimer = setTimeout(() => S.tenant.searchGroups(q0).then(r => { if (GP === g0 && GP.q === q0) { GP.results = r; renderGP(); } },
    e => { if (GP === g0) { GP.results = []; GP.err = e; renderGP(); } }), 250);
}
const gpAssignment = () => ({ include: GP.include, exclude: GP.exclude, allDevices: GP.allDevices });

/* ================= fleet explorer ================= */
const BUILTIN_VIEWS = {
  "Security Overview": ["security-local-admin-count", "security-filevault", "security-firewall", "security-sip"],
  "Identity Overview": ["identity-psso", "identity-securetoken", "mdm-enrollment"],
  "Hardware Lifecycle": ["hardware-arch", "hardware-battery-cycles", "hardware-free-disk", "os-uptime-days"],
  "Application Readiness": ["apps-defender", "apps-company-portal", "os-version"],
};
const SHORT = { "security-local-admin-count": "Admins", "security-local-admins": "Admin users", "security-filevault": "FileVault", "security-firewall": "Firewall", "security-sip": "SIP",
  "identity-psso": "Platform SSO", "identity-securetoken": "Secure Token", "mdm-enrollment": "Enrollment", "hardware-arch": "Arch", "hardware-battery-cycles": "Battery cycles",
  "hardware-free-disk": "Free GB", "os-uptime-days": "Days up", "apps-defender": "Defender", "apps-company-portal": "Company Portal", "os-version": "macOS",
  "dev-rosetta": "Rosetta", "dev-homebrew": "Homebrew", "certs-expiry": "Cert expiry",
  "privacy-airdrop": "AirDrop", "privacy-siri": "Siri", "privacy-icloud-drive": "iCloud Drive", "privacy-icloud-desktop-documents": "iCloud Desk&Docs",
  "privacy-apple-intelligence": "Apple Intelligence", "apps-defender-pua": "Defender PUA",
  "hardware-battery-condition": "Battery", "security-gatekeeper": "Gatekeeper", "mdm-bootstrap-token": "Bootstrap token", "identity-mdm-managed-user": "Managed user",
  "hardware-ram": "RAM GB", "apps-defender-running": "Defender running", "identity-user-admin": "User admin", "apps-edge": "Edge", "apps-onedrive": "OneDrive" };
const ALL_VIEW = "All deployed attributes";
const F = { view: ALL_VIEW, fq: "", sortK: null, sortDir: 1, editing: false, draft: [] };
/* column key = library id when the deployed attribute came from the library, else "tid:<guid>" */
const colKey = d => d.libId || "tid:" + d.tid;
const colDep = k => (S.deployed || []).find(d => colKey(d) === k);
const colName = k => { const d = colDep(k); return SHORT[k] || (d ? d.displayName.replace(/^(MacAttribute – |[A-Z]{2,4}-)/, "") : byId(k)?.name || k); };
const viewsKey = () => "macattribute.views." + (S.tenant?.account?.tenant || "x");
const loadViews = () => { try { return JSON.parse(localStorage.getItem(viewsKey()) || "{}"); } catch (e) { return {}; } };
const saveViews = v => { try { localStorage.setItem(viewsKey(), JSON.stringify(v)); } catch (e) {} };
const allViews = () => ({ [ALL_VIEW]: (S.deployed || []).map(colKey), ...BUILTIN_VIEWS, ...loadViews() });
function fleetCols() { return (allViews()[F.view] || []).filter(colDep); }
function fleetData() {
  const cols = fleetCols(), devs = new Map();
  for (const k of cols) {
    const c = S.run.get(colDep(k).tid); if (!c || !c.states) continue;
    for (const s of c.states) {
      const d = devs.get(s.deviceId) || { id: s.deviceId, name: s.deviceName, user: s.user, last: null, v: {} };
      d.v[k] = s; if (s.lastRun && (!d.last || s.lastRun > d.last)) d.last = s.lastRun;
      devs.set(s.deviceId, d);
    }
  }
  const fq = F.fq.toLowerCase();
  let rows = [...devs.values()].filter(d => !fq || (d.name + " " + d.user + " " + cols.map(k => d.v[k]?.value || "").join(" ")).toLowerCase().includes(fq));
  if (F.sortK) {
    const k = F.sortK, num = colDep(k) && colDep(k).type === "integer";
    const val = d => k === "name" || k === "user" ? d[k] : k === "last" ? (d.last ? +d.last : 0) : (num ? Number(d.v[k]?.value ?? -1e9) : (d.v[k]?.value || ""));
    rows.sort((a, b) => (val(a) > val(b) ? 1 : val(a) < val(b) ? -1 : 0) * F.sortDir);
  }
  return { cols, rows };
}
function renderFleet() {
  const box = $("fleetbody");
  if (!S.tenant) { box.innerHTML = needSignIn("results across your Macs"); return; }
  if (!S.deployed) { box.innerHTML = S.loadErr ? `<div class="errbox"><b>Could not load custom attributes.</b> ${esc(errText(S.loadErr))}</div>` : loadingHtml("Loading custom attributes from Intune…"); return; }
  const custom = loadViews(), views = allViews();
  if (!views[F.view]) F.view = ALL_VIEW;
  const cols = fleetCols(), missing = (views[F.view] || []).filter(k => !colDep(k));
  const pending = cols.filter(k => { const c = S.run.get(colDep(k).tid); return !c || c.promise; });
  pending.forEach(k => runStates(colDep(k).tid).then(() => { if (S.view === "fleet") renderFleetTable(); }, () => { if (S.view === "fleet") renderFleetTable(); }));
  box.innerHTML = `<div class="stats" id="fstats"></div>
  <div class="toolrow">
    <select id="savedview">${[ALL_VIEW, ...Object.keys(BUILTIN_VIEWS)].map(v => `<option${v === F.view ? " selected" : ""}>${esc(v)}</option>`).join("")}
      ${Object.keys(custom).length ? `<optgroup label="My views">${Object.keys(custom).map(v => `<option${v === F.view ? " selected" : ""}>${esc(v)}</option>`).join("")}</optgroup>` : ""}</select>
    <button class="btn" data-act="editview">${F.editing ? "Close editor" : "Customize columns"}</button>
    ${custom[F.view] ? `<button class="btn danger" data-act="delview">Delete view</button>` : ""}
    <input id="fq" type="search" placeholder="Filter devices…" style="flex:1;min-width:180px" value="${esc(F.fq)}">
    <button class="btn" data-act="frefresh">Refresh</button><button class="btn" data-act="fcsv">Export CSV</button><button class="btn" data-act="guide" title="How to act on these results">? Act on results</button>
  </div>
  ${missing.length ? `<p class="hint" style="margin:-4px 0 12px">Not deployed in this tenant, so not shown: ${missing.map(k => esc(SHORT[k] || byId(k)?.name || k)).join(", ")}. <button class="linkbtn" data-act="deploymissing" data-ids="${missing.filter(byId).join(",")}">Deploy them…</button></p>` : ""}
  <div id="colpicker"></div>
  <div class="tablewrap"><table><thead id="fhead"></thead><tbody id="fbody"></tbody></table></div>
  <div class="legend"><span class="st good">Compliant</span><span class="st warn">Needs attention</span><span class="st bad">Non-compliant</span><span class="st none">No result</span><span>Values are what each Mac reported at its last run. Values refresh each time Intune reruns the attribute.</span></div>`;
  renderColPicker(); renderFleetTable();
}
function renderColPicker() {
  if (!$("colpicker")) return;
  if (!F.editing) { $("colpicker").innerHTML = ""; return; }
  const D = S.deployed || [];
  $("colpicker").innerHTML = `<div class="colpicker"><h2>Columns <span class="count">${F.draft.length} selected · click to toggle, order follows clicks · ${D.length} attributes in this tenant</span></h2>
    <div class="chips">${D.map(d => colKey(d)).map(k => `<button class="chip${F.draft.includes(k) ? " on" : ""}" data-col="${esc(k)}">${esc(colName(k))}</button>`).join("") || `<span class="hint">No custom attributes deployed yet.</span>`}</div>
    <div class="toolrow" style="margin:0"><input type="text" id="vname" placeholder="View name, e.g. Finance audit" style="flex:1;min-width:200px" value="${loadViews()[F.view] ? esc(F.view) : ""}">
    <button class="btn primary" data-act="saveview">Save view</button></div>
    <div class="hint" style="margin-top:8px">Views are saved in this browser, per tenant.</div></div>`;
}
function renderFleetTable() {
  if (!$("fbody")) return;
  const { cols, rows } = fleetData();
  const loadingCols = cols.filter(k => { const c = S.run.get(colDep(k).tid); return !c || c.promise; }).length;
  const reporting = rows.filter(d => d.last && Date.now() - d.last < 72 * 3600e3).length;
  const issues = rows.filter(d => cols.some(k => d.v[k]?.state === "failed" || (d.v[k]?.state === "success" && grade(colDep(k).libId, d.v[k].value) === "bad"))).length;
  $("fstats").innerHTML = [["Macs with results", rows.length, loadingCols ? `loading ${loadingCols} attribute${loadingCols > 1 ? "s" : ""}…` : "across the columns in this view"],
    ["Reported in the last 72 h", reporting, `${rows.length - reporting} stale or never reported`], ["Attributes in view", cols.length, F.view], ["Macs with issues", issues, "failed or non-compliant"]]
    .map(([k, v, s]) => `<div class="stat"><div class="k">${k}</div><div class="v">${v}</div><div class="s">${esc(s)}</div></div>`).join("");
  const arrow = k => F.sortK === k ? (F.sortDir > 0 ? " ↑" : " ↓") : "";
  $("fhead").innerHTML = `<tr><th data-s="name">Device${arrow("name")}</th><th data-s="user">User${arrow("user")}</th>${cols.map(k => `<th data-s="${esc(k)}">${esc(colName(k))}${arrow(k)}</th>`).join("")}<th data-s="last">Last run${arrow("last")}</th></tr>`;
  if (!cols.length) { $("fbody").innerHTML = `<tr><td class="wraptext hint" colspan="3">None of the attributes in this view are deployed in your tenant. Pick another view, customize the columns, or deploy them.</td></tr>`; return; }
  $("fbody").innerHTML = rows.map(d => `<tr><td class="dev">${esc(d.name)}</td><td>${esc(d.user)}</td>${cols.map(k => {
      const s = d.v[k], dep = colDep(k);
      if (!s || s.state === "pending") return `<td><span class="st none">No result</span></td>`;
      if (s.state === "failed") return `<td><span class="st bad" title="${esc(s.note)}">Script failed</span></td>`;
      if (s.state === "notapplicable") return `<td><span class="hint">n/a</span></td>`;
      let v = s.value; const g = grade(dep.libId, v); if (dep.libId === "hardware-battery-cycles" && v === "-1") v = "n/a";
      return dep.type === "integer" ? `<td class="num">${g ? `<span class="st ${g}">${esc(v)}</span>` : esc(v)}</td>` : `<td>${g ? `<span class="st ${g}">${esc(v)}</span>` : esc(v)}</td>`;
    }).join("")}<td><span class="${d.last && Date.now() - d.last > 72 * 3600e3 ? "st warn" : ""}">${ago(d.last)}</span></td></tr>`).join("")
    || `<tr><td colspan="${cols.length + 3}">${loadingCols ? loadingHtml("Loading device results…") : `<span class="hint">No Macs have reported yet.</span>`}</td></tr>`;
}

/* ================= modals ================= */
function openModal(html) { $("dialog").innerHTML = html; $("scrim").classList.add("on"); document.body.classList.add("modal-open");
  setTimeout(() => $("dialog").querySelector("input[type=text],textarea,button.primary:not(:disabled)")?.focus(), 30); }
function closeModal() { if (DEPLOYING) return; $("scrim").classList.remove("on"); document.body.classList.remove("modal-open"); if (S.dtab === "assign" && S.view === "deploy") renderDDetail(); else GP = null; }
const dh = (t, s) => `<div class="dh"><div class="grow"><h3>${t}</h3>${s ? `<div class="hint">${s}</div>` : ""}</div><button class="iconbtn" data-act="close" aria-label="Close">${svg("x")}</button></div>`;

/* ---- deploy (single, bulk, pack, builder) ---- */
let PENDING = [], DEPLOYING = false;
/* Default Intune name: short category prefix + attribute name, e.g. "SEC-FileVault Status" */
const CAT_PREFIX = { "Security": "SEC", "Privacy": "PRIV", "Identity": "ID", "Hardware": "HW", "Applications": "APP", "Operating System": "OS",
  "Intune & MDM": "MDM", "Certificates": "CERT", "Developer": "DEV" };
const intuneName = a => (CAT_PREFIX[a.cat] ? CAT_PREFIX[a.cat] + "-" : "") + a.name;
function openDeploy(attrs) {
  if (!S.tenant) { toast("Sign in to Intune first"); signIn(); return; }
  if (!S.deployed) { toast("Still loading your tenant. Try again in a moment."); return; }
  PENDING = attrs;
  /* pre-fill assignments from an existing deployment when redeploying a single attribute */
  const ex = attrs.length === 1 && !attrs[0].custom && depByLib(attrs[0].id);
  GP = newGP(ex ? { include: ex.include.slice(), exclude: ex.exclude.slice(), allDevices: ex.allDevices } : {});
  const anyRoot = attrs.some(a => a.ctx !== "user"), preview = attrs.filter(a => a.status === "preview").length;
  openModal(`${dh(attrs.length > 1 ? `Deploy ${attrs.length} attributes` : "Deploy attribute", S.tenant.kind === "demo" ? "Demo tenant: nothing is sent to Intune" : "Creates or updates custom attribute scripts in Intune and assigns them")}
  <div class="db" id="dbody">
    <div class="flabel" style="margin-bottom:6px">${attrs.length > 1 ? "Names in Intune" : "Name in Intune"}</div>
    <div class="alist">${attrs.map((a, i) => { const d = !a.custom && depByLib(a.id); return `<div class="arow"><div class="atop"><b class="grow">${esc(a.name)}</b><span class="pill type">${a.type}</span><span class="pill">${a.ctx === "user" ? "user" : "root"}</span><span class="pill">v${a.ver}</span>
      ${a.status === "preview" ? `<span class="pill warn">preview</span>` : ""}${d ? `<span class="pill ${hasUpdate(d) ? "warn" : "blue"}">${hasUpdate(d) ? `updates v${esc(d.libVer)}` : "replaces existing"}</span>` : `<span class="pill good">new</span>`}</div>
      <input type="text" class="dname" data-i="${i}" aria-label="Name in Intune for ${esc(a.name)}" value="${esc(d ? d.displayName : intuneName(a))}"></div>`; }).join("")}</div>
    <div class="flabel" style="margin-bottom:6px">Assignments <span class="hint" style="font-weight:400">· optional, leave empty to upload the script without assigning it</span></div><div id="gp"></div>
    ${preview ? `<p class="hint" style="margin:0 0 12px">⚠ ${preview} preview attribute${preview > 1 ? "s have" : " has"} not been validated under Intune yet. Start with a pilot group.</p>` : ""}
    <label class="confirm"><input type="checkbox" id="dconfirm"><span>I have reviewed ${attrs.length > 1 ? `all ${attrs.length} scripts` : "the script"}.${anyRoot ? ` Intune runs ${attrs.length > 1 ? "them" : "it"} <b>as root</b> on every targeted Mac.` : ""} Results appear after the Macs have run ${attrs.length > 1 ? "them" : "it"} and checked in.</span></label>
  </div>
  <div class="df" id="dfoot"><button class="btn" data-act="reviewpending">Review scripts</button><span class="grow"></span><button class="btn" data-act="close">Cancel</button><button class="btn primary" id="dgo" data-act="dodeploy" disabled>Deploy${attrs.length > 1 ? " " + attrs.length + " attributes" : ""}</button></div>`);
  gpSearch();
  if (S.tenant.prepareWrite) S.tenant.prepareWrite();
}
async function doDeploy() {
  const asg = gpAssignment();
  const assignNone = !asg.allDevices && !asg.include.length && !asg.exclude.length;
  const names = [...document.querySelectorAll(".dname")].map(i => i.value.trim());
  if (names.some(n => !n)) { toast("Every attribute needs a name in Intune"); return; }
  /* open the consent popup synchronously from this click, before anything is awaited */
  const consent = S.tenant.needsWriteConsent && S.tenant.needsWriteConsent() ? writeAccess() : null;
  DEPLOYING = true;
  $("dbody").innerHTML = `<ul class="prog">${PENDING.map((a, i) => `<li id="p${i}"><span class="s"><span class="spin"></span></span><div><b>${esc(names[i])}</b><div class="msg">Waiting…</div></div></li>`).join("")}</ul>`;
  $("dfoot").innerHTML = `<span class="hint grow">${S.tenant.kind === "graph" ? "You may be asked to consent to write access the first time." : ""}</span><button class="btn primary" disabled>Deploying…</button>`;
  let ok = 0, firstTid = null;
  if (consent) {
    $("dfoot").querySelector(".hint").textContent = "Approve write access in the Microsoft window…";
    try { await consent; }
    catch (e) {
      DEPLOYING = false;
      PENDING.forEach((_, i) => { const li = $("p" + i); li.className = "no"; li.querySelector(".s").textContent = "✗"; li.querySelector(".msg").textContent = i ? "Not started" : errText(e); });
      $("dfoot").innerHTML = `<span class="hint grow">Nothing was changed in Intune.</span><button class="btn" data-act="close">Close</button>`;
      return;
    }
  }
  for (let i = 0; i < PENDING.length; i++) {
    const a = PENDING[i], li = $("p" + i), msg = t => li.querySelector(".msg").textContent = t;
    try {
      const p = Object.assign(payload(a, ""), { displayName: names[i] }), ex = a.custom ? (S.deployed || []).find(d => d.displayName === p.displayName) : depByLib(a.id);
      let tid;
      if (ex) { msg("Updating script…"); await S.tenant.update(ex.tid, p); tid = ex.tid; }
      else { msg("Creating custom attribute…"); tid = await S.tenant.create(p); }
      /* No groups is fine: the script is uploaded unassigned. An existing deployment whose
       * groups were all removed in the dialog gets its assignments cleared to match. */
      /* only a single redeploy pre-fills the groups, so only then does "empty" mean "remove them" */
      const hadAsg = PENDING.length === 1 && ex && (ex.allDevices || ex.include.length || ex.exclude.length);
      if (!assignNone || hadAsg) { msg("Assigning…"); await S.tenant.assign(tid, asg); }
      li.className = "ok"; li.querySelector(".s").textContent = "✓";
      msg(assignNone ? (ex ? (hadAsg ? "Updated, assignments removed" : PENDING.length > 1 ? "Updated, assignments unchanged" : "Updated, not assigned") : "Uploaded, not assigned yet") : (ex ? "Updated and assigned" : "Created and assigned"));
      ok++; firstTid = firstTid || tid;
    } catch (e) { li.className = "no"; li.querySelector(".s").textContent = "✗"; msg(errText(e)); }
  }
  DEPLOYING = false;
  $("dfoot").innerHTML = `<span class="hint grow">${ok} of ${PENDING.length} deployed.</span><button class="btn primary" data-act="deploydone" data-tid="${firstTid || ""}">${ok ? "Open Deployments" : "Close"}</button>`;
  S.picked.clear();
  await loadDeployed();
}
function openReview(attrs, title, back) {
  openModal(`${dh(title || "Review scripts", attrs.length + " script" + (attrs.length > 1 ? "s" : "") + " · read every line before deploying")}<div class="db">
    ${attrs.map(a => `<div class="code"><div class="bar"><span><b>${esc(a.name)}</b> · ${a.type} · ${a.ctx === "user" ? "user context" : "root"}</span><button class="copy" data-copy="${esc(a.script)}">Copy</button></div><pre>${esc(a.script)}</pre></div>`).join("")}
  </div><div class="df">${back ? `<button class="btn" data-act="backdeploy">← Back to deploy</button>` : ""}<span class="grow"></span><button class="btn" data-act="close">Close</button></div>`);
}

/* ---- local testing ---- */
let TESTING = null;
function openTest(a) {
  TESTING = a; const root = a.ctx !== "user", cmd = root ? "pbpaste | sudo /bin/zsh" : "pbpaste | /bin/zsh";
  openModal(`${dh("Test on this Mac", esc(a.name) + " · expects " + a.type + " output")}<div class="db">
    <div class="actions" style="margin:0 0 14px"><button class="btn primary" data-act="copytestscript">1 · Copy script</button></div>
    <div class="flabel">2 · In Terminal, run it the way Intune will</div>
    <div class="cmdline"><code>${cmd}</code><button class="copy" data-copy="${cmd}">Copy</button></div>
    <p class="hint" style="margin:-6px 0 14px">${root ? "Intune runs this attribute as root, so test with sudo to get the same result." : "This attribute runs in the signed-in user's context, so run it without sudo."}
    Contributors can also run <code>./scripts/test-local.sh ${esc(a.id)}</code> from the repo.</p>
    <div class="field"><label for="tout">3 · Paste the output here to check it</label><textarea id="tout" rows="3" placeholder="Output from Terminal…"></textarea></div>
    <ul class="checks" id="tchecks"></ul>
  </div><div class="df"><span class="grow"></span><button class="btn" data-act="close">Done</button></div>`);
}
function checkOutput() {
  const raw = $("tout").value, out = raw.replace(/\n+$/, ""), lines = out ? out.split("\n") : [], t = TESTING.type, c = [];
  if (!raw) { $("tchecks").innerHTML = ""; return; }
  c.push(out.trim() ? ["ok", "Output is not empty"] : ["no", "Output is empty. Intune will show no value."]);
  c.push(lines.length <= 1 ? ["ok", "Single line"] : ["no", `${lines.length} lines. Intune keeps the whole output, which makes reporting messy. Print one line.`]);
  if (t === "integer") c.push(/^-?\d+$/.test(out.trim()) ? ["ok", "Valid integer"] : ["no", "Not an integer. Intune will reject the value for an Integer attribute."]);
  else if (t === "date") c.push(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(out.trim()) ? ["ok", "Valid ISO 8601 date"] : ["no", "Not ISO 8601 (YYYY-MM-DDTHH:MM:SSZ)"]);
  else c.push(["ok", "String: any value is accepted"]);
  if (/command not found|No such file|Permission denied|read-only variable|syntax error|parse error|not permitted/i.test(out)) c.push(["no", "Looks like an error message, not a value"]);
  if (/^(unknown|error|null|\(null\))$/i.test(out.trim())) c.push(["wn", "Looks like a fallback value. Check that the script works on this Mac."]);
  if (TESTING.out && c.every(x => x[0] === "ok")) c.push(["ok", `Matches the expected shape (example: ${TESTING.out})`]);
  $("tchecks").innerHTML = c.map(([k, m]) => `<li class="${k}">${esc(m)}</li>`).join("");
}

/* ================= files ================= */
function download(name, text, type) {
  const u = URL.createObjectURL(new Blob([text], { type: type || "text/plain" }));
  const l = document.createElement("a"); l.href = u; l.download = name; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
}
const metaOf = a => ({ id: a.id, name: a.name, category: a.cat, version: a.ver, dataType: a.type, executionContext: a.ctx, description: a.desc, exampleOutput: a.out, minimumOS: a.os || "14.0", status: a.status });
const bundle = (attrs, name) => download(name, JSON.stringify({ generator: "MacAttribute.app", exported: new Date().toISOString(), attributes: attrs.map(a => ({ ...metaOf(a), script: a.script })) }, null, 2) + "\n", "application/json");
const csv = rows => rows.map(r => r.map(v => /[;"\n]/.test(String(v ?? "")) ? `"${String(v).replace(/"/g, '""')}"` : (v ?? "")).join(";")).join("\n") + "\n";

/* ================= shared ================= */
function copyText(t, btn) {
  const done = () => { if (btn && btn.classList.contains("copy")) { btn.classList.add("ok"); const o = btn.textContent; btn.textContent = "Copied"; setTimeout(() => { btn.classList.remove("ok"); btn.textContent = o; }, 1200); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done).catch(fallback); else fallback();
  function fallback() { const ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) {} ta.remove(); }
}
let tt; function toast(m) { const t = $("toast"); t.textContent = m; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 3200); }

/* ================= events ================= */
document.addEventListener("click", e => {
  const t = e.target;
  const cp = t.closest("[data-copy]"); if (cp) { copyText(cp.getAttribute("data-copy"), cp); return; }
  const nav = t.closest("nav.tabs button"); if (nav) { go(nav.dataset.v); return; }
  if (t.closest("#acctbtn")) { S.acctOpen = !S.acctOpen; renderAuth(); return; }
  if (S.acctOpen && !t.closest(".acctmenu [data-copy]")) { S.acctOpen = false; renderAuth(); }
  if (t.closest("#signout")) { signOut(); return; }
  if (t === $("scrim")) { closeModal(); return; }
  const rs = t.closest("[data-rstate]"); if (rs) { S.rstate = rs.dataset.rstate; renderResults(); return; }
  const cat = t.closest("[data-cat]"); if (cat) { S.cat = cat.dataset.cat; renderLib(); $("list").scrollTop = 0; return; }
  const pk = t.closest("[data-pick]"); if (pk) { pk.checked ? S.picked.add(pk.dataset.pick) : S.picked.delete(pk.dataset.pick); S.peek = false; renderLib(); return; }
  const it = t.closest(".item[data-id]"); if (it && !t.closest("button")) { S.sel = it.dataset.id; S.peek = S.picked.size > 0; renderLib(); return; }
  const bm = t.closest("#bmode button"); if (bm) { B.mode = bm.dataset.m; [...$("bmode").children].forEach(x => x.classList.toggle("on", x === bm));
    $("m-tpl").style.display = B.mode === "tpl" ? "" : "none"; $("m-jamf").style.display = B.mode === "jamf" ? "" : "none"; B.nameTouched = false;
    if (B.mode === "tpl") renderFields(); else { $("bnm").value = ""; gen(); } return; }
  const cx = t.closest("#ctx button"); if (cx) { B.ctx = cx.dataset.c; [...$("ctx").children].forEach(x => x.classList.toggle("on", x === cx)); gen(); return; }
  const dr = t.closest("[data-dsel]"); if (dr) { S.dsel = dr.dataset.dsel; S.rq = ""; S.rstate = ""; document.querySelectorAll("[data-dsel]").forEach(r => r.classList.toggle("sel", r === dr)); renderDDetail(); return; }
  const dt = t.closest("[data-dtab]"); if (dt) { S.dtab = dt.dataset.dtab; renderDDetail(); return; }
  const th = t.closest("#fhead th[data-s]"); if (th) { const k = th.dataset.s; F.sortDir = F.sortK === k ? -F.sortDir : 1; F.sortK = k; renderFleetTable(); return; }
  const col = t.closest("[data-col]"); if (col) { const k = col.dataset.col; F.draft = F.draft.includes(k) ? F.draft.filter(x => x !== k) : [...F.draft, k]; renderColPicker(); return; }
  /* group picker */
  const gm = t.closest("[data-gpmode]"); if (gm) { GP.mode = gm.dataset.gpmode; renderGP(); return; }
  const ga = t.closest("[data-gpadd]"); if (ga) { const g = GP.results.find(x => x.id === ga.dataset.gpadd); if (g) GP[GP.mode].push(g); renderGP(); return; }
  const gr = t.closest("[data-gprm]"); if (gr) { const [k, id] = gr.dataset.gprm.split(":"); GP[k] = GP[k].filter(g => g.id !== id); renderGP(); return; }
  if (t.id === "gpall") { GP.allDevices = t.checked; renderGP(); return; }
  if (t.id === "dconfirm") { $("dgo").disabled = !t.checked; return; }

  const act = t.closest("[data-act]"); if (!act) return;
  const id = act.dataset.id, a = id && byId(id), pack = act.dataset.p && PACKS.find(p => p.id === act.dataset.p);
  switch (act.dataset.act) {
    case "close": closeModal(); break;
    case "signin": signIn(); break;
    case "connect": openConnect(); break;
    case "demo": startDemo(); break;
    case "dosignin": closeModal(); signIn(); break;
    case "saveclient": { const c = $("cid").value.trim(), tn = $("tid").value.trim();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) { toast("The Client ID should be a GUID"); break; }
      Graph.saveClient(c, tn); closeModal(); signIn(); break; }
    case "reload": loadDeployed(); break;
    case "pickall": libRows().forEach(x => S.picked.add(x.id)); renderLib(); break;
    case "pickclear": S.picked.clear(); S.peek = false; renderLib(); break;
    case "selback": S.peek = false; renderLib(); break;
    case "guide": openGuide(); break;
    case "pickone": S.picked.add(t.dataset.id); renderLib(); break;
    case "selopen": S.selOpen = S.selOpen === t.dataset.id ? null : t.dataset.id; renderLib(); break;
    case "unpick": S.picked.delete(t.dataset.id); if (S.selOpen === t.dataset.id) S.selOpen = null; renderLib(); break;
    case "bulkdl": bundle([...S.picked].map(byId), "macattribute-bundle.json"); toast("Exported " + S.picked.size + " attributes with scripts and metadata"); break;
    case "bulkdeploy": openDeploy([...S.picked].map(byId)); break;
    case "dl": download(a.id + ".zsh", a.script + "\n"); download(a.id + ".metadata.json", JSON.stringify(metaOf(a), null, 2) + "\n", "application/json"); break;
    case "test": openTest(a); break;
    case "customize": $("bmode").children[1].click(); $("jamfin").value = a.script; $("bnm").value = a.name + " (custom)"; B.nameTouched = true;
      B.ctx = a.ctx; [...$("ctx").children].forEach(x => x.classList.toggle("on", x.dataset.c === a.ctx)); B.type = a.type; gen();
      $("bchanges").insertAdjacentHTML("afterbegin", `<li class="fix">Loaded ${esc(a.name)} v${a.ver} from the library. Edit the script on the left.</li>`); go("builder"); break;
    case "deploy1": openDeploy([a]); break;
    case "deploymissing": openDeploy(act.dataset.ids.split(",").filter(Boolean).map(byId)); break;
    case "dodeploy": doDeploy(); break;
    case "deploydone": closeModal(); if (act.dataset.tid) { S.dsel = act.dataset.tid; S.dtab = "results"; } go("deploy"); break;
    case "reviewpending": openReview(PENDING, "Review before deploying", true); break;
    case "backdeploy": openDeploy(PENDING); break;
    case "packreview": openReview(pack.ids.map(byId), pack.n); break;
    case "packdl": bundle(pack.ids.map(byId), pack.id + ".json"); break;
    case "packdeploy": { const only = act.dataset.only;
      openDeploy(pack.ids.filter(i => only === "missing" ? !depByLib(i) : only === "updates" ? (depByLib(i) && hasUpdate(depByLib(i))) : true).map(byId)); break; }
    case "copytestscript": copyText(TESTING.script, null); toast("Script copied. Now run the command in Terminal."); break;
    case "gotolib": go("library"); break;
    case "depexport": download("intune-custom-attributes.json", JSON.stringify({ exported: new Date().toISOString(), tenant: S.tenant.account.label,
      attributes: S.deployed.map(d => ({ displayName: d.displayName, description: d.description, libraryId: d.libId, libraryVersion: d.libVer, customAttributeType: d.type,
        runAsAccount: d.ctx, fileName: d.fileName, assignments: { allDevices: d.allDevices, include: d.include, exclude: d.exclude }, scriptContent: d.script })) }, null, 2) + "\n", "application/json"); break;
    case "rrefresh": S.run.delete(S.dsel); runStates(S.dsel).then(updateBars, updateBars); renderResults(); break;
    case "rcsv": { const d = depByTid(S.dsel);
      download(slug(d.displayName) + "-results.csv", csv([["Device", "User", "State", "Value", "Detail", "Last run"], ...resultRows().map(r => [r.deviceName, r.user, r.state, r.value, r.note, r.lastRun ? r.lastRun.toISOString() : ""])]), "text/csv"); break; }
    case "saveassign": { const d = depByTid(S.dsel), asg = gpAssignment();
      if (!asg.allDevices && !asg.include.length && !confirm("No groups are included, so the attribute won't run on any Mac. Save anyway?")) break;
      act.disabled = true; act.innerHTML = `<span class="spin"></span> Saving…`;
      writeAccess().then(() => S.tenant.assign(d.tid, asg)).then(() => { toast("Assignments saved"); S.run.delete(d.tid); return loadDeployed(); }, err => { toast(errText(err)); act.disabled = false; act.textContent = "Save assignments"; });
      break; }
    case "upd1": case "updall": { const list = act.dataset.act === "upd1" ? [depByTid(S.dsel)] : S.deployed.filter(hasUpdate);
      const w = writeAccess(); act.disabled = true; act.innerHTML = `<span class="spin"></span> Updating…`;
      (async () => { try { await w; } catch (e) { toast(errText(e)); act.disabled = false; act.textContent = "Try again"; return; }
        let ok = 0; for (const d of list) { const x = byId(d.libId); const prefix = d.displayName.endsWith(x.name) ? d.displayName.slice(0, -x.name.length) : "";
          try { await S.tenant.update(d.tid, { ...payload(x, prefix), displayName: d.displayName }); ok++; } catch (e) { toast(d.displayName + ": " + errText(e)); } }
        if (ok) toast(`Updated ${ok} attribute${ok > 1 ? "s" : ""}. New results arrive after the next check-in.`); S.dtab = "results"; await loadDeployed(); })();
      break; }
    case "remove": { const d = depByTid(S.dsel);
      if (!confirm(`Remove “${d.displayName}” from Intune? Its collected results are deleted too.`)) break;
      writeAccess().then(() => S.tenant.remove(d.tid)).then(() => { toast("Removed from Intune"); S.dsel = null; return loadDeployed(); }, err => toast(errText(err))); break; }
    case "editview": F.editing = !F.editing; F.draft = fleetCols(); renderFleet(); break;
    case "saveview": { const name = $("vname").value.trim();
      if (!name) { toast("Give the view a name"); break; } if (BUILTIN_VIEWS[name] || name === ALL_VIEW) { toast("That name is used by a built-in view"); break; }
      if (!F.draft.length) { toast("Pick at least one column"); break; }
      const v = loadViews(); v[name] = F.draft; saveViews(v); F.view = name; F.editing = false; renderFleet(); toast(`Saved view “${name}”`); break; }
    case "delview": { const v = loadViews(); delete v[F.view]; saveViews(v); F.view = ALL_VIEW; renderFleet(); break; }
    case "frefresh": fleetCols().forEach(k => S.run.delete(colDep(k).tid)); renderFleet(); break;
    case "fcsv": { const { cols, rows } = fleetData();
      download("fleet-" + slug(F.view) + ".csv", csv([["Device", "User", ...cols.map(colName), "Last run"],
        ...rows.map(d => [d.name, d.user, ...cols.map(k => { const s = d.v[k]; return !s ? "" : s.state === "success" ? s.value : s.state; }), d.last ? d.last.toISOString() : ""])]), "text/csv"); break; }
  }
});
document.addEventListener("input", e => {
  const id = e.target.id;
  if (id === "q") { renderLib(); $("list").scrollTop = 0; }
  else if (e.target.dataset.f !== undefined || id === "jamfin") gen();
  else if (id === "bnm") B.nameTouched = true;
  else if (id === "tout") checkOutput();
  else if (id === "rq") { S.rq = e.target.value; renderResults(); }
  else if (id === "fq") { F.fq = e.target.value; renderFleetTable(); }
  else if (id === "gpq") { GP.q = e.target.value; gpSearch(); }
});
document.addEventListener("change", e => {
  const id = e.target.id;
  if (id === "tpl") renderFields();
  else if (id === "savedview") { F.view = e.target.value; F.sortK = null; F.editing = false; renderFleet(); }
  else if (id === "jamffile" && e.target.files[0]) e.target.files[0].text().then(t => { $("jamfin").value = t; B.nameTouched = false; gen(); });
});
document.addEventListener("keydown", e => { if (e.key === "Escape") { if (S.acctOpen) { S.acctOpen = false; renderAuth(); } closeModal(); } });
$("jamfex").addEventListener("click", () => { $("jamfin").value = $("jamf-example").textContent; B.nameTouched = false; gen(); });
$("bcopy").addEventListener("click", e => copyText(B.script, e.target));
$("bdl").addEventListener("click", () => { const a = builderAttr(); download(B.file, B.script + "\n"); download(B.file.replace(/\.zsh$/, "") + ".metadata.json", JSON.stringify(metaOf(a), null, 2) + "\n", "application/json"); });
$("btest").addEventListener("click", () => openTest(builderAttr()));
$("bdeploy").addEventListener("click", () => openDeploy([builderAttr()]));

/* ================= boot ================= */
renderAuth(); renderNav(); renderLib(); renderFields(); renderPacks();
const h = location.hash.slice(1); if (NAV.some(n => n[0] === h)) go(h);
let wantDemo = false; try { wantDemo = sessionStorage.getItem("macattribute.demo") === "1" || /[?&]demo\b/.test(location.search); } catch (e) {}
(async () => {
  try { const p = await Graph.init(); if (p) { await connect(p); return; } }
  catch (e) { console.error(e); toast("Sign-in failed: " + errText(e)); }
  if (wantDemo) connect(Demo);
})();
window.MacAttributeApp = { S, connect, loadDeployed, errText, payload, markScript }; // for tests
})();
