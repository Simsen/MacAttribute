#!/bin/zsh
u=$(/usr/bin/defaults read /Library/Preferences/com.apple.loginwindow autoLoginUser 2>/dev/null)
[[ -n "$u" ]] && echo "On ($u)" || echo "Off"
