# MacAttribute.app

**Find. Build. Deploy. Report.**

**MacAttribute** is a free, open-source browser app and community library for **macOS custom attributes in Microsoft Intune**. Pick a ready-made attribute or build your own, test it on your Mac, deploy it to Entra groups, and see the results across your fleet.

**No backend. No installation. No PowerShell.** Sign in to your own tenant, or try the demo tenant without signing in.

### [🚀 Launch MacAttribute](https://macattribute.app/) · [🧪 Try the demo tenant](https://macattribute.app/?demo) · [🐛 Report an issue](https://github.com/Simsen/MacAttribute/issues)

> [!WARNING]
> **Beta: not fully tested yet.** MacAttribute is new and still changing quickly.
> - The attribute scripts pass local tests on one Mac (macOS 27, Apple silicon), but **most have not been validated under Intune on a real fleet yet**. 28 of 43 attributes are marked **preview**.
> - Deploying and reading results has only been tried against a small test tenant. Intune custom attributes use a **Microsoft Graph beta** API that can change without notice.
> - **Review every script before you deploy it**, and start with a test group, not all Macs.
>
> Found something that doesn't work? Please [open an issue](https://github.com/Simsen/MacAttribute/issues).

## How it works

**Pick or build → Test on your Mac → Deploy → Read results → Act on them**

1. **Find an attribute** in the library, or build one in the **Builder** from a template or an imported Jamf extension attribute.
2. **Test it on your Mac**: copy the test command, run it in Terminal and paste the output back. MacAttribute checks it against the attribute's data type.
3. **Sign in to Intune** and **deploy** one attribute, several, or a whole bundle. Assigning groups is optional: you can upload now and assign later.
4. Macs run the script after their next check-in. **Deployments** shows each Mac's value or error, and **Fleet Explorer** combines several attributes into one table per Mac.
5. **Act on the results.** Every attribute says what to do with each outcome, and the built-in guide explains how results can drive groups, policies and apps.

## Why MacAttribute?

| Feature | What it means |
| --- | --- |
| **Community library** | 43 attributes across 9 categories, each with a description, example output, changelog and "what to do with the result". |
| **Attribute bundles** | Curated sets you deploy in one go, with status showing which parts are already in your tenant. |
| **Builder** | 6 templates with automatic shell quoting, plus import of Jamf extension attributes. |
| **Version tracking** | Knows which library version each Intune script runs, shows a diff and updates it with one click. |
| **Fleet Explorer** | Join the results of many attributes per Mac. Filter, sort, save views, export CSV. |
| **Your own tenant** | Multi-tenant Microsoft Entra sign-in with delegated permissions. |
| **No backend** | Runs in your browser and talks directly to Microsoft Graph. No tenant data reaches a developer server; only anonymous page visits are counted. |
| **Open source** | Every script is plain zsh in this repo. Read it, test it, improve it. |

## Library

Attributes marked with * are **preview** and need the most testing.

| Category | Attributes |
| --- | --- |
| **Security** | FileVault, Firewall, Firewall Stealth Mode\*, Gatekeeper\*, SIP, Signed System Volume\*, Local Administrators, Local Admin Count, Automatic Login\*, Guest Account\*, Root Account\*, Screen Lock Policy\*, Sharing Services\*, Sudo Timeout\* |
| **Privacy** | AirDrop\*, Siri\*, iCloud Drive\*, iCloud Desktop & Documents\*, Apple Intelligence restrictions\* |
| **Identity** | Platform SSO registration\*, Secure Token users\*, MDM-managed user\*, Signed-in user is admin\* |
| **Applications** | Company Portal, Defender version, Defender running\*, Defender PUA protection\*, Edge\*, OneDrive\* |
| **Operating System** | macOS version, Days since restart, Automatic updates\*, Network time\* |
| **Hardware** | Architecture, Battery cycle count, Battery condition\*, Free disk space, Physical memory\* |
| **Intune & MDM** | Enrollment type, Bootstrap Token escrow\* |
| **Certificates** | Wi-Fi certificate expiry\* |
| **Developer** | Homebrew, Rosetta 2 |

### Attribute bundles

| Bundle | Attributes | Purpose |
| --- | --- | --- |
| **CIS Benchmark Check** | 17 | Measure the automatable CIS Apple macOS Benchmark recommendations before you enforce them. Aligned with CIS, not certified or endorsed by CIS. |
| **Security Essentials** | 7 | The baseline security posture for every Mac. |
| **Privacy Review** | 5 | See how iCloud, AirDrop, Siri and Apple Intelligence are used before you restrict them. |
| **Platform SSO Readiness** | 6 | Track a Platform SSO rollout from pilot to every device. |
| **Microsoft App Health** | 5 | Check that the Microsoft agents are installed and up to date. |
| **Hardware Lifecycle** | 6 | Data for planning device replacements. |
| **Developer Macs** | 3 | See which developer tooling is on your Macs. |

You don't need the app to use the library: browse [`attributes/`](attributes/), copy a `script.zsh` and upload it in Intune under **Devices → macOS → Custom attributes**.

> [!TIP]
> Intune assignment filters and Entra dynamic groups **can't read custom attribute values**. To target Macs based on a result, use a static group or copy the result into an Entra extension attribute with automation. The in-app guide (**How results drive policies and apps**) explains the options.

## Requirements

- A Microsoft Intune tenant with **macOS devices enrolled**.
- An admin account with an Intune role that can manage device scripts (for example **Intune Administrator**, or a custom role with *Device configurations*).
- Consent for the delegated Microsoft Graph permissions below. Depending on tenant policy, an administrator may need to approve them.

## Permissions and privacy

MacAttribute requests these **delegated Microsoft Graph permissions**:

| Permission | Why it is needed |
| --- | --- |
| `DeviceManagementScripts.Read.All` | List custom attributes, their scripts, assignments and results. Requested at sign-in. |
| `DeviceManagementManagedDevices.Read.All` | Show device names next to results. |
| `Group.Read.All` | Search groups and show assignment names. |
| `User.Read` | Identify the signed-in account and tenant. |
| `DeviceManagementScripts.ReadWrite.All` | Create, update, assign and delete. **Requested only the first time you deploy.** |

The app uses **MSAL.js with authorization code + PKCE** and no client secret. Tokens are cached in the browser tab's `sessionStorage`, so they are gone when you close the tab. Tokens and tenant data stay in your browser and go only to Microsoft.

macattribute.app counts page visits with [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/): no cookies, no stored IP addresses, and nothing about your tenant, devices or scripts.

> [!NOTE]
> Delegated consent doesn't replace Intune RBAC. Every action runs as the signed-in admin and is limited by their Intune role.

## How version tracking works

Every attribute deployed from the library gets a marker in its description and on the second line of the script:

```text
# MacAttribute: security-filevault@1.0.1 · https://macattribute.app
```

That's how Deployments knows which library attribute and version each Intune script is, flags updates and shows the diff. Attributes created outside MacAttribute still show up with results, assignments and script, just without version tracking.

## Self-hosting

You can run MacAttribute with your **own Entra app registration**.

1. **Microsoft Entra admin center → App registrations → New registration.** Single tenant is fine for your own use; a public copy must be **multi-tenant**.
2. Add the platform **Single-page application** with your exact URL as redirect URI, including the trailing slash (for example `https://macattribute.contoso.com/` and `http://localhost:5180/`).
3. Add the **delegated Microsoft Graph permissions** above and grant admin consent.
4. Put the **Application (client) ID** in `config.js`, or paste it in the app's **Connect to Intune** dialog (saved in that browser only).

No client secret and no build step: it's static files.

### Run locally

```sh
git clone https://github.com/Simsen/MacAttribute.git
cd MacAttribute
./scripts/serve.sh          # http://localhost:5180/
```

Opening `index.html` from disk works for the library and Builder, but Microsoft sign-in needs http(s).

### GitHub Pages

`.github/workflows/deploy.yml` publishes to GitHub Pages on every push to `main`. It uses the committed `config.js`, unless the repo secrets `AZURE_CLIENT_ID` (and optionally `AZURE_TENANT_ID`) override it. Set your own domain in `CNAME`. The Cloudflare Web Analytics snippet is only added when the workflow runs in `Simsen/MacAttribute`, so forks don't report to it.

## Development

```text
index.html                    the web app (no build step)
assets/app.js                 UI
assets/tenant-graph.js        MSAL sign-in + Microsoft Graph calls
assets/tenant-demo.js         demo tenant with sample data, same interface
attributes/<category>/<id>/   script.zsh + metadata.json for each attribute
packs/<id>.json               attribute bundles
schema/                       JSON Schemas for attributes and bundles
library.js / library.json     generated from attributes/ and packs/
vendor/                       @azure/msal-browser (MIT)
```

```sh
node scripts/build-library.mjs           # validate and regenerate library.js / library.json
node scripts/build-library.mjs --check   # validate only (runs in CI)
./scripts/test-local.sh                  # run every attribute script on this Mac (sudo for root context)
./scripts/test-ui.sh                     # headless Chrome: demo tenant + Graph code against a fake Graph
```

## Contributing and feedback

MacAttribute is a community project. **Test results from real fleets are the most valuable contribution right now**: which attributes work, which fail, and on which macOS versions.

- [Report a bug or a failing attribute](https://github.com/Simsen/MacAttribute/issues)
- Add or improve an attribute: see [CONTRIBUTING.md](CONTRIBUTING.md)

When reporting a problem, include the attribute id and version, macOS version and the error. **Never include tenant IDs, device names, usernames or tokens.**

## Credits

- [Microsoft shell-intune-samples](https://github.com/microsoft/shell-intune-samples) (MIT): several scripts are adapted from its custom attribute samples. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- [Oktay Sari / allthingscloud.blog](https://allthingscloud.blog/): ideas for privacy attributes and for acting on results.
- [CIS Apple macOS Benchmarks](https://www.cisecurity.org/benchmark/apple_os) and the [macOS Security Compliance Project](https://github.com/usnistgov/macos_security): the basis for the CIS bundle.
- [MSAL.js](https://github.com/AzureAD/microsoft-authentication-library-for-js) for Microsoft sign-in.

## License and disclaimer

Licensed under the **MIT License**. See [LICENSE](LICENSE). Scripts adapted from other projects keep their original copyright notice.

MacAttribute is an **independent community project**, not an official Microsoft or Apple product, and not affiliated with, endorsed by or supported by Microsoft, Apple or the Center for Internet Security. Microsoft, Intune and Entra are trademarks of the Microsoft group of companies. Apple and macOS are trademarks of Apple Inc. CIS is a trademark of the Center for Internet Security.
