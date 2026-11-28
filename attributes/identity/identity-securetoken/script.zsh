#!/bin/zsh
users=()
for u in $(/usr/bin/dscl . -list /Users UniqueID | /usr/bin/awk '$2>=500{print $1}'); do
  /usr/sbin/sysadminctl -secureTokenStatus "$u" 2>&1 | /usr/bin/grep -q "ENABLED" && users+=("$u")
done
echo ${(j:, :)users:-None}
