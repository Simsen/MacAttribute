#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/Check Gatekeeper Status
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
s=$(/usr/sbin/spctl --status 2>/dev/null)
case "$s" in
  *"assessments enabled"*)  echo "On" ;;
  *"assessments disabled"*) echo "Off" ;;
  *)                        echo "Unknown" ;;
esac
