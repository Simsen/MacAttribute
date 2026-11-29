#!/bin/zsh
mdatp=/usr/local/bin/mdatp
[[ -x "$mdatp" ]] || { echo "Not installed"; exit 0; }
a=$("$mdatp" threat policy list 2>/dev/null | /usr/bin/awk '
  /potentially_unwanted_application/ { pua = 1; next }
  pua && /Action:/ { print $NF; exit }')
case "$a" in
  block) echo "Block" ;;
  audit) echo "Audit" ;;
  off)   echo "Off" ;;
  "")    echo "Unknown" ;;
  *)     echo "$a" ;;
esac
