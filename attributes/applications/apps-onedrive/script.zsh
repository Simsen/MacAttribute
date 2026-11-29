#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/Fetch OneDrive Version
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
app="/Applications/OneDrive.app"
[[ -d "$app" ]] || { echo "Not installed"; exit 0; }
v=$(/usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$app/Contents/Info.plist" 2>/dev/null)
echo "${v:-Unknown}"
