#!/bin/zsh
APP="/Applications/Company Portal.app"
[[ -d "$APP" ]] && /usr/libexec/PlistBuddy -c "Print :CFBundleShortVersionString" "$APP/Contents/Info.plist" || echo "Not installed"
