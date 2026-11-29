#!/bin/zsh
(( EUID == 0 )) || { echo "Needs root"; exit 0; }
t=$(/usr/bin/sudo -V 2>/dev/null | /usr/bin/awk -F': ' '/timestamp timeout/ {print $2; exit}')
[[ -z "$t" ]] && { echo "Unknown"; exit 0; }
m=${t%% *}
[[ "$m" == -* ]] && { echo "Never expires"; exit 0; }
printf "%g min\n" "$m"
