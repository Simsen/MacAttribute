# MacAttribute.app

Community library and tooling for **macOS custom attributes in Microsoft Intune**: discover, build, deploy and report.

> **Status:** design mockup. Open `index.html` in a browser. Devices, results and tenant actions are sample data. Nothing connects to Microsoft Graph. The attribute library is real.

## Repository layout

```text
attributes/<category>/<id>/
  script.zsh        the custom attribute script, ready to upload to Intune
  metadata.json     name, type, execution context, example output…
packs/<id>.json     curated bundles of attributes
schema/             JSON Schemas for metadata and packs
scripts/
  build-library.mjs validates everything and generates library.js + library.json
  test-local.sh     runs each script on this Mac and checks the output type
  test-ui.sh        click-through test of the web app in headless Chrome
tests/              UI test harness
library.js          generated, loaded by index.html (also works from file://)
library.json        generated, for other tools
index.html          the web app (mockup)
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

## Feature coverage

The mockup covers every capability in the competitive feature matrix (spec section 5):

| Capability | Where in the mockup |
|---|---|
| Community attribute library | `attributes/`, Library |
| Searchable attribute catalog | Library: search and category filters |
| Graphical attribute builder | Builder |
| Parameterized templates | Builder → Template (6 templates, input is shell-quoted) |
| Integrated local testing | "Test on this Mac": copy, run with `pbpaste \| sudo /bin/zsh`, paste output, validated against the data type |
| Intune Graph integration | Sign in to Intune (delegated permissions; sample tenant) |
| Attribute deployment | Deploy dialog: name prefix, review, explicit confirmation |
| Group assignment management | Deploy dialog + Deployments → Assignments (include / exclude) |
| Bulk deployment | Library multi-select → Deploy N |
| Attribute packs | Attribute Packs → review, export, deploy |
| Device result reporting | Deployments → Device results (success / failed / pending, filter, CSV) |
| Cross-attribute fleet reporting | Fleet Explorer |
| User-defined inventory views | Fleet Explorer → Customize columns → Save view |
| Jamf attribute import | Builder → Import or edit script (XML export or script; strips `<result>`, maps type, flags Jamf-only code) |
| Attribute export | Download script + metadata, bundle export, pack export, tenant export (JSON), CSV |
| Attribute version management | `changelog` in metadata, tenant vs library version, line diff, Update / Update all |
| Browser-based admin experience | Single static page, no backend |

## Tests

```sh
node scripts/build-library.mjs --check   # schema, structure, generated files
./scripts/test-local.sh                  # runs every attribute script on this Mac
./scripts/test-ui.sh                     # click-through test of index.html in headless Chrome
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Spec and roadmap: [MacAttribute-Studio.md](MacAttribute-Studio.md).

## Script status

All scripts pass `scripts/test-local.sh` on macOS 27.2.1 (Apple silicon, not MDM-enrolled). They have **not** been validated under Intune yet. Attributes marked `preview` need the most testing.
