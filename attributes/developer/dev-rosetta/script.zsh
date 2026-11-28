#!/bin/zsh
[[ "$(/usr/bin/uname -m)" != "arm64" ]] && { echo "Not applicable"; exit 0; }
/usr/bin/pgrep -q oahd && echo "Installed" || echo "Not installed"
