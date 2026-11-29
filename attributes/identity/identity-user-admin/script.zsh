#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/UserAccessLevel
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
u=$(/usr/bin/stat -f %Su /dev/console 2>/dev/null)
[[ -z "$u" || "$u" == root || "$u" == loginwindow ]] && { echo "No user signed in"; exit 0; }
/usr/sbin/dseditgroup -o checkmember -m "$u" -t user admin >/dev/null 2>&1 && echo "Admin" || echo "Standard"
