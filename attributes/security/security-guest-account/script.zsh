#!/bin/zsh
for f in "/Library/Managed Preferences/com.apple.MCX.plist"; do
  [[ "$(/usr/bin/defaults read "$f" DisableGuestAccount 2>/dev/null)" == 1 ]] && { echo "Disabled"; exit 0; }
done
[[ "$(/usr/bin/defaults read /Library/Preferences/com.apple.loginwindow GuestEnabled 2>/dev/null)" == 1 ]] && echo "Enabled" || echo "Disabled"
