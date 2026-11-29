#!/bin/zsh
out=$(/usr/libexec/ApplicationFirewall/socketfilterfw --getstealthmode 2>/dev/null)
case "${(L)out}" in
  *"is on"*|*enabled*) echo "On" ;;
  *"is off"*|*disabled*) echo "Off" ;;
  *) echo "Unknown" ;;
esac
