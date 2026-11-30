/* MacAttribute.app — Microsoft Graph tenant provider.
 *
 * Talks to Intune through delegated Microsoft Graph permissions. Everything runs
 * in the browser; tokens are held by MSAL and nothing is sent to a MacAttribute server.
 *
 * Read scopes are requested at sign-in. The write scope is requested only when the
 * admin deploys or changes something (incremental consent).
 *
 * Endpoints (Graph beta — custom attributes are beta-only):
 *   GET    /beta/deviceManagement/deviceCustomAttributeShellScripts
 *   GET    /beta/deviceManagement/deviceCustomAttributeShellScripts/{id}?$expand=assignments
 *   POST   /beta/deviceManagement/deviceCustomAttributeShellScripts
 *   PATCH  /beta/deviceManagement/deviceCustomAttributeShellScripts/{id}
 *   DELETE /beta/deviceManagement/deviceCustomAttributeShellScripts/{id}
 *   POST   /beta/deviceManagement/deviceCustomAttributeShellScripts/{id}/assign
 *   GET    /beta/deviceManagement/deviceCustomAttributeShellScripts/{id}/deviceRunStates?$expand=managedDevice
 *   GET    /v1.0/groups?$search=…           (ConsistencyLevel: eventual)
 *   POST   /v1.0/directoryObjects/getByIds  (resolve assigned group names)
 */
(function () {
  "use strict";
  const GRAPH = "https://graph.microsoft.com";
  const BASE = GRAPH + "/beta/deviceManagement/deviceCustomAttributeShellScripts";
  const READ_SCOPES = [
    "https://graph.microsoft.com/DeviceManagementScripts.Read.All",
    "https://graph.microsoft.com/DeviceManagementManagedDevices.Read.All",
    "https://graph.microsoft.com/Group.Read.All",
    "https://graph.microsoft.com/User.Read", // organization name + domains for the header
  ];
  const WRITE_SCOPES = ["https://graph.microsoft.com/DeviceManagementScripts.ReadWrite.All"];
  const LS_CLIENT = "macattribute.clientId", LS_TENANT = "macattribute.tenantId";

  const cfg = window.MACATTRIBUTE_CONFIG || {};
  const ls = {
    get: k => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } },
    set: (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} },
  };
  /* A Client ID baked into config.js always wins; otherwise the admin's own one from localStorage. */
  const clientId = () => (cfg.clientId || "").trim() || ls.get(LS_CLIENT).trim();
  const tenantId = () => ((cfg.clientId || "").trim() ? cfg.tenantId : ls.get(LS_TENANT)) || cfg.tenantId || "organizations";
  const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, "");

  let msal = null, account = null;

  async function init() {
    if (!clientId() || !window.msal) return null;
    if (location.protocol === "file:") return null; // MSAL needs http(s); use scripts/serve.sh locally
    msal = new window.msal.PublicClientApplication({
      auth: { clientId: clientId(), authority: "https://login.microsoftonline.com/" + tenantId(), redirectUri: redirectUri(), postLogoutRedirectUri: redirectUri() },
      cache: { cacheLocation: "sessionStorage" }, // tokens live only as long as the tab
    });
    await msal.initialize();
    const res = await msal.handleRedirectPromise();
    if (res && res.account) msal.setActiveAccount(res.account);
    account = msal.getActiveAccount() || msal.getAllAccounts()[0] || null;
    if (account) msal.setActiveAccount(account);
    return account ? provider : null;
  }

  async function token(scopes) {
    try {
      return (await msal.acquireTokenSilent({ scopes, account })).accessToken;
    } catch (e) {
      if (e instanceof window.msal.InteractionRequiredAuthError || /interaction_required|consent_required|login_required/.test(e.errorCode || "")) {
        return (await msal.acquireTokenPopup({ scopes, account })).accessToken;
      }
      throw e;
    }
  }

  /* Write access is consented incrementally. Browsers only allow a popup straight from a click,
   * so the deploy dialog checks silently when it opens (prepareWrite) and, if consent is still
   * needed, the Deploy click opens the popup before any other await (consentWrite). */
  let writeOk = false;
  async function prepareWrite() {
    if (writeOk) return true;
    try { await msal.acquireTokenSilent({ scopes: WRITE_SCOPES, account }); writeOk = true; } catch (e) { writeOk = false; }
    return writeOk;
  }
  function consentWrite() {
    if (writeOk) return Promise.resolve();
    return msal.acquireTokenPopup({ scopes: WRITE_SCOPES, account }).then(() => { writeOk = true; });
  }

  class GraphError extends Error {
    constructor(status, code, message, url) { super(message); this.status = status; this.code = code; this.url = url; }
  }

  /* fetch wrapper: auth, JSON, 429/503 retry with Retry-After, readable errors */
  async function call(method, url, body, opts) {
    opts = opts || {};
    const scopes = opts.write ? WRITE_SCOPES : READ_SCOPES;
    for (let attempt = 0; ; attempt++) {
      const headers = { Authorization: "Bearer " + (await token(scopes)) };
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (opts.eventual) headers.ConsistencyLevel = "eventual";
      const r = await fetch(url.startsWith("http") ? url : GRAPH + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      if ((r.status === 429 || r.status === 503 || r.status === 504) && attempt < 4) {
        const wait = Number(r.headers.get("Retry-After")) || 2 ** attempt;
        await new Promise(res => setTimeout(res, Math.min(wait, 30) * 1000));
        continue;
      }
      if (r.status === 204) return null;
      const text = await r.text();
      const json = text ? JSON.parse(text) : null;
      if (!r.ok) {
        const err = json && json.error ? json.error : {};
        let msg = err.message || r.statusText || "Request failed";
        /* Intune wraps the real message in a JSON string inside message */
        try { const inner = JSON.parse(msg); msg = inner.Message || inner.message || msg; } catch (e) {}
        throw new GraphError(r.status, err.code || "", msg.replace(/ - Operation ID.*$/s, ""), url);
      }
      return json;
    }
  }
  async function all(url, opts) {
    const out = [];
    while (url) { const page = await call("GET", url, undefined, opts); out.push(...(page.value || [])); url = page["@odata.nextLink"]; }
    return out;
  }

  /* ---- mapping ---- */
  const b64enc = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const b64dec = s => { try { return new TextDecoder().decode(Uint8Array.from(atob(s || ""), c => c.charCodeAt(0))); } catch (e) { return ""; } };
  const toGraphType = t => (t === "date" ? "dateTime" : t);
  const fromGraphType = t => (t === "dateTime" ? "date" : t);
  const MARK = /MacAttribute:\s*([a-z0-9]+(?:-[a-z0-9]+)*)@(\d+\.\d+\.\d+)/;
  const groupNames = new Map();

  async function resolveGroups(ids) {
    const missing = [...new Set(ids)].filter(id => !groupNames.has(id));
    for (let i = 0; i < missing.length; i += 1000) {
      const res = await call("POST", "/v1.0/directoryObjects/getByIds", { ids: missing.slice(i, i + 1000), types: ["group"] });
      (res.value || []).forEach(g => groupNames.set(g.id, g.displayName));
    }
    missing.forEach(id => { if (!groupNames.has(id)) groupNames.set(id, "Deleted group (" + id.slice(0, 8) + "…)"); });
  }

  function mapScript(s) {
    const script = b64dec(s.scriptContent);
    const m = (s.description || "").match(MARK) || script.match(MARK);
    const inc = [], exc = []; let allDevices = false, allUsers = false;
    for (const a of s.assignments || []) {
      const t = a.target || {}, type = t["@odata.type"] || "";
      if (type.endsWith("allDevicesAssignmentTarget")) allDevices = true;
      else if (type.endsWith("allLicensedUsersAssignmentTarget")) allUsers = true;
      else if (type.endsWith("exclusionGroupAssignmentTarget")) exc.push(t.groupId);
      else if (t.groupId) inc.push(t.groupId);
    }
    return {
      tid: s.id, displayName: s.displayName, description: s.description || "", type: fromGraphType(s.customAttributeType),
      ctx: s.runAsAccount === "user" ? "user" : "system", fileName: s.fileName, script,
      libId: m ? m[1] : null, libVer: m ? m[2] : null, modified: s.lastModifiedDateTime,
      include: inc, exclude: exc, allDevices, allUsers,
    };
  }
  const withNames = d => ({
    ...d,
    include: d.include.map(id => ({ id, name: groupNames.get(id) || id })),
    exclude: d.exclude.map(id => ({ id, name: groupNames.get(id) || id })),
  });

  function assignmentBody(a) {
    const T = (type, extra) => ({ "@odata.type": "#microsoft.graph.deviceManagementScriptAssignment", target: Object.assign({ "@odata.type": "#microsoft.graph." + type }, extra) });
    const list = [];
    if (a.allDevices) list.push(T("allDevicesAssignmentTarget"));
    (a.include || []).forEach(g => list.push(T("groupAssignmentTarget", { groupId: g.id })));
    (a.exclude || []).forEach(g => list.push(T("exclusionGroupAssignmentTarget", { groupId: g.id })));
    return { deviceManagementScriptAssignments: list };
  }

  function stateOf(rs) {
    const s = (rs.runState || "").toLowerCase();
    if (s === "success") return "success";
    if (s === "pending" || s === "unknown" || s === "") return "pending";
    if (s === "notapplicable") return "notapplicable";
    return "failed"; // fail, scriptError, error
  }

  const provider = {
    kind: "graph",
    prepareWrite, consentWrite, needsWriteConsent: () => !writeOk,
    get account() {
      return account && { name: account.name || account.username, username: account.username, tenant: account.tenantId,
        label: (account.username || "").split("@")[1] || account.tenantId };
    },
    async organization() {
      const r = await call("GET", "/v1.0/organization?$select=id,displayName,verifiedDomains");
      const o = (r.value || [])[0]; if (!o) return null;
      const doms = o.verifiedDomains || [];
      return { id: o.id, name: o.displayName, domain: (doms.find(d => d.isDefault) || doms.find(d => d.isInitial) || {}).name || "" };
    },
    async signOut() { const a = account; account = null; await msal.logoutRedirect({ account: a }); },

    async list() {
      const rows = await all(BASE + "?$select=id,displayName");
      /* the list endpoint does not return assignments or script content, so fetch each item */
      const full = [];
      for (let i = 0; i < rows.length; i += 6) {
        full.push(...(await Promise.all(rows.slice(i, i + 6).map(r => call("GET", BASE + "/" + r.id + "?$expand=assignments")))));
      }
      const mapped = full.map(mapScript);
      await resolveGroups(mapped.flatMap(d => d.include.concat(d.exclude)));
      return mapped.map(withNames).sort((a, b) => a.displayName.localeCompare(b.displayName));
    },

    async runStates(tid) {
      const rs = await all(BASE + "/" + tid + "/deviceRunStates?$expand=managedDevice($select=id,deviceName,userPrincipalName,emailAddress,lastSyncDateTime)");
      return rs.map(r => {
        const d = r.managedDevice || {}, state = stateOf(r);
        return {
          deviceId: d.id || r.id, deviceName: d.deviceName || "(unknown device)",
          user: (d.userPrincipalName || d.emailAddress || "").split("@")[0],
          state, value: state === "success" ? (r.resultMessage || "").trim() : "",
          note: state === "success" ? "" : (r.errorDescription || r.resultMessage || (state === "pending" ? "Not run yet" : r.runState || "")).trim(),
          lastRun: r.lastStateUpdateDateTime ? new Date(r.lastStateUpdateDateTime) : null,
        };
      });
    },

    async searchGroups(q) {
      q = q.trim().replace(/"/g, "");
      const url = q
        ? `/v1.0/groups?$search="displayName:${encodeURIComponent(q)}"&$select=id,displayName,securityEnabled,groupTypes&$top=25&$orderby=displayName`
        : `/v1.0/groups?$select=id,displayName,securityEnabled,groupTypes&$top=25&$orderby=displayName`;
      const res = await call("GET", url, undefined, { eventual: true });
      return (res.value || []).map(g => { groupNames.set(g.id, g.displayName); return { id: g.id, name: g.displayName, dynamic: (g.groupTypes || []).includes("DynamicMembership") }; });
    },

    /* x = {displayName, description, type, ctx, script, fileName} */
    async create(x) {
      const body = {
        "@odata.type": "#microsoft.graph.deviceCustomAttributeShellScript",
        displayName: x.displayName, description: x.description, customAttributeName: x.attributeName || x.displayName,
        customAttributeType: toGraphType(x.type), fileName: x.fileName, scriptContent: b64enc(x.script),
        runAsAccount: x.ctx === "user" ? "user" : "system", roleScopeTagIds: ["0"],
      };
      const res = await call("POST", BASE, body, { write: true });
      return res.id;
    },
    async update(tid, x) {
      const body = { "@odata.type": "#microsoft.graph.deviceCustomAttributeShellScript", displayName: x.displayName, description: x.description,
        fileName: x.fileName, scriptContent: b64enc(x.script), runAsAccount: x.ctx === "user" ? "user" : "system" };
      await call("PATCH", BASE + "/" + tid, body, { write: true });
    },
    async assign(tid, a) { await call("POST", BASE + "/" + tid + "/assign", assignmentBody(a), { write: true }); },
    async remove(tid) { await call("DELETE", BASE + "/" + tid, undefined, { write: true }); },
  };

  window.MacAttributeGraph = {
    configured: () => !!clientId(),
    builtinClient: () => !!(cfg.clientId || "").trim(),
    clientId, tenantId, redirectUri,
    saveClient(id, tenant) { ls.set(LS_CLIENT, (id || "").trim()); ls.set(LS_TENANT, (tenant || "").trim()); msal = null; },
    init,
    async signIn() {
      if (location.protocol === "file:") throw new Error("Sign-in needs http(s). Run ./scripts/serve.sh and open http://localhost:5180/");
      if (!msal) { await init(); }
      if (!msal) throw new Error("No Client ID configured");
      await msal.loginRedirect({ scopes: READ_SCOPES, prompt: "select_account" });
    },
    READ_SCOPES, WRITE_SCOPES, GraphError,
    _assignmentBody: assignmentBody, _mapScript: mapScript, // exported for tests
  };
})();
