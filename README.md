# MacAttribute.app

Community library and tooling for **macOS custom attributes in Microsoft Intune**: discover, build, deploy and report.

> **Status:** beta. The library, Builder and Jamf import work offline. Sign in to Intune to deploy and report, or explore the built-in demo tenant (`?demo`).

## Run it

```sh
./scripts/serve.sh          # http://localhost:5180/
```

Opening `index.html` straight from disk works for the library and Builder. Microsoft sign-in needs http(s), so use `serve.sh` or a static host.

### Connect to Intune

MacAttribute calls Microsoft Graph **from your browser with your own delegated sign-in**. There is no backend, and no tenant data leaves the browser.

1. Entra admin center → **App registrations** → New registration (single tenant is fine).
2. Platform **Single-page application**, redirect URIs `https://macattribute.app/` and `http://localhost:5180/`.
3. **API permissions** → Microsoft Graph → *Delegated* → Grant admin consent:

   | Permission | Used for |
   |---|---|
   | `DeviceManagementScripts.Read.All` | List custom attributes, scripts and assignments (requested at sign-in) |
   | `DeviceManagementManagedDevices.Read.All` | Device names on run states |
   | `Group.Read.All` | Search groups and show assignment names |
   | `DeviceManagementScripts.ReadWrite.All` | Create, update, assign and delete. Requested only when you deploy (incremental consent) |

4. Either put the Client ID in `config.js` (for a hosted copy everyone uses) or paste it in the app's **Connect to Intune** dialog (saved in that browser).

### Hosting (macattribute.app)

`.github/workflows/deploy.yml` publishes the site to GitHub Pages on every push to `main`, with `CNAME` set to `macattribute.app`. It writes `config.js` from the repo secrets `AZURE_CLIENT_ID` (and optional `AZURE_TENANT_ID`, default `organizations`). For the public site the app registration must be **multi-tenant** (*Accounts in any organizational directory*) so admins from other tenants can sign in and consent. The workflow is skipped while the repo is private.

The signed-in admin also needs an Intune role that can manage device scripts (for example *Intune Administrator* or a custom role with *Device configurations*).

### How it tracks library versions

Every attribute deployed from the library gets a marker in its description and on the second line of the script:

```text
# MacAttribute: security-filevault@1.0.1 · https://macattribute.app
```

That's how Deployments knows which library attribute and version each Intune script is, flags updates and shows the diff. Attributes created outside MacAttribute still show up, with results, assignments and their script, but without version tracking.

## Repository layout

```text
index.html          the web app (no build step)
assets/
  app.js            UI
  tenant-graph.js   MSAL sign-in + Microsoft Graph calls (Intune custom attributes, groups, run states)
  tenant-demo.js    demo tenant with sample data, same interface
  app.css
config.js           optional built-in Client ID for hosted copies
vendor/             @azure/msal-browser 5.11.0 (MIT)
attributes/<category>/<id>/
  script.zsh        the custom attribute script
  metadata.json     name, type, execution context, example output, changelog…
packs/<id>.json     curated bundles of attributes
schema/             JSON Schemas for metadata and packs
library.js/.json    generated from attributes/ and packs/
scripts/
  build-library.mjs validate + generate library.js / library.json
  test-local.sh     run every attribute script on this Mac
  test-ui.sh        click-through test: demo tenant + real Graph code against a fake Graph
  serve.sh          local web server for sign-in
tests/              UI harness and the fake MSAL/Graph backend
```

The library works without the app: browse `attributes/`, copy a `script.zsh` and upload it in Intune under **Devices → macOS → Custom attributes**.

## Library

| Category | Attributes |
|---|---|
| Security | FileVault, local admins, local admin count, firewall, SIP |
| Identity | Platform SSO registration (user context), Secure Token users |
| Hardware | Architecture, battery cycle count, free disk space |
| Applications | Microsoft Defender version, Company Portal version |
| Operating System | macOS version + build, days since restart |
| Intune & MDM | Enrollment type |
| Certificates | Certificate expiry (date) |
| Developer | Homebrew, Rosetta 2 |

## Features

| Capability | How |
|---|---|
| Community attribute library | `attributes/`, searchable with category filters |
| Graphical builder + templates | 6 templates with automatic shell quoting |
| Jamf attribute import | Paste an EA XML export or script. Strips `<result>`, maps the type, flags Jamf-only code |
| Local testing | Copy → `pbpaste \| sudo /bin/zsh` → paste output → validated against the data type |
| Deploy, bulk deploy, bundles | Create or update scripts, assign to Entra groups (include/exclude/all devices), explicit review confirmation |
| Device results | Per-attribute run states: value, failure message, last run, filter, CSV |
| Fleet Explorer | Join results of many attributes per Mac. Built-in and saved views, sort, filter, CSV |
| Version management | Library marker → update available, diff, Update / Update all |
| Export | Scripts + metadata, attribute bundles, tenant export (JSON), CSV |

## Tests

```sh
node scripts/build-library.mjs --check   # schema, structure, generated files
./scripts/test-local.sh                  # runs every attribute script on this Mac
./scripts/test-ui.sh                     # headless Chrome: demo tenant + Graph provider against a fake Graph
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Spec and roadmap: [MacAttribute-Studio.md](MacAttribute-Studio.md). Some scripts are adapted from Microsoft's MIT-licensed [shell-intune-samples](https://github.com/microsoft/shell-intune-samples); see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Status

- All library scripts pass `scripts/test-local.sh` on macOS 27.2.1 (Apple silicon). They have **not** been validated under Intune yet, and attributes marked `preview` need the most testing.
- The Graph integration is tested against a fake Graph backend (`tests/graph-stub.js`), not yet against a live tenant. Custom attributes are a Graph **beta** API.

## License

[MIT](LICENSE). Scripts adapted from other projects keep their original copyright notice; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
