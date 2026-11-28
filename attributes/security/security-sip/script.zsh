#!/bin/zsh
/usr/bin/csrutil status 2>/dev/null | /usr/bin/grep -q "enabled" && echo "Enabled" || echo "Disabled"
