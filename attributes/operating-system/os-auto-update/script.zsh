#!/bin/zsh
# Profile (managed) value first, then the local preference, then the macOS default.
val() { local d=$1 k=$2 def=$3 f v
  for f in "/Library/Managed Preferences/$d.plist" "/Library/Preferences/$d.plist"; do
    [[ -f "$f" ]] || continue
    v=$(/usr/bin/defaults read "$f" "$k" 2>/dev/null) && { echo "$v"; return; }
  done; echo "$def"; }
off=()
[[ $(val com.apple.SoftwareUpdate AutomaticCheckEnabled 1) == 1 ]] || off+="Check"
[[ $(val com.apple.SoftwareUpdate AutomaticDownload 1) == 1 ]] || off+="Download"
[[ $(val com.apple.SoftwareUpdate AutomaticallyInstallMacOSUpdates 0) == 1 ]] || off+="Install macOS updates"
[[ $(val com.apple.SoftwareUpdate CriticalUpdateInstall 1) == 1 ]] || off+="Security responses"
[[ $(val com.apple.commerce AutoUpdate 0) == 1 ]] || off+="App Store apps"
(( ${#off} )) && echo "Off: ${(j:, :)off}" || echo "All on"
