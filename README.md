# MacAttribute

Community library and tooling for **macOS custom attributes in Microsoft Intune**: discover, build, deploy and report.

> **Status:** design mockup. Open `index.html` in a browser. All devices, results and tenant actions are sample data. Nothing connects to Microsoft Graph.

## Mockup views

- **Library**: searchable attributes by category, with metadata, example output and a copyable zsh script
- **Builder**: templates (app version, app installed, pkg receipt, plist value, process, path) that generate shell-quoted scripts
- **Fleet Explorer**: saved views across many attributes, status grading, sorting, filtering, CSV export, and stale/no-result handling
- **Attribute Packs**: curated bundles with a review, pilot, confirm and monitor flow

Same design system as MSIinfo.com, MacPPPC.com, AutopilotQR.app and IntuneScope.app.

## Spec

See [`MacAttribute-Studio.md`](MacAttribute-Studio.md) for the concept, architecture and roadmap.

## Script status

The 18 library scripts were run locally on macOS 27.2.1 (Apple silicon, not MDM-enrolled) and return normalized output. They still need validating under Intune (root context, user context for Platform SSO) before any real use.
