#!/bin/zsh
out=$(/usr/bin/csrutil authenticated-root status 2>/dev/null)
case "${(L)out}" in
  *enabled*) echo "Enabled" ;;
  *disabled*) echo "Disabled" ;;
  *) echo "Unknown" ;;
esac
