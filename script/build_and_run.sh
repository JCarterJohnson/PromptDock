#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
app="${PROMPTDOCK_BUILD:-$HOME/Library/Developer/PromptDock}/PromptDock.app"
if [ ! -d node_modules ]; then npm ci; fi
npm run build
mkdir -p "$app/Contents/MacOS"
cp mac/Info.plist "$app/Contents/"
go build -p 2 -trimpath -ldflags="-s -w" -o "$app/Contents/MacOS/PromptDockServer" .
swiftc -target arm64-apple-macos14.0 -O mac/main.swift -o "$app/Contents/MacOS/PromptDock"
codesign -fs - "$app/Contents/MacOS/PromptDockServer"
codesign -fs - "$app"
if [ "${1:-}" = --build ]; then exit; fi
pkill -x -u "$(id -u)" PromptDock || true
pkill -x -u "$(id -u)" PromptDockServer || true
sleep .4
open "$app"
if [ "${1:-}" = --verify ];then sleep 1;pgrep -x PromptDock;fi
