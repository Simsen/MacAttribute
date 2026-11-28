#!/bin/zsh
state=$(/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate 2>/dev/null | /usr/bin/grep -o 'State = [0-9]' | /usr/bin/awk '{print $3}')
case "$state" in
  0) echo "Off" ;; 1) echo "On" ;; 2) echo "Block all" ;; *) echo "Unknown" ;;
esac
