#!/bin/zsh
PATTERN="CN=${HOST:-$(/bin/hostname -s)}"
pem=$(/usr/bin/security find-certificate -a -p -c "$PATTERN" /Library/Keychains/System.keychain 2>/dev/null)
[[ -z "$pem" ]] && { echo "1970-01-01T00:00:00Z"; exit 0; }
end=$(echo "$pem" | /usr/bin/openssl x509 -noout -enddate | /usr/bin/cut -d= -f2)
/bin/date -j -u -f "%b %e %T %Y %Z" "$end" "+%Y-%m-%dT%H:%M:%SZ"
