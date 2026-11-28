#!/bin/zsh
# Run in user context
out=$(/usr/bin/app-sso platform -s 2>/dev/null)
if [[ -z "$out" ]]; then echo "Unavailable"
elif echo "$out" | /usr/bin/grep -q "registrationCompleted : true"; then echo "Registered"
elif echo "$out" | /usr/bin/grep -q "Device Configuration:" && ! echo "$out" | /usr/bin/grep -A1 "Device Configuration:" | /usr/bin/grep -q "(null)"; then echo "Pending"
else echo "Not registered"; fi
