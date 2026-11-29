#!/bin/zsh
# Intune runs this as root: read the signed-in (console) user's settings.
u=$(/usr/bin/stat -f %Su /dev/console 2>/dev/null)
[[ -z "$u" || "$u" == root || "$u" == loginwindow ]] && { echo "No user signed in"; exit 0; }
home=$(/usr/bin/dscl . -read "/Users/$u" NFSHomeDirectory 2>/dev/null | /usr/bin/awk '{print $2}')
[[ -d "$home" ]] || { echo "No user signed in"; exit 0; }
# Managed restriction (com.apple.applicationaccess), device or user scope. Prints 0 when blocked.
managed() { local f v
  for f in "/Library/Managed Preferences/com.apple.applicationaccess.plist" "/Library/Managed Preferences/$u/com.apple.applicationaccess.plist"; do
    [[ -f "$f" ]] || continue
    v=$(/usr/bin/defaults read "$f" "$1" 2>/dev/null) && { echo "$v"; return; }
  done; }
[[ "$(managed allowCloudDesktopAndDocuments)" == 0 ]] && { echo "Blocked by profile"; exit 0; }
# When synced, the folders are owned by the iCloud Drive file provider.
icloud() { /usr/bin/xattr -p com.apple.file-provider-domain-id "$home/$1" 2>/dev/null | /usr/bin/grep -q '^com.apple.CloudDocs'; }
if icloud Desktop && icloud Documents; then echo "On"
elif icloud Desktop || icloud Documents; then echo "Partial"
else echo "Off"; fi
