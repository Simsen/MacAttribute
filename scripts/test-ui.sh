#!/bin/zsh
# Click-through test of the web app in headless Chrome, in two modes:
#   demo  — the built-in demo tenant
#   graph — the real Graph provider (assets/tenant-graph.js) against tests/graph-stub.js,
#           a fake MSAL + Intune Graph backend that records every request
cd "${0:A:h}/.." || exit 1
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
tmp=$(mktemp -d)
cp -R index.html config.js library.js assets vendor tests "$tmp/"
port=$(/usr/bin/python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1])')
/usr/bin/python3 -m http.server "$port" --bind 127.0.0.1 --directory "$tmp" >/dev/null 2>&1 &
srv=$!
trap 'kill $srv 2>/dev/null; rm -rf "$tmp"' EXIT
H='<script src="tests/ui-harness.js"></script>'
sed "s#<script src=\"config.js\([^\"]*\)\"></script>#$H<script src=\"config.js\1\"></script>#" index.html > "$tmp/index-demo.html"
sed -e "s#<script src=\"config.js\([^\"]*\)\"></script>#$H<script src=\"config.js\1\"></script>#" \
    -e 's#<script src="vendor/msal-browser.min.js"></script>#<script src="vendor/msal-browser.min.js"></script><script src="tests/graph-stub.js"></script>#' index.html > "$tmp/index-graph.html"
sleep 0.5
total_fail=0
for page in "index-demo.html?demo" "index-graph.html"; do
  out=$("$CHROME" --headless=new --disable-gpu --window-size=1280,900 --virtual-time-budget=20000 --dump-dom "http://127.0.0.1:$port/$page" 2>/dev/null \
    | /usr/bin/python3 -c 'import sys,re,html;m=re.search(r"<pre id=\"__out\">(.*?)</pre>",sys.stdin.read(),re.S);print(html.unescape(m.group(1)) if m else "FAIL no output (page did not finish)")')
  print -r -- "$out"
  fail=$(print -r -- "$out" | grep -c '^FAIL'); errs=$(print -r -- "$out" | sed -n '/^ERRORS:/,$p' | tail -n +2 | grep -c .)
  (( total_fail += fail + errs ))
done
pass_all=$(print -r -- "$out" | grep -c '^PASS')
print "\n$total_fail problem(s)"
(( total_fail == 0 ))
