#!/bin/zsh
# Runs tests/ui-harness.js against index.html in headless Chrome and prints PASS/FAIL lines.
cd "${0:A:h}/.." || exit 1
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
cp library.js tests/ui-harness.js "$tmp/"
sed 's#<script src="library.js"></script>#<script src="library.js"></script><script src="ui-harness.js"></script>#' index.html > "$tmp/index.html"
out=$("$CHROME" --headless=new --disable-gpu --virtual-time-budget=5000 --dump-dom "file://$tmp/index.html" 2>/dev/null \
  | /usr/bin/python3 -c 'import sys,re,html;m=re.search(r"<pre id=\"__out\">(.*?)</pre>",sys.stdin.read(),re.S);print(html.unescape(m.group(1)) if m else "FAIL no output")')
print -r -- "$out"
pass=$(print -r -- "$out" | grep -c '^PASS'); fail=$(print -r -- "$out" | grep -c '^FAIL')
errs=$(print -r -- "$out" | sed -n '/^ERRORS:/,$p' | tail -n +2 | grep -c .)
print "\n$pass passed, $fail failed, $errs JS errors"
(( fail == 0 && errs == 0 ))
