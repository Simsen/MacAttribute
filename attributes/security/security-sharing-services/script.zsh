#!/bin/zsh
# Reports sharing services that are enabled. Read-only.
on=()
loaded() { /bin/launchctl print "system/$1" >/dev/null 2>&1; }
enabled() { /bin/launchctl print-disabled system 2>/dev/null | /usr/bin/grep -Eq "\"$1\" => (enabled|false)"; }
loaded com.openssh.sshd && on+="Remote Login"
loaded com.apple.screensharing && on+="Screen Sharing"
/usr/bin/pgrep -qx ARDAgent && on+="Remote Management"
enabled com.apple.smbd && on+="File Sharing"
loaded com.apple.AEServer && on+="Remote Apple Events"
/usr/sbin/cupsctl 2>/dev/null | /usr/bin/grep -q '^_share_printers=1' && on+="Printer Sharing"
[[ "$(/usr/libexec/PlistBuddy -c 'Print :NAT:Enabled' /Library/Preferences/SystemConfiguration/com.apple.nat.plist 2>/dev/null)" == (1|true) ]] && on+="Internet Sharing"
(( ${#on} )) && echo "${(j:, :)on}" || echo "None"
