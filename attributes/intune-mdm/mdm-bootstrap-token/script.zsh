#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/Check bootstrap token escrow status
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
(( EUID == 0 )) || { echo "Requires root"; exit 0; }
s=$(/usr/bin/profiles status -type bootstraptoken 2>/dev/null)
if [[ "$s" == *"escrowed to server: YES"* ]]; then echo "Escrowed"
elif [[ "$s" == *"supported on server: YES"* ]]; then echo "Not escrowed"
elif [[ -n "$s" ]]; then echo "Not supported by server"
else echo "Unknown"; fi
