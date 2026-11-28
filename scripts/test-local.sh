#!/bin/zsh
# Runs every attribute script on this Mac and checks the output against its dataType.
# Read-only scripts, but system-context ones may need sudo for full results:
#   ./scripts/test-local.sh            run as current user
#   sudo ./scripts/test-local.sh       run as root (like Intune's system context)
#   ./scripts/test-local.sh security   only ids/paths matching "security"
cd "${0:A:h}/.." || exit 1
filter="${1:-}"
pass=0; fail=0
for dir in attributes/*/*(/); do
  [[ -n "$filter" && "$dir" != *"$filter"* ]] && continue
  meta="$dir/metadata.json"
  type=$(/usr/bin/plutil -extract dataType raw -o - "$meta" 2>/dev/null)
  ctx=$(/usr/bin/plutil -extract executionContext raw -o - "$meta" 2>/dev/null)
  out=$(/bin/zsh "$dir/script.zsh" 2>&1); rc=$?
  lines=$(print -r -- "$out" | /usr/bin/wc -l | /usr/bin/tr -d ' ')
  ok=1; why=""
  (( rc != 0 )) && { ok=0; why="exit $rc"; }
  (( lines > 1 )) && { ok=0; why="multi-line output"; }
  [[ -z "$out" ]] && { ok=0; why="empty output"; }
  case "$type" in
    integer) [[ "$out" =~ '^-?[0-9]+$' ]] || { ok=0; why="not an integer"; } ;;
    date)    [[ "$out" =~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$' ]] || { ok=0; why="not ISO 8601"; } ;;
  esac
  if (( ok )); then (( pass++ )); mark="✓"; else (( fail++ )); mark="✗"; fi
  printf "%s %-44s %-8s %-7s %s%s\n" "$mark" "${dir#attributes/}" "$type" "$ctx" "${out[1,60]}" "${why:+  ← $why}"
done
print "\n$pass passed, $fail failed$( (( EUID != 0 )) && print ' (not root, so system-context results may differ under Intune)')"
(( fail == 0 ))
