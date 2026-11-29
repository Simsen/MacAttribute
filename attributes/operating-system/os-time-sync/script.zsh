#!/bin/zsh
(( EUID == 0 )) || { echo "Needs root"; exit 0; }
st=$(/usr/sbin/systemsetup -getusingnetworktime 2>/dev/null)
srv=$(/usr/sbin/systemsetup -getnetworktimeserver 2>/dev/null | /usr/bin/awk -F': ' '{print $2}')
case "$st" in
  *": On"*) echo "On${srv:+ ($srv)}" ;;
  *": Off"*) echo "Off" ;;
  *) echo "Unknown" ;;
esac
