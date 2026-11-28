# Contributing an attribute

1. Create `attributes/<category>/<id>/`. The category folder is the lower-case, hyphenated name of the category, for example `operating-system` or `intune-mdm`.
2. Add `script.zsh`. It must:
   - start with `#!/bin/zsh` (or `#!/bin/bash` / `#!/bin/sh`)
   - print **exactly one line**
   - use absolute paths to binaries (`/usr/bin/awk`, not `awk`)
   - handle "not installed" and "not applicable" itself, and never fail silently
   - match its `dataType`: `integer` prints digits only, `date` prints ISO 8601 (`2027-03-14T09:12:00Z`)
   - only read state and never change the system
3. Add `metadata.json`, following [`schema/attribute.schema.json`](schema/attribute.schema.json). `id` must equal the folder name.
4. Run:
   ```sh
   node scripts/build-library.mjs     # validates + regenerates library.js / library.json
   ./scripts/test-local.sh <id>       # runs your script and checks the output type
   sudo ./scripts/test-local.sh <id>  # same as root, like Intune's system context
   ```
5. Commit the generated `library.js` and `library.json` together with your attribute. CI fails if they are out of date.

New attributes should start with `"status": "preview"` until someone has tested them under Intune.

## Packs

A pack is `packs/<id>.json` with a list of attribute ids. It follows [`schema/pack.schema.json`](schema/pack.schema.json).
