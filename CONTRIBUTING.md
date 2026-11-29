# Contributing an attribute

1. Create `attributes/<category>/<id>/`. The category folder is the lower-case, hyphenated name of the category, for example `operating-system` or `intune-mdm`.
2. Add `script.zsh`. It must:
   - start with `#!/bin/zsh` (or `#!/bin/bash` / `#!/bin/sh`)
   - print **exactly one line**
   - use absolute paths to binaries (`/usr/bin/awk`, not `awk`)
   - handle "not installed" and "not applicable" itself, and never fail silently
   - match its `dataType`: `integer` prints digits only, `date` prints ISO 8601 (`2027-03-14T09:12:00Z`)
   - only read state and never change the system
   - **always exit 0**. A non-zero exit means "the script failed to run" to Intune, not "found a problem". Report problems as values instead
   - keep the output short. Intune caps results (around 20 KB), and a short value is easier to filter on
3. Add `metadata.json`, following [`schema/attribute.schema.json`](schema/attribute.schema.json). `id` must equal the folder name.
4. Run:
   ```sh
   node scripts/build-library.mjs     # validates + regenerates library.js / library.json
   ./scripts/test-local.sh <id>       # runs your script and checks the output type
   sudo ./scripts/test-local.sh <id>  # same as root, like Intune's system context
   ```
5. Commit the generated `library.js` and `library.json` together with your attribute. CI fails if they are out of date.

### Reading the signed-in user's settings

Intune runs attributes as root unless they are set to the user context. To read a per-user setting from a root script, find the console user and read their files by path (see `attributes/privacy/privacy-airdrop`):

```zsh
u=$(/usr/bin/stat -f %Su /dev/console 2>/dev/null)
[[ -z "$u" || "$u" == root || "$u" == loginwindow ]] && { echo "No user signed in"; exit 0; }
home=$(/usr/bin/dscl . -read "/Users/$u" NFSHomeDirectory | /usr/bin/awk '{print $2}')
```

Handle the login window and FileVault pre-boot: there is no console user then. Never run user tools such as `brew` as root.

Profile restrictions (`com.apple.applicationaccess`) live in `/Library/Managed Preferences/` (device) and `/Library/Managed Preferences/<user>/` (user). Report them as `Blocked by profile` so admins can tell policy from user choice.

### Tell admins what to do with the result

Add an `actions` list to `metadata.json`: for each value that needs attention, what the admin should do in Intune. It shows as **What to do with the result** on the attribute page and under Device results.

```json
"actions": [
  { "when": "Off", "then": "Assign a FileVault policy (Endpoint security → Disk encryption) to these Macs." }
]
```

Remember that assignment filters and Entra dynamic groups can't read custom attribute values. Don't suggest targeting that Intune can't do.

### Credit and licensing

If an attribute was inspired by a blog post or someone else's script, list it under `references` in `metadata.json`. Write the script yourself: don't copy code from sources whose license (for example GPL) is not compatible with this repository's MIT license. By contributing you agree your contribution is released under MIT.

New attributes should start with `"status": "preview"` until someone has tested them under Intune.

## Bundles

An attribute bundle is `packs/<id>.json` with a list of attribute ids. It follows [`schema/pack.schema.json`](schema/pack.schema.json).
