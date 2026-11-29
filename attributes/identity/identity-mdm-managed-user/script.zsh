#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/Fetch MDM-Managed User
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
guid=$(/usr/sbin/system_profiler SPConfigurationProfileDataType 2>/dev/null | /usr/bin/awk '/Managed User/ { if (match($0, /[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}/)) { print substr($0, RSTART, RLENGTH); exit } }')
[[ -n "$guid" ]] || { echo "None"; exit 0; }
name=$(/usr/bin/dscl . -search /Users GeneratedUID "$guid" 2>/dev/null | /usr/bin/awk 'NR == 1 {print $1}')
echo "${name:-Unknown ($guid)}"
