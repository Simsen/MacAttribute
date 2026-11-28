#!/bin/zsh
MDATP=/usr/local/bin/mdatp
if [[ -x "$MDATP" ]]; then
  "$MDATP" health --field app_version 2>/dev/null | /usr/bin/tr -d '"'
else
  echo "Not installed"
fi
