#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/checkDefenderRunning
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
[[ -d "/Applications/Microsoft Defender.app" ]] || { echo "Not installed"; exit 0; }
typeset -a missing=()
for p in wdavdaemon wdavdaemon_enterprise wdavdaemon_unprivileged; do
  /usr/bin/pgrep -x "$p" >/dev/null || missing+=("$p")
done
(( ${#missing} )) && echo "Not running: ${(j:, :)missing}" || echo "Running"
