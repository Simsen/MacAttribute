#!/bin/zsh
boot=$(/usr/sbin/sysctl -n kern.boottime | /usr/bin/awk -F'[ ,]' '{print $4}')
echo $(( ( $(/bin/date +%s) - boot ) / 86400 ))
