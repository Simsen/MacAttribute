#!/bin/zsh
# -1 when no battery is present (desktops still expose AppleSmartBattery with CycleCount 0)
info=$(/usr/sbin/ioreg -r -c AppleSmartBattery 2>/dev/null)
echo "$info" | /usr/bin/grep -q '"BatteryInstalled" = Yes' || { echo -1; exit 0; }
c=$(echo "$info" | /usr/bin/awk '/^ *"CycleCount" = / {print $NF; exit}')
echo ${c:--1}
