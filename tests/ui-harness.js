// Click-through test for index.html. Run with: ./scripts/test-ui.sh
// Two modes: demo tenant (?demo) and real Graph provider against tests/graph-stub.js.
window.__log = []; window.__err = []; window.__dl = [];
window.addEventListener("error", e => __err.push(e.message + " @" + (e.filename || "").split("/").pop() + ":" + e.lineno));
window.addEventListener("unhandledrejection", e => __err.push("unhandled: " + (e.reason && e.reason.message || e.reason)));
HTMLAnchorElement.prototype.click = function () { __dl.push(this.download); };
window.confirm = () => true;
window.addEventListener("load", () => setTimeout(run, 50));

const ok = (c, m) => __log.push((c ? "PASS " : "FAIL ") + (window.__STUB ? "[graph] " : "[demo] ") + m);
const $ = id => document.getElementById(id), qs = s => document.querySelector(s), qa = s => [...document.querySelectorAll(s)];
const click = el => { if (!el) throw new Error("missing element"); el.dispatchEvent(new MouseEvent("click", { bubbles: true })); };
const type = (el, v) => { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function wait(cond, what, ms) { const t = Date.now(); while (!cond()) { if (Date.now() - t > (ms || 4000)) throw new Error("timeout: " + what); await sleep(25); } }
const txt = id => ($(id) || {}).textContent || "";

async function run() {
  try { window.__STUB ? await graphMode() : await demoMode(); }
  catch (e) { __err.push("HARNESS " + e.message + " " + (e.stack || "").split("\n")[1]); }
  const pre = document.createElement("pre"); pre.id = "__out"; pre.textContent = __log.join("\n") + "\nERRORS:\n" + __err.join("\n"); document.body.appendChild(pre);
}

async function demoMode() {
  ok(qa("nav.tabs button").length === 5, "5 nav cards");
  await wait(() => !!$("acctbtn") && txt("auth").includes("Contoso (demo)"), "demo connect");
  ok($("demobanner").style.display === "", "demo banner shown");
  // library
  ok(qa(".item").length === MACATTRIBUTE_LIBRARY.attributes.length, "library lists every attribute");
  type($("q"), "stealth"); ok(qa(".item").length === 1, "search filters to 1"); type($("q"), "cis"); ok(qa(".item").length === MACATTRIBUTE_LIBRARY.packs.find(p => p.id === "cis-baseline").attributes.length && qa(".item").every(i => i.querySelector(".pill.cis")), "CIS search + mark"); type($("q"), "");
  { const l = $("list"), it = qa("#list .item"); const r15 = it[14].getBoundingClientRect(), r16 = it[15].getBoundingClientRect(), lb = l.getBoundingClientRect();
    ok(l.scrollHeight > l.clientHeight && r15.bottom <= lb.bottom + 1 && r16.top >= lb.bottom - 30, "library shows 15 attributes, then scrolls"); }
  click(qs('.item[data-id="security-filevault"]')); ok(qs("#detail .actbox") && txt("detail").includes("What to do with the result") && txt("detail").includes("Disk encryption"), "attribute page shows result guidance");
  click(qs('#detail [data-act="guide"]')); ok(txt("dialog").includes("Measure first") && txt("dialog").includes("extensionAttribute1"), "guide opens with workflow and limits"); click(qs('[data-act="close"]'));
  click(qs('[data-cat="Security"]')); ok(qa(".item").length === MACATTRIBUTE_LIBRARY.attributes.filter(a => a.category === "Security").length && qa(".item").length > 0, "category filter"); click(qs('[data-cat="All"]'));
  await wait(() => txt("detail") && qa(".item .pill.good,.item .pill.warn").length > 0, "deployed pills");
  click(qs('.item[data-id="security-filevault"]'));
  ok(txt("detail").includes("v1.0.1") && txt("detail").includes("Tenant v1.0.0"), "detail: changelog + tenant version");
  click(qs('[data-act="dl"]')); ok(__dl.includes("security-filevault.zsh"), "download script");
  // local test
  click(qs('[data-act="test"]')); ok($("dialog").textContent.includes("sudo"), "test modal uses sudo for root");
  type($("tout"), "On"); ok(qa("#tchecks .no").length === 0, "valid output passes");
  type($("tout"), "zsh: read-only variable: status"); ok(qa("#tchecks .no").length > 0, "error output flagged");
  click(qs('[data-act="close"]'));
  // bulk
  click(qs('[data-pick="dev-rosetta"]')); click(qs('[data-pick="dev-homebrew"]'));
  ok(txt("detail").includes("2 attributes selected"), "selection panel replaces detail");
  click(qs('[data-act="selopen"][data-id="dev-rosetta"]')); ok(qs("#detail pre") && txt("detail").includes("#!/bin/zsh"), "selection panel expands a script");
  click(qs('[data-pick="hardware-arch"]')); ok(txt("detail").includes("3 attributes selected"), "third pick");
  click(qs('[data-act="unpick"][data-id="hardware-arch"]')); ok(txt("detail").includes("2 attributes selected") && !qs('[data-pick="hardware-arch"]').checked, "remove from selection");
  click(qs('.item[data-id="security-sip"] .t')); ok(txt("detail").includes("Back to selection") && txt("detail").includes("2 attributes selected"), "peek at another attribute while selecting");
  click(qs('#detail [data-act="pickone"]')); ok(txt("detail").includes("3 attributes selected") && qs('[data-pick="security-sip"]').checked, "add peeked attribute to selection");
  click(qs('#detail [data-act="unpick"]')); ok(txt("detail").includes("2 attributes selected"), "remove peeked attribute again");
  click(qs('[data-act="selback"]')); ok(txt("detail").includes("2 attributes selected"), "back to selection");
  click(qs('[data-act="bulkdl"]')); ok(__dl.includes("macattribute-bundle.json"), "bundle export");
  click(qs('[data-act="bulkdeploy"]'));
  await wait(() => qa("[data-gpadd]").length > 0, "group search results");
  ok($("dgo").disabled, "deploy disabled before confirm");
  type($("gpq"), "Developers"); await wait(() => qa("[data-gpadd]").length === 1, "group search filter");
  click(qs("[data-gpadd]")); ok(qa(".gp .selg").length === 1, "group added to include");
  click(qs('[data-gpmode="exclude"]')); type($("gpq"), "Kiosk"); await wait(() => qa("[data-gpadd]").length === 1, "exclude search");
  click(qs("[data-gpadd]")); ok(qa(".gp .selg.ex").length === 1, "exclusion added");
  click($("dconfirm")); ok(!$("dgo").disabled, "confirm enables deploy");
  click($("dgo"));
  await wait(() => qa("#dbody .prog li.ok").length === 2, "2 deployed");
  ok(true, "bulk deploy completed");
  click(qs('[data-act="deploydone"]'));
  await wait(() => qa("#deploybody tbody tr[data-dsel]").length === 7, "7 deployed rows");
  ok(location.hash === "#deploy", "switched to deployments");
  // results + version + update
  click(qs("[data-dsel]")); // first row
  const fvRow = qa("[data-dsel]").find(r => r.textContent.includes("FileVault")); click(fvRow);
  await wait(() => qa("#rbody tr").length > 3, "filevault results");
  ok(txt("rsum").includes("read-only variable") && txt("rbody").includes("Script error"), "old filevault fails on devices");
  ok(txt("rsum").includes("failed to run this script") && txt("rsum").includes("same error") && txt("rsum").includes("read-only variable") && qs('#rsum [data-act="upd1"]'), "error summary groups identical failures and offers the update");
  ok(qa("#rbody .errtxt").length > 0, "errors shown as errors, not values");
  click(qs('[data-rstate="failed"]'));
  ok(qa("#rbody .st.bad").length === qa("#rbody tr").length && qs('[data-rstate="failed"]').classList.contains("on"), "state filter buttons");
  click(qs('[data-rstate=""]'));
  click(qs('[data-act="rcsv"]')); ok(__dl.some(d => d.endsWith("-results.csv")), "results csv");
  click(qs('[data-dtab="version"]')); ok(qa(".diff .add").length > 0 && qa(".diff .del").length > 0, "version diff");
  click(qs('[data-act="upd1"]'));
  await wait(() => !qa("[data-dsel]").find(r => r.textContent.includes("FileVault")).textContent.includes("→"), "filevault updated");
  click(qa("[data-dsel]").find(r => r.textContent.includes("FileVault"))); click(qs('[data-dtab="results"]'));
  await wait(() => qa("#rbody tr").length > 3 && !txt("rbody").includes("Loading"), "results reload");
  ok(!txt("rbody").includes("read-only"), "no failures after update");
  // assignments
  click(qs('[data-dtab="assign"]')); await wait(() => qa("[data-gpadd]").length > 0, "assign group list");
  type($("gpq"), "Finance"); await wait(() => qa("[data-gpadd]").length === 1, "finance");
  click(qs("[data-gpadd]")); click(qs('[data-act="saveassign"]'));
  await wait(() => txt("deploybody").includes("Finance – Mac"), "assignment saved");
  ok(true, "assignment saved");
  click(qs('[data-act="updall"]')); await wait(() => !txt("deploybody").includes("Update all"), "update all");
  ok(true, "update all");
  click(qs('[data-act="depexport"]')); ok(__dl.includes("intune-custom-attributes.json"), "tenant export");
  const n0 = qa("[data-dsel]").length; click(qs('[data-act="remove"]')); await wait(() => qa("[data-dsel]").length === n0 - 1, "remove");
  ok(true, "remove");
  // packs
  click(qs('nav [data-v="packs"]')); ok(qa("#packlist .card").length === MACATTRIBUTE_LIBRARY.packs.length, "every pack listed");
  ok(qa("#packlist .packrow").every(r => r.querySelector(".pkstat") && r.querySelector(".pkbar")), "each pack row shows deploy status + progress");
  const sec = qa("#packlist .packrow").find(r => r.textContent.includes("Security Essentials"));
  ok(sec.querySelectorAll(".pkchip.dep, .pkchip.upd").length > 0, "deployed attributes highlighted in pack");
  const partial = qa("#packlist .packrow").find(r => r.querySelector('[data-only="missing"]'));
  ok(!!partial, "a partly deployed pack offers Deploy N missing");
  const nMiss = partial.querySelectorAll(".pkchip:not(.dep):not(.upd)").length;
  ok(partial.querySelector('[data-only="missing"]').textContent.includes(nMiss + " missing"), "missing count on button");
  click(partial.querySelector('[data-only="missing"]')); ok(qa(".dname").length === nMiss, "Deploy missing only offers the missing ones"); click(qs('[data-act="close"]'));
  // bulk deploy with no groups must not touch existing assignments
  const exD = MacAttributeApp.S.deployed.find(d => d.libId && d.libId !== "os-version" && d.include.length), fvBefore = JSON.stringify(exD.include);
  click(qs('nav [data-v="library"]')); click(qs('[data-act="pickclear"]') || document.body); click(qs('[data-pick="' + exD.libId + '"]')); click(qs('[data-pick="os-version"]'));
  click(qs('[data-act="bulkdeploy"]')); await wait(() => qa("[data-gpadd]").length > 0, "bulk groups");
  click($("dconfirm")); click($("dgo")); await wait(() => qa("#dbody .prog li.ok").length === 2, "bulk no-group deploy");
  ok(txt("dbody").includes("assignments unchanged"), "bulk redeploy reports assignments unchanged");
  click(qs('[data-act="deploydone"]')); await wait(() => MacAttributeApp.S.deployed && MacAttributeApp.S.deployed.some(d => d.libId === "os-version"), "reloaded");
  ok(JSON.stringify(MacAttributeApp.S.deployed.find(d => d.libId === exD.libId).include) === fvBefore && fvBefore !== "[]", "existing assignments kept on bulk redeploy");
  click(qs('nav [data-v="packs"]'));
  click(qs('[data-act="packreview"]')); ok(qa("#dialog pre").length >= 2, "pack review"); click(qs('[data-act="close"]'));
  // builder + jamf
  click(qs('nav [data-v="builder"]')); ok(txt("bout").includes("PlistBuddy"), "template generates");
  type($("f-path"), "/Applications/It's \"$(rm -rf ~)\".app"); ok(txt("bout").includes("'/Applications/It'\\''s"), "input shell-quoted");
  click(qs('#bmode [data-m="jamf"]')); click($("jamfex"));
  ok(!txt("bout").includes("<result>") && txt("bout").includes('echo "$v"'), "jamf <result> removed");
  ok($("bnm").value === "Microsoft Edge Version", "jamf name imported");
  type($("jamfin"), '<extensionAttribute><displayName>X</displayName><dataType>date</dataType><scriptContentsMac>/usr/local/jamf/bin/jamf recon; echo "<result>$(date)</result>"</scriptContentsMac></extensionAttribute>');
  ok(txt("btype") === "date" && txt("bchanges").includes("ISO 8601") && txt("bchanges").includes("jamf binary"), "jamf warnings");
  click($("bdeploy")); await wait(() => qa("[data-gpadd]").length > 0, "builder deploy groups");
  click(qs("[data-gpadd]")); click($("dconfirm")); click($("dgo"));
  await wait(() => qa("#dbody .prog li.ok").length === 1, "builder deploy"); click(qs('[data-act="deploydone"]'));
  await wait(() => txt("deploybody").includes("not in library"), "custom attr listed"); ok(true, "builder custom deploy");
  // fleet
  click(qs('nav [data-v="fleet"]'));
  await wait(() => qa("#fbody tr").length > 10 && !txt("fbody").includes("Loading"), "fleet rows", 6000);
  ok(qa("#fhead th").length >= 4, "fleet has columns");
  click(qs('#fhead th[data-s="name"]'));
  click(qs('[data-act="editview"]')); click(qs("[data-col]")); type($("vname"), "My audit"); click(qs('[data-act="saveview"]'));
  ok($("savedview").value === "My audit", "custom view saved");
  click(qs('[data-act="fcsv"]')); ok(__dl.some(d => d.startsWith("fleet-my-audit")), "fleet csv");
  click(qs('[data-act="delview"]')); ok($("savedview").value === "All deployed attributes", "view deleted → default view");
  // sign out gates tenant views
  click($("acctbtn")); ok(txt("auth").includes("Contoso (demo)"), "demo account menu"); click($("signout")); await sleep(50); ok(qs('#auth [data-act="demo"]') && qs('#auth [data-act="demo"]').nextElementSibling.dataset.act === "signin", "signed out: yellow demo button left of Sign in"); ok(txt("fleetbody").includes("Sign in"), "signed out gates fleet");
}

async function graphMode() {
  const S = window.__STUB, calls = S.calls, BASE = "https://graph.microsoft.com/beta/deviceManagement/deviceCustomAttributeShellScripts";
  try { await wait(() => !!$("acctbtn") && MacAttributeApp.S.tenant && MacAttributeApp.S.tenant.kind === "graph", "graph connect", 10000); }
  catch (e) { throw new Error(e.message + ` [stub=${!!window.__STUB} graph=${!!window.MacAttributeGraph} configured=${window.MacAttributeGraph && window.MacAttributeGraph.configured()} msalCfg=${!!window.__STUB.msalConfig} auth="${txt("auth").slice(0, 40)}" toast="${txt("toast")}"]`); }
  ok(S.msalConfig.auth.clientId === "11111111-2222-3333-4444-555555555555" && S.msalConfig.auth.authority.endsWith("/organizations"), "msal config");
  ok($("demobanner").style.display === "none", "no demo banner");
  click(qs('nav [data-v="deploy"]'));
  await wait(() => qa("[data-dsel]").length === 2, "2 tenant attributes");
  ok(calls.filter(c => c.url.startsWith(BASE + "?")).length === 2, "429 retried once");
  ok(calls.some(c => c.url === BASE + "/s-1?$expand=assignments"), "per-item GET with assignments");
  ok(calls.some(c => c.url.includes("directoryObjects/getByIds") && c.body.types[0] === "group"), "group names resolved");
  ok(S.tokens.every(t => !t.includes("ReadWrite")), "only read scopes so far");
  await wait(() => txt("auth").includes("Contoso") && txt("auth").includes("contoso.com"), "org name + default domain in header");
  ok(document.querySelector("header").lastElementChild.classList.contains("gh-link"), "GitHub link is right-most in the header");
  click($("acctbtn")); ok(txt("auth").includes("tenant-1") && txt("auth").includes("admin@contoso.com") && $("signout") && txt("auth").includes("Switch account"), "account menu: tenant ID, user, switch, sign out");
  document.body.click(); ok(!qs(".acctmenu"), "account menu closes on outside click");
  const fv = qa("[data-dsel]").find(r => r.textContent.includes("FileVault"));
  ok(fv.textContent.includes("All Macs") && fv.textContent.includes("− Shared Kiosk Macs"), "assignments mapped incl. exclusion");
  ok(fv.textContent.includes("→ v1.0.1"), "library marker parsed → update available");
  ok(qa("[data-dsel]").find(r => r.textContent.includes("Legacy")).textContent.includes("not in library"), "non-library attribute");
  click(fv);
  await wait(() => qa("#rbody tr").length === 3, "run states incl. page 2");
  ok(calls.some(c => c.url.includes("$skiptoken=abc")), "followed @odata.nextLink");
  ok(txt("rbody").includes("MAC-001") && txt("rbody").includes("read-only variable") && txt("rbody").includes("On"), "run states mapped (fail note, value trimmed)");
  // deploy a new library attribute through the UI
  click(qs('nav [data-v="library"]')); click(qs('.item[data-id="security-sip"]')); click(qs('[data-act="deploy1"]'));
  await wait(() => qa("[data-gpadd]").length === 3, "group search");
  ok(calls.some(c => c.url.includes("/v1.0/groups") && c.headers.ConsistencyLevel === "eventual"), "group search sends ConsistencyLevel");
  type($("gpq"), "pilot"); await wait(() => qa("[data-gpadd]").length === 1, "search pilot");
  ok(calls.some(c => c.url.includes('$search="displayName:pilot"')), "group $search query");
  ok(qs(".dname").value === "SEC-System Integrity Protection", "name field prefilled");
  qs(".dname").value = "SIP status";
  click(qs("[data-gpadd]")); click($("dconfirm"));
  window.__inClick = true; click($("dgo")); window.__inClick = false;
  await wait(() => qa("#dbody .prog li.ok").length === 1, "deploy done");
  ok(S.popups.length === 1 && S.popups[0].fromClick && S.popups[0].scopes.includes("ReadWrite"), "consent popup opened synchronously from the Deploy click");
  const post = calls.find(c => c.method === "POST" && c.url === BASE);
  ok(post && post.body["@odata.type"] === "#microsoft.graph.deviceCustomAttributeShellScript", "POST odata.type");
  ok(post.body.customAttributeType === "string" && post.body.runAsAccount === "system" && post.body.fileName === "security-sip.sh", "POST type/runAs/fileName");
  ok(S.unb64(post.body.scriptContent).includes("# MacAttribute: security-sip@1.0.0") && S.unb64(post.body.scriptContent).startsWith("#!/bin/zsh\n"), "script base64 + marker after shebang");
  ok(post.body.description.includes("MacAttribute: security-sip@1.0.0") && post.body.displayName === "SIP status", "description marker + edited name");
  ok(S.tokens.some(t => t.includes("DeviceManagementScripts.ReadWrite.All")), "write scope requested for deploy");
  const asg = calls.find(c => c.url.endsWith("/assign"));
  ok(asg && asg.body.deviceManagementScriptAssignments.length === 1 && asg.body.deviceManagementScriptAssignments[0].target.groupId === "g-pilot"
    && asg.body.deviceManagementScriptAssignments[0].target["@odata.type"] === "#microsoft.graph.groupAssignmentTarget", "assign body");
  click(qs('[data-act="deploydone"]'));
  await wait(() => qa("[data-dsel]").length === 3, "3 rows after deploy");
  // deploy without any group → POST only, no assign call
  const nAssign = calls.filter(c => c.url.endsWith("/assign")).length;
  click(qs('nav [data-v="library"]')); click(qs('.item[data-id="hardware-arch"]')); click(qs('[data-act="deploy1"]'));
  await wait(() => qa("[data-gpadd]").length === 3, "group search (unassigned)");
  click($("dconfirm")); click($("dgo"));
  await wait(() => qa("#dbody .prog li.ok").length === 1, "unassigned deploy done");
  ok(txt("dbody").includes("not assigned") && calls.filter(c => c.url.endsWith("/assign")).length === nAssign
    && calls.some(c => c.method === "POST" && c.url === BASE && c.body.fileName === "hardware-arch.sh"), "deploy without groups uploads only");
  click(qs('[data-act="deploydone"]'));
  await wait(() => qa("[data-dsel]").length === 4, "4 rows after unassigned deploy");
  // update FileVault → PATCH
  click(qa("[data-dsel]").find(r => r.textContent.includes("FileVault"))); click(qs('[data-dtab="version"]'));
  ok(qa(".diff .add").length > 0, "diff vs library");
  click(qs('[data-act="upd1"]'));
  await wait(() => calls.some(c => c.method === "PATCH"), "patch");
  const patch = calls.find(c => c.method === "PATCH");
  ok(patch.url === BASE + "/s-1" && S.unb64(patch.body.scriptContent).includes("security-filevault@1.0.1") && patch.body.displayName === "MacAttribute – FileVault Status", "PATCH keeps name, new version");
  await wait(() => !qa("[data-dsel]").find(r => r.textContent.includes("FileVault")).textContent.includes("→"), "updated in list");
  // assignments: all devices + exclusion
  click(qa("[data-dsel]").find(r => r.textContent.includes("FileVault"))); click(qs('[data-dtab="assign"]'));
  await wait(() => qa("[data-gpadd]").length > 0, "assign search");
  click($("gpall")); click(qs('[data-act="saveassign"]'));
  await wait(() => calls.filter(c => c.url.endsWith("/s-1/assign")).length === 1, "assign s-1");
  const a2 = calls.find(c => c.url.endsWith("/s-1/assign")).body.deviceManagementScriptAssignments.map(x => x.target["@odata.type"].split(".").pop());
  ok(a2.includes("allDevicesAssignmentTarget") && a2.includes("exclusionGroupAssignmentTarget") && a2.includes("groupAssignmentTarget"), "assign: all devices + group + exclusion");
  // remove → DELETE
  await wait(() => qa("[data-dsel]").length === 4, "list after assign");
  click(qa("[data-dsel]").find(r => r.textContent.includes("Legacy"))); click(qs('[data-act="remove"]'));
  await wait(() => calls.some(c => c.method === "DELETE" && c.url === BASE + "/s-2"), "delete");
  await wait(() => qa("[data-dsel]").length === 3, "row removed"); ok(true, "DELETE removes attribute");
  // fleet joins run states across attributes
  click(qs('nav [data-v="fleet"]'));
  await wait(() => qa("#fbody tr").length >= 2 && !txt("fbody").includes("Loading"), "fleet rows");
  ok(qa("#fhead th").length === 6 && txt("fhead").includes("FileVault") && txt("fhead").includes("SIP") && txt("fhead").includes("Arch"), "default view = all deployed attributes");
  $("savedview").value = "Security Overview"; $("savedview").dispatchEvent(new Event("change", { bubbles: true }));
  await wait(() => !txt("fbody").includes("Loading"), "security view");
  ok(txt("fleetbody").includes("Not deployed in this tenant") && txt("fhead").includes("FileVault"), "built-in view shows only deployed + lists missing");
  // error unwrapping
  try { await window.MacAttributeDemo; const g = window.MacAttributeApp.S.tenant; await g.create({ displayName: "x", type: "bogus", ctx: "system", script: "#!/bin/sh", fileName: "x.sh" }); ok(false, "bad request throws"); }
  catch (e) { ok(e.status === 400 && e.message === "Invalid type", "Intune error message unwrapped: " + e.message); }
}
