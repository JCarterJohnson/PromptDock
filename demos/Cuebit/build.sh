#!/bin/bash
set -eu
cd "$(dirname "$0")"
app="${1:-build/Cuebit.app}"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp Info.plist "$app/Contents/"
cp Cuebit.icns "$app/Contents/Resources/"
swiftc -target arm64-apple-macos14.0 -parse-as-library App/*.swift Models/*.swift Views/*.swift -o "$app/Contents/MacOS/Cuebit"
codesign --force --sign - "$app"
