#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app="${PROMPTDOCK_BUILD:-$HOME/Library/Developer/Cuebit}/Cuebit.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp -X extension/matcher.js extension/relevance.js mac/Cuebit.icns "$app/Contents/Resources/"
cp -X mac/Info.plist "$app/Contents/"
swiftc -target arm64-apple-macos14.0 -O mac/main.swift mac/DesktopSuggestions.swift -o "$app/Contents/MacOS/Cuebit"
codesign -fs - "$app"
if [ "${1:-}" = --build ]; then exit; fi
pkill -u "$(id -u)" -f "^$app/Contents/MacOS/Cuebit$" || true
sleep .4
open "$app"
if [ "${1:-}" = --verify ];then sleep 1;pgrep -x Cuebit;fi
