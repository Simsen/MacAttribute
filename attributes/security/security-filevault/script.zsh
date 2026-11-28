#!/bin/zsh
# FileVault status -> On | Off | Encrypting | Decrypting
fv=$(/usr/bin/fdesetup status 2>/dev/null)
case "$fv" in
  *"Encryption in progress"*) echo "Encrypting" ;;
  *"Decryption in progress"*) echo "Decrypting" ;;
  *"FileVault is On"*)        echo "On" ;;
  *"FileVault is Off"*)       echo "Off" ;;
  *)                          echo "Unknown" ;;
esac
