#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/Battery Condition
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
info=$(/usr/sbin/system_profiler SPPowerDataType 2>/dev/null)
[[ "$info" == *"Battery Information"* ]] || { echo "No battery"; exit 0; }
c=$(print -r -- "$info" | /usr/bin/awk -F': ' '/Condition:/ {print $2; exit}')
echo "${c:-Unknown}"
