#!/bin/zsh
members=$(/usr/bin/dscl . -read /Groups/admin GroupMembership 2>/dev/null | /usr/bin/cut -d ' ' -f 2-)
list=(${(s: :)members})
list=(${list:#root})
echo ${#list}
