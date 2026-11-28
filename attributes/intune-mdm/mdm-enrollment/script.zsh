#!/bin/zsh
s=$(/usr/bin/profiles status -type enrollment 2>/dev/null)
if echo "$s" | /usr/bin/grep -q "Enrolled via DEP: Yes"; then echo "ADE"
elif echo "$s" | /usr/bin/grep -q "MDM enrollment: Yes"; then echo "User-approved"
else echo "Not enrolled"; fi
