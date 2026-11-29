#!/bin/zsh
# Profile-enforced values only: device scope, then the signed-in user's scope.
u=$(/usr/bin/stat -f %Su /dev/console 2>/dev/null)
get() { local f v
  for f in "/Library/Managed Preferences/com.apple.screensaver.plist" "/Library/Managed Preferences/$u/com.apple.screensaver.plist"; do
    [[ -f "$f" ]] || continue
    v=$(/usr/bin/defaults read "$f" "$1" 2>/dev/null) && { echo "$v"; return; }
  done; }
idle=$(get idleTime); ask=$(get askForPassword); delay=$(get askForPasswordDelay)
[[ -z "$idle$ask$delay" ]] && { echo "Not enforced by profile"; exit 0; }
parts=()
[[ -n "$idle" ]] && { (( idle == 0 )) && parts+="Idle never" || parts+="Idle $(( idle / 60 )) min"; }
if [[ "$ask" == 0 ]]; then parts+="no password"
elif [[ -n "$delay" ]]; then (( delay == 0 )) && parts+="password immediately" || parts+="password after ${delay} s"
elif [[ "$ask" == 1 ]]; then parts+="password on"; fi
echo "${(j:, :)parts}"
