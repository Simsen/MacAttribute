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

## Mockup views

- **Library**: searchable attributes from `library.js`, with metadata, source link and a copyable script
- **Builder**: templates that generate shell-quoted scripts
- **Fleet Explorer**: saved views, status grading, sort/filter, CSV export and stale/no-result handling (sample data)
- **Attribute Packs**: bundles from `packs/` with a review, pilot, confirm and monitor flow

Same design system as MSIinfo.com, MacPPPC.com, AutopilotQR.app and IntuneScope.app.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Spec and roadmap: [MacAttribute-Studio.md](MacAttribute-Studio.md).

## Script status

All scripts pass `scripts/test-local.sh` on macOS 27.2.1 (Apple silicon, not MDM-enrolled). They have **not** been validated under Intune yet. Attributes marked `preview` need the most testing.
