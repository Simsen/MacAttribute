#!/bin/zsh
aa=$(/usr/bin/dscl . -read /Users/root AuthenticationAuthority 2>/dev/null)
[[ "$aa" == *ShadowHash* ]] && echo "Enabled" || echo "Disabled"
