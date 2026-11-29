#!/bin/zsh
# Adapted from microsoft/shell-intune-samples: macOS/Custom Attributes/Physical RAM
# Copyright (c) Microsoft Corporation. Licensed under the MIT License.
b=$(/usr/sbin/sysctl -n hw.memsize 2>/dev/null)
[[ "$b" == <-> ]] && echo $(( b / 1024 / 1024 / 1024 )) || echo -1
