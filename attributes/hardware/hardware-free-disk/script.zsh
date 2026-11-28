#!/bin/zsh
/bin/df -k /System/Volumes/Data | /usr/bin/awk 'NR==2{printf "%d\n", $4/1048576}'
