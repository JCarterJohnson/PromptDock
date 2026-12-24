#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app="${PROMPTDOCK_BUILD:-$HOME/Library/Developer/PromptDock}/PromptDock.app"
mkdir -p "$app/Contents/MacOS"
cp mac/Info.plist "$app/Contents/"
swiftc -target arm64-apple-macos14.0 -O mac/main.swift -o "$app/Contents/MacOS/PromptDock"
codesign -fs - "$app"
if [ "${1:-}" = --build ]; then exit; fi
pkill -x -u "$(id -u)" PromptDock || true
sleep .4
open "$app"
if [ "${1:-}" = --verify ];then sleep 1;pgrep -x PromptDock;fi
