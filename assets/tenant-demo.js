/* MacAttribute.app — demo tenant provider.
 * Same interface as the Graph provider, backed by in-memory sample data, so the
 * app can be explored without an Intune tenant. Nothing here is real.
 */
(function () {
  "use strict";
  const LIB = (window.MACATTRIBUTE_LIBRARY || { attributes: [] }).attributes;
  const lib = id => LIB.find(a => a.id === id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const delay = () => sleep(120 + Math.random() * 180);

  /* ---- sample devices ---- */
  function rnd(seed) { let x = seed; return () => ((x = (x * 16807) % 2147483647) / 2147483647); }
  const r = rnd(42), pick = a => a[Math.floor(r() * a.length)];
  const MODELS = ["MBA", "MBP", "MINI", "IMAC", "STUDIO"];
  const NOW = Date.now();
  const DEV = Array.from({ length: 24 }, (_, i) => {
    const model = pick(MODELS), laptop = model === "MBA" || model === "MBP", arch = r() < .88 ? "arm64" : "x86_64", stale = r() < .08;
    const user = pick(["anna", "bo", "carl", "dina", "emil", "freja", "gustav", "hanna", "ida", "jonas", "karin", "lars"]);
    const admins = r() < .7 ? 0 : r() < .7 ? 1 : 2;
    return {
      id: "dev-" + i, name: `${model}-${1001 + i}`, user, laptop, stale,
      lastRun: new Date(NOW - (stale ? 72 + Math.floor(r() * 200) : Math.floor(1 + r() * 20)) * 3600e3),
      v: {
        "security-local-admin-count": admins, "security-local-admins": admins === 0 ? "None" : admins === 1 ? user : user + ", itadmin",
        "security-filevault": r() < .9 ? "On" : r() < .5 ? "Encrypting" : "Off", "security-firewall": r() < .85 ? "On" : "Off",
        "security-sip": r() < .97 ? "Enabled" : "Disabled", "identity-psso": r() < .75 ? "Registered" : r() < .5 ? "Pending" : "Not registered",
        "identity-securetoken": r() < .9 ? user : "None", "mdm-enrollment": r() < .85 ? "ADE" : "User-approved", "hardware-arch": arch,
        "hardware-battery-cycles": laptop ? Math.floor(r() * 900) : -1, "hardware-free-disk": Math.floor(15 + r() * 450),
        "os-uptime-days": Math.floor(r() * r() * 40),
        "apps-defender": r() < .08 ? "Not installed" : pick(["101.25092.0004", "101.25092.0004", "101.25082.0003"]),
        "apps-company-portal": pick(["5.2610.0", "5.2610.0", "5.2609.0"]), "os-version": pick(["27.2.1 (26B131)", "27.2.1 (26B131)", "27.1 (26A220)", "26.7.2 (25H120)"]),
        "dev-rosetta": arch === "arm64" ? (r() < .3 ? "Installed" : "Not installed") : "Not applicable", "dev-homebrew": r() < .25 ? "Installed" : "Not installed",
        "privacy-airdrop": pick(["Contacts Only", "Contacts Only", "Everyone", "Off"]), "privacy-siri": r() < .6 ? "Off" : "On",
        "privacy-icloud-drive": r() < .7 ? "On" : "Off", "privacy-icloud-desktop-documents": r() < .35 ? "On" : "Off",
        "privacy-apple-intelligence": r() < .5 ? "Not restricted" : "Restricted: ChatGPT extension, ChatGPT sign-in", "apps-defender-pua": r() < .8 ? "Block" : "Audit",
        "hardware-battery-condition": laptop ? (r() < .85 ? "Normal" : "Service Recommended") : "No battery", "security-gatekeeper": r() < .95 ? "On" : "Off",
        "mdm-bootstrap-token": r() < .9 ? "Escrowed" : "Not escrowed", "identity-mdm-managed-user": user, "hardware-ram": pick([8, 16, 16, 24, 32]),
        "apps-defender-running": r() < .92 ? "Running" : "Not running: wdavdaemon_enterprise", "identity-user-admin": admins ? "Admin" : "Standard",
        "apps-edge": pick(["158.0.4370.45", "158.0.4370.45", "157.0.4356.62"]), "apps-onedrive": pick(["26.213.1101", "26.201.1022"]),
        "security-firewall-stealth": r() < .6 ? "On" : "Off", "security-sharing-services": r() < .75 ? "None" : pick(["Remote Login", "Screen Sharing", "File Sharing", "Remote Login, Screen Sharing"]),
        "os-auto-update": r() < .7 ? "All on" : pick(["Off: Install macOS updates", "Off: App Store apps", "Off: Install macOS updates, App Store apps"]),
        "security-screen-lock": r() < .8 ? "Idle 15 min, password immediately" : "Not enforced by profile", "security-guest-account": r() < .95 ? "Disabled" : "Enabled",
        "security-auto-login": r() < .97 ? "Off" : "On (" + user + ")", "security-root-account": "Disabled", "security-sudo-timeout": r() < .3 ? "0 min" : "5 min",
        "os-time-sync": r() < .95 ? "On (time.apple.com)" : "Off", "security-ssv": "Enabled",
        "certs-expiry": "2027-0" + (1 + Math.floor(r() * 9)) + "-1" + Math.floor(r() * 9) + "T09:00:00Z",
      },
    };
  });

  const G = ["All Macs", "Mac Pilot", "IT Admin Macs", "Developers – Mac", "Finance – Mac", "Shared & Kiosk Macs", "Executives – Mac",
    "SG-Intune-macOS-Ring0", "SG-Intune-macOS-Ring1", "SG-Intune-macOS-Ring2"].map((n, i) => ({ id: "grp-" + i, name: n, dynamic: n.startsWith("SG-") }));
  const grp = n => G.find(g => g.name === n);
  const pilot = new Set(DEV.filter((_, i) => i % 3 === 0).map(d => d.id));

  /* Two attributes deliberately run older versions so update + diff have something to show */
  const OLD = {
    "security-filevault": { ver: "1.0.0", fail: "security-filevault.sh:4: read-only variable: status",
      script: s => s.replace("fv=$(", "status=$(").replace('case "$fv"', 'case "$status"') },
    "hardware-battery-cycles": { ver: "1.0.0", script: () => "#!/bin/zsh\nc=$(/usr/sbin/ioreg -r -c AppleSmartBattery -k CycleCount 2>/dev/null | /usr/bin/awk '/^ *\"CycleCount\" = / {print $NF; exit}')\necho ${c:--1}" },
  };
  const mark = (s, id, ver) => s.replace(/^(#![^\n]*\n)/, `$1# MacAttribute: ${id}@${ver} · https://macattribute.app\n`);
  let seq = 0;
  const seed = (id, inc, exc, modified) => {
    const a = lib(id); if (!a) return null; const o = OLD[id], ver = o ? o.ver : a.version;
    return { tid: "demo-" + (++seq), displayName: ({ Security: "SEC", Privacy: "PRIV", Identity: "ID", Hardware: "HW", Applications: "APP", "Operating System": "OS", "Intune & MDM": "MDM", Certificates: "CERT", Developer: "DEV" }[a.category] || "MAC") + "-" + a.name, description: a.description + "\nMacAttribute: " + id + "@" + ver,
      type: a.dataType, ctx: a.executionContext, fileName: id + ".sh", script: mark(o ? o.script(a.script) : a.script, id, ver),
      libId: id, libVer: ver, modified, include: inc.map(grp), exclude: exc.map(grp), allDevices: false, allUsers: false };
  };
  let ATTRS = [
    seed("security-filevault", ["All Macs"], ["Shared & Kiosk Macs"], "2026-11-12T10:00:00Z"),
    seed("security-local-admins", ["All Macs"], [], "2026-11-12T10:05:00Z"),
    seed("identity-psso", ["Mac Pilot"], [], "2026-11-20T08:30:00Z"),
    seed("hardware-battery-cycles", ["All Macs"], [], "2026-10-30T14:00:00Z"),
    seed("apps-defender", ["All Macs"], [], "2026-11-02T09:00:00Z"),
  ].filter(Boolean);
  const clone = x => JSON.parse(JSON.stringify(x));

  function inScope(d, x) {
    const member = g => g.name === "All Macs" || (g.name === "Mac Pilot" && pilot.has(d.id)) || (g.name === "Developers – Mac" && d.v["dev-homebrew"] === "Installed")
      || (g.name === "Shared & Kiosk Macs" && d.name.startsWith("MINI"));
    if (x.exclude.some(member)) return false;
    return x.allDevices || x.include.some(member);
  }

  const provider = {
    kind: "demo",
    account: { name: "Demo admin", username: "admin@contoso.onmicrosoft.com", tenant: "demo", label: "Demo tenant · sample data" },
    async signOut() {},
    async organization() { await delay(); return { id: "00000000-0000-0000-0000-000000000000", name: "Contoso (demo)", domain: "contoso.onmicrosoft.com" }; },
    async list() { await delay(); return clone(ATTRS).sort((a, b) => a.displayName.localeCompare(b.displayName)); },
    async runStates(tid) {
      await delay();
      const x = ATTRS.find(a => a.tid === tid); if (!x) return [];
      const broken = OLD[x.libId] && OLD[x.libId].fail && x.libVer === OLD[x.libId].ver;
      return DEV.filter(d => inScope(d, x)).map(d => {
        const base = { deviceId: d.id, deviceName: d.name, user: d.user, lastRun: d.lastRun };
        if (d.stale) return { ...base, state: "pending", value: "", note: "Not run yet", lastRun: null };
        if (broken) return { ...base, state: "failed", value: "", note: OLD[x.libId].fail };
        if (x.libId === "identity-psso" && x.ctx !== "user") return { ...base, state: "failed", value: "", note: "app-sso needs the user context" };
        let v = x.libId && d.v[x.libId] !== undefined ? d.v[x.libId] : (x.example || "OK");
        if (x.libId === "hardware-battery-cycles" && x.libVer === "1.0.0" && v < 0) v = 0; // the 1.0.0 bug
        return { ...base, state: "success", value: String(v), note: "" };
      });
    },
    async searchGroups(q) { await delay(); q = q.toLowerCase(); return G.filter(g => !q || g.name.toLowerCase().includes(q)).map(clone); },
    async create(x) {
      await delay(); const m = (x.description || "").match(/MacAttribute:\s*([a-z0-9-]+)@(\d+\.\d+\.\d+)/);
      const rec = { tid: "demo-" + (++seq), displayName: x.displayName, description: x.description, type: x.type, ctx: x.ctx, fileName: x.fileName,
        script: x.script, libId: m ? m[1] : null, libVer: m ? m[2] : null, modified: new Date().toISOString(), include: [], exclude: [],
        allDevices: false, allUsers: false, example: x.example };
      ATTRS.push(rec); return rec.tid;
    },
    async update(tid, x) {
      await delay(); const rec = ATTRS.find(a => a.tid === tid); if (!rec) throw new Error("Not found");
      const m = (x.description || "").match(/MacAttribute:\s*([a-z0-9-]+)@(\d+\.\d+\.\d+)/);
      Object.assign(rec, { displayName: x.displayName, description: x.description, script: x.script, ctx: x.ctx, fileName: x.fileName,
        libId: m ? m[1] : rec.libId, libVer: m ? m[2] : rec.libVer, modified: new Date().toISOString() });
    },
    async assign(tid, a) {
      await delay(); const rec = ATTRS.find(x => x.tid === tid); if (!rec) throw new Error("Not found");
      rec.include = clone(a.include || []); rec.exclude = clone(a.exclude || []); rec.allDevices = !!a.allDevices; rec.modified = new Date().toISOString();
    },
    async remove(tid) { await delay(); ATTRS = ATTRS.filter(a => a.tid !== tid); },
  };
  window.MacAttributeDemo = provider;
})();
