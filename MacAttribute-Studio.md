# MacAttribute Studio

> Open-source community tool for discovering, building, deploying and reporting on macOS custom attributes in Microsoft Intune.

**Status:** Brainstorming and proposed architecture. Not a validated implementation specification.

## 1. Concept

**Discover → Customize → Test → Deploy → Monitor**

Target audience: Intune administrators, rather than end users or another managed-device agent.

- Browse a community-maintained library of custom attributes.
- Create and customize attributes without writing scripts from scratch.
- Test scripts locally on a Mac.
- Connect to Microsoft Intune through Microsoft Graph.
- Deploy attributes and manage group assignments.
- Review collected results across managed Macs.
- Export results for reporting and analysis.
- Maintain version control of deployed scripts.

The community library should be independently usable from GitHub.

## 2. Existing ecosystem and differentiation

Microsoft Graph exposes the `deviceCustomAttributeShellScript` resource and device run states. Intune supports String, Integer and Date attribute types. Validate beta API behavior in a test tenant.

| Project | Relevant functionality |
|---|---|
| [Intune My Macs](https://github.com/microsoft/intune-my-macs) | Custom attribute library and automated deployment |
| [Intuneomator](https://github.com/gilburns/Intuneomator) | Custom attribute management and Jamf extension attribute import |
| [IntuneManagement](https://github.com/Micke-K/IntuneManagement) | Export and documentation |
| [Package & Push](https://github.com/pathaksomesh06/Package-and-Push) | Native SwiftUI application and Graph integration |
| [MacBeacon](https://github.com/pathaksomesh06/MacBeacon) | Potential complementary endpoint monitoring integration; exact capabilities not verified |
| [macPPPC](https://macpppc.com) | Complementary profile-building tool |

Differentiation: combine a community library, interactive script building, local testing, direct deployment and fleet-wide reporting in a dedicated application. Avoid duplicating existing endpoint monitoring tools.

## 3. Application concept

Suggested navigation: Library, Attribute Builder, Local Testing, Intune Deployment, Fleet Explorer, Attribute Packs, Settings.

Library features: search, category filters, attribute overview, script preview, metadata, expected output, copy/download, version history and deployment actions.

### Example library entries

| Attribute | Category | Type | Illustrative output |
|---|---|---|---|
| Local Administrators | Security | String | admin, simon |
| FileVault Status | Security | String | FileVault is On. |
| Firewall Status | Security | String | Firewall is enabled. |
| Platform SSO Status | Identity | String | Registered |
| Secure Token Users | Identity | String | simon, admin |
| Battery Cycle Count | Hardware | Integer | 142 |
| Hardware Architecture | Hardware | String | arm64 |
| Microsoft Defender Version | Applications | String | 101.26092.0001 |
| Company Portal Version | Applications | String | 5.2609.0 |
| macOS Version | Operating System | String | 26.1 |
| Device Uptime | Operating System | String | 3 days |
| MDM Enrollment Status | Management | String | MDM enrollment: Yes |

### Prototype script snippets

These are illustrative, not production-tested. Normalize output, handle missing tools and errors, validate privileges and execution context before deployment.

```sh
# Local administrators
/usr/bin/dscl . -read /Groups/admin GroupMembership | /usr/bin/cut -d ' ' -f 2-
# FileVault
/usr/bin/fdesetup status
# Firewall
/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate
# Platform SSO (validate user context)
/usr/bin/app-sso platform -s
# Battery cycle count (supported hardware)
/usr/sbin/ioreg -r -c AppleSmartBattery | /usr/bin/awk '/"CycleCount" =/ {print $NF; exit}'
# Architecture
/usr/bin/uname -m
# Defender version
/usr/local/bin/mdatp health --field app_version
# Company Portal version
/usr/bin/defaults read '/Applications/Company Portal.app/Contents/Info' CFBundleShortVersionString
# macOS version
/usr/bin/sw_vers -productVersion
# Uptime
/usr/bin/uptime
# MDM enrollment
/usr/bin/profiles status -type enrollment
```

Secure Token inventory requires additional script development. Example output is simulated, not a live test result.

## 4. Community library

Aim for 50–100 attributes over time.

| Category | Example attributes |
|---|---|
| Identity | Platform SSO status, authentication method, Secure Token, Bootstrap Token |
| Security | Local admins, FileVault, SIP, Gatekeeper, firewall, screen lock |
| Hardware | Battery health, cycle count, architecture, memory, free disk space |
| Applications | App versions, installation status, package receipts |
| Microsoft Defender | Health, onboarding, definitions, system extensions |
| Intune & MDM | Agent version, enrollment status, installed profiles, last agent activity |
| Certificates | Expiration dates, issuing CA, certificate presence |
| Network | DNS configuration, VPN client version, proxy settings |
| Operating System | Uptime, last restart, build version, update availability |
| Microsoft 365 | Office version, update channel, OneDrive version, Edge version |
| User Experience | OneDrive KFM status, default browser, disk space, restart age |
| Developer | Homebrew, Xcode, Rosetta 2, Docker, developer tools |

Each attribute should include standardized metadata, documentation, expected output, supported macOS versions, execution context and permission requirements.

```json
{
  "id": "security-local-admins",
  "name": "Local Administrators",
  "category": "Security",
  "version": "1.0.0",
  "author": "SIMSEN",
  "dataType": "string",
  "executionContext": "system",
  "requiresRoot": false,
  "script": "local-admins.sh",
  "exampleOutput": "admin, simon"
}
```

Community contributors should be able to submit scripts and metadata without modifying the application itself.

## 5. Custom Attribute Builder

Provide configurable templates for administrators who do not want to write shell scripts from scratch.

Example: application name Microsoft Edge, path `/Applications/Microsoft Edge.app`, collection type Version or Installation Status, return type String.

### Version template

```zsh
#!/bin/zsh
APP='/Applications/Microsoft Edge.app'
if [[ -d "$APP" ]]; then
  /usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$APP/Contents/Info.plist"
else
  echo "Not installed"
fi
```

### Installation status template

```zsh
#!/bin/zsh
APP='/Applications/Microsoft Edge.app'
if [[ -d "$APP" ]]; then
  echo "Installed"
else
  echo "Not installed"
fi
```

Other templates:

- Package receipt detection
- File or directory existence
- Plist preference value
- Certificate expiration
- Running process detection
- Local account membership
- Configuration profile presence

Validate parameters, escape shell arguments, review generated scripts and provide predictable typed output.

## 6. Fleet Explorer

Combine results from multiple attributes into a customizable device inventory rather than viewing one attribute at a time.

Illustrative dashboard: 124 managed Macs, 18 attributes, 119 reporting devices.

| Device | Local admins | SSO | FileVault | Battery cycles |
|---|---:|---|---|---:|
| MAC-001 | 1 | Registered | Enabled | 142 |
| MAC-002 | 2 | Registered | Enabled | 76 |
| MAC-003 | 3 | Not registered | Enabled | 815 |
| MAC-004 | 1 | Registered | Disabled | 205 |
| MAC-005 | 1 | Registered | Enabled | 21 |

### Saved views

| View | Attributes |
|---|---|
| Security Overview | Local admins, FileVault, SIP, firewall |
| Identity Overview | Platform SSO, Secure Token, Bootstrap Token |
| Hardware Lifecycle | Battery health, cycle count, memory, model |
| Application Readiness | Defender, Company Portal, Office, VPN |
| Certificate Readiness | Issuing CA, certificate presence, expiration |

Support filters, sortable columns, CSV export, device comparisons and execution timestamps. Distinguish failed, missing and stale data from actual negative results. Graph documents script output and execution timestamps, but response behavior and performance need testing.

## 7. Attribute Packs

Deploy curated collections of related custom attributes.

| Pack | Proposed count | Contents |
|---|---:|---|
| Security Essentials | 12 | FileVault, SIP, Gatekeeper, firewall, local accounts |
| Platform SSO Readiness | 8 | Registration, authentication methods, token status |
| Microsoft Defender Health | 10 | Onboarding, health, definitions, system extensions |
| Hardware Lifecycle | 8 | Battery, storage, memory, hardware information |
| Certificate Readiness | 6 | Expiration, trust chains, issuing CAs |
| Microsoft 365 Health | 10 | Office, Teams, OneDrive, Edge, Company Portal |

Workflow: select pack → review scripts → select pilot group → confirm deployment → monitor results. Counts are illustrative.

## 8. Technical architecture

| Capability | Web application | Native macOS application |
|---|---|---|
| Technology | React / TypeScript | Swift / SwiftUI |
| GitHub Pages hosting | Yes | No |
| Microsoft Graph | Yes | Yes |
| Local script execution | Requires helper | Yes |
| Script building | Yes | Yes |
| Fleet reporting | Yes | Yes |
| Windows administrator support | Yes | No |
| Reuse Package & Push components | Limited | Potentially |
| Installation required | No | Yes |

Proposed approach: web-first, with an optional native helper for local script testing later. No dedicated cloud backend or additional managed-device agent initially.

```mermaid
flowchart TD
    A[MacAttribute Studio - Client-side web application] --> B[GitHub - Scripts, metadata and packs]
    A --> C[Microsoft Graph - Deploy, assign and report]
    C --> D[Microsoft Intune]
    D --> E[Intune-managed Macs]
    A -.-> F[Optional native helper - Local script testing]
```

### Security principles

- Delegated Graph authentication and least-privilege permissions.
- Explicit confirmation before deployment or assignment changes.
- Script review before deployment; versioned and reviewed community contributions.
- No centralized storage of customer inventory data in the initial design.
- Treat community scripts as untrusted until reviewed; Intune scripts may run with root privileges.
- Validate tenant isolation, authentication and Graph consent requirements.
- Local testing must clearly distinguish administrator, system and user execution contexts.

### Potential MacBeacon integration

Investigate whether MacBeacon exposes reusable data, schemas, exports or APIs. Prefer interoperability over building another endpoint agent. No integration is confirmed.

## 9. Development roadmap

| Phase | Scope |
|---|---|
| 1. Community Library | 30–50 attributes, categories, search, script previews, downloads, contributions |
| 2. Attribute Builder | Configurable templates, script generation, metadata and validation |
| 3. Intune Integration | Authentication, deployment, assignments, attribute packs, version comparison |
| 4. Fleet Explorer | Custom inventory views, filters, reporting, CSV export and device comparisons |
| 5. Ecosystem Integration | Native testing helper, Jamf extension attribute import, potential MacBeacon integration |

### Technical uncertainties

- Graph beta endpoints may change; validate create, update, assignment, retrieval and output behavior against a test tenant.
- Confirm permissions, pagination, throttling, result freshness and reporting performance.
- MacBeacon repository capabilities and integration architecture were not verified.
- Existing community tools overlap with parts of the proposal; a full competitive review has not been completed.
- All example scripts and simulated data require validation before production use.

## 10. Naming and positioning

| Name | Positioning |
|---|---|
| MacAttribute | Simple, recognizable |
| MacAttribute Studio | Complete attribute management solution |
| MacAttributes | Community library |
| MacInventory | Reporting and inventory |
| MacLens | Visibility into managed Macs |
| MacInsight | Inventory and analytics |
| MacQuery | Device information collection |
| MacCollector | Custom data collection |

Preferred working name: **MacAttribute Studio**. Potential domain: `macattribute.com` (availability not checked).

Positioning alongside existing community tools:

- **macPPPC:** Configure your Macs.
- **MSIinfo:** Understand your Windows installers.
- **MacAttribute Studio:** Understand your managed Macs.

Keep the project focused on custom attributes, deployment and inventory rather than becoming another generic macOS management platform.

---

## Reference links for further validation

- [Microsoft Intune macOS custom attributes](https://learn.microsoft.com/en-us/intune/intune-service/apps/macos-custom-attributes)
- [Microsoft Graph custom attribute shell script resource](https://learn.microsoft.com/en-us/graph/api/resources/intune-devices-devicecustomattributeshellscript?view=graph-rest-beta)
- Community repositories listed in Section 2.

This document consolidates the preceding brainstorming discussion. Interactive mockups have been represented as Markdown tables, script samples and a Mermaid architecture diagram. No live integration or scripts have been tested as part of creating this document.
