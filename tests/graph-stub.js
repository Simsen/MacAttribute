/* Test double for MSAL + Microsoft Graph. Loaded only by scripts/test-ui.sh.
 * Implements just enough of the Intune custom attribute endpoints to drive the real
 * tenant-graph.js provider, and records every request for assertions. */
(function () {
  "use strict";
  window.MACATTRIBUTE_CONFIG = { clientId: "11111111-2222-3333-4444-555555555555", tenantId: "organizations" };
  const STUB = window.__STUB = { calls: [], tokens: [], popups: [], throttled: false, writeConsented: false };
  const ACCOUNT = { username: "admin@contoso.com", name: "Test Admin", tenantId: "tenant-1" };
  window.msal = {
    InteractionRequiredAuthError: class extends Error {},
    PublicClientApplication: class {
      constructor(c) { STUB.msalConfig = c; }
      async initialize() {}
      async handleRedirectPromise() { return null; }
      getActiveAccount() { return ACCOUNT; }
      getAllAccounts() { return [ACCOUNT]; }
      setActiveAccount() {}
      /* write scope behaves like a real tenant on first use: silent fails until the popup consents */
      async acquireTokenSilent(r) {
        const sc = r.scopes.join(" ");
        if (sc.includes("ReadWrite") && !STUB.writeConsented) throw new window.msal.InteractionRequiredAuthError("consent_required");
        STUB.tokens.push(sc); return { accessToken: "tok" };
      }
      acquireTokenPopup(r) { STUB.popups.push({ scopes: r.scopes.join(" "), fromClick: !!window.__inClick }); STUB.writeConsented = true; return this.acquireTokenSilent(r); }
      async loginRedirect() {}
      async logoutRedirect() {}
    },
  };
  const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
  const unb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
  STUB.unb64 = unb64;
  const groups = [{ id: "g-all", displayName: "All Macs" }, { id: "g-pilot", displayName: "Mac Pilot" }, { id: "g-kiosk", displayName: "Shared Kiosk Macs" }];
  const fvOld = "#!/bin/zsh\n# MacAttribute: security-filevault@1.0.0 · https://macattribute.app\nstatus=$(/usr/bin/fdesetup status 2>/dev/null)\ncase \"$status\" in\n  *) echo x ;;\nesac";
  let n = 0;
  const DB = STUB.db = [
    { id: "s-1", displayName: "MacAttribute – FileVault Status", description: "x\nMacAttribute: security-filevault@1.0.0", customAttributeType: "string", runAsAccount: "system",
      fileName: "security-filevault.sh", scriptContent: b64(fvOld), lastModifiedDateTime: "2026-11-01T10:00:00Z",
      assignments: [{ target: { "@odata.type": "#microsoft.graph.groupAssignmentTarget", groupId: "g-all" } }, { target: { "@odata.type": "#microsoft.graph.exclusionGroupAssignmentTarget", groupId: "g-kiosk" } }] },
    { id: "s-2", displayName: "Legacy disk check", description: "made by hand", customAttributeType: "integer", runAsAccount: "system",
      fileName: "disk.sh", scriptContent: b64("#!/bin/sh\necho 42"), lastModifiedDateTime: "2026-10-01T10:00:00Z", assignments: [] },
  ];
  const json = (status, body, headers) => new Response(body === null ? null : JSON.stringify(body), { status, headers: Object.assign({ "Content-Type": "application/json" }, headers || {}) });
  const BASE = "https://graph.microsoft.com/beta/deviceManagement/deviceCustomAttributeShellScripts";
  window.fetch = async (url, opts) => {
    opts = opts || {};
    const method = opts.method || "GET", body = opts.body ? JSON.parse(opts.body) : undefined;
    STUB.calls.push({ method, url, body, headers: opts.headers || {} });
    /* first list call is throttled once to exercise Retry-After handling */
    if (!STUB.throttled && method === "GET" && url.startsWith(BASE + "?")) { STUB.throttled = true; return json(429, { error: { code: "TooManyRequests", message: "slow down" } }, { "Retry-After": "0" }); }
    if (method === "GET" && url.startsWith(BASE + "?")) return json(200, { value: DB.map(s => ({ id: s.id, displayName: s.displayName })) });
    let m;
    if ((m = url.match(/\/deviceCustomAttributeShellScripts\/([^/?]+)\/deviceRunStates(\?.*)?$/))) {
      const page2 = url.includes("skiptoken");
      const mk = (i, st, val) => ({ id: "rs" + i, runState: st, resultMessage: val, errorDescription: st === "fail" ? "zsh: read-only variable: status" : null,
        lastStateUpdateDateTime: new Date(Date.now() - 3600e3).toISOString(), managedDevice: { id: "md-" + i, deviceName: "MAC-00" + i, userPrincipalName: "user" + i + "@contoso.com" } });
      if (m[1] === "s-1") return page2 ? json(200, { value: [mk(3, "pending", "")] }) : json(200, { value: [mk(1, "fail", ""), mk(2, "success", "On\n")], "@odata.nextLink": BASE + "/s-1/deviceRunStates?$skiptoken=abc" });
      return json(200, { value: [mk(1, "success", "7"), mk(2, "success", "Off")] });
    }
    if ((m = url.match(/\/deviceCustomAttributeShellScripts\/([^/?]+)\/assign$/)) && method === "POST") {
      const s = DB.find(x => x.id === m[1]); if (!s) return json(404, { error: { code: "NotFound", message: "nope" } });
      s.assignments = body.deviceManagementScriptAssignments.map(a => ({ target: a.target })); return json(204, null);
    }
    if ((m = url.match(/\/deviceCustomAttributeShellScripts\/([^/?]+)(\?.*)?$/))) {
      const i = DB.findIndex(x => x.id === m[1]);
      if (i < 0) return json(404, { error: { code: "NotFound", message: "nope" } });
      if (method === "GET") return json(200, DB[i]);
      if (method === "PATCH") { Object.assign(DB[i], body, { lastModifiedDateTime: new Date().toISOString() }); return json(204, null); }
      if (method === "DELETE") { DB.splice(i, 1); return json(204, null); }
    }
    if (url === BASE && method === "POST") {
      if (body.customAttributeType === "bogus") return json(400, { error: { code: "BadRequest", message: JSON.stringify({ Message: "Invalid type - Operation ID (for customer support): 123" }) } });
      const s = Object.assign({ id: "new-" + (++n), assignments: [], lastModifiedDateTime: new Date().toISOString() }, body); DB.push(s); return json(201, s);
    }
    if (url.includes("/v1.0/organization")) return json(200, { value: [{ id: "tenant-1", displayName: "Contoso", verifiedDomains: [{ name: "contoso.onmicrosoft.com", isDefault: false, isInitial: true }, { name: "contoso.com", isDefault: true }] }] });
    if (url.includes("/v1.0/directoryObjects/getByIds")) return json(200, { value: groups.filter(g => body.ids.includes(g.id)) });
    if (url.includes("/v1.0/groups")) {
      const q = decodeURIComponent((url.match(/displayName:([^"]*)"/) || [])[1] || "").toLowerCase();
      return json(200, { value: groups.filter(g => !q || g.displayName.toLowerCase().includes(q)).map(g => Object.assign({ groupTypes: [] }, g)) });
    }
    return json(404, { error: { code: "NoRoute", message: method + " " + url } });
  };
})();
