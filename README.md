# PromptDock

A local prompt manager for Apple silicon Macs running macOS 14 or newer. The dashboard, Chrome extension and menu bar share one library. No prompt quota, subscription, API key or domain is needed for local use.

## On this Mac

1. Launch PromptDock from Applications. Look for the stacked layers icon in the menu bar. Keep it running while using the browser or extension.
2. Click **Open library** or use **Library ↗** in Chrome. A connected browser can also open [the dashboard](http://127.0.0.1:41737/).
3. Use **New prompt** and save it without a library, or select **New library…** in the editor. The plus beside Libraries and the Libraries management page also create libraries. Use the pin and arrow controls to adjust the sidebar. Removing a library keeps its prompts under All prompts.
4. Select text and choose Variable or type `{{topic}}`. Choose **Use prompt** to fill it. Add messages to include multiple roles. The clock in Edit prompt lets you restore a prior version to the editor. Save to keep that change.
5. In ChatGPT, Claude or another editor, press **Control + Option + P**. Search, select a prompt and copy it, then press **Command + V**. With macOS Accessibility access for PromptDock, an additional Paste button targets the previous app. It never presses Return. Paste replaces the clipboard contents. Accessibility is optional.
6. In Chrome, focus the destination field, then use the extension or **Option + Shift + P**. Choose a prompt and Insert into page. Use Copy for restricted pages and unsupported editors. A shortcut already assigned to another extension can be changed in Chrome's extension shortcuts.

**Optimize** copies an editing request for your own AI assistant. It does not call a paid service. The template gallery is a small original collection. Usage counts record copies and inserts. Reuse rate is the percentage of prompts used at least once in the selected period.

## Data and sharing

The local service listens on 127.0.0.1 port 41737. Data lives under `~/Library/Application Support/PromptDock/` in local.json after the first change. Keep the pairing file private. A paired browser stores the key for the local origin. Use only trusted profiles.

Use Settings → Export library for a JSON backup including notes and history. Import accepts the export, an array of prompts or a single object with a title and content or messages. Imports add private copies. Backups are plain text. There is no automatic cloud sync.

Publish a read-only link in the editor to expose just the current title and messages to anyone with the link who can reach this installation. On a local Mac the link works on that Mac only. Uncheck the box and save to revoke it. Published → Export published HTML creates a separate shareable file. Copies already distributed cannot be revoked.

## Install from the archives

Unzip the Mac app and move it to Applications. It is locally signed for personal use, without Apple notarization. For Chrome, unzip the extension into a permanent directory, open chrome://extensions, enable Developer mode, choose Load unpacked and select the directory containing manifest.json. Choose **Copy pairing key** from the Mac panel’s ellipsis menu and paste into the extension once. The key grants library access.

## Build

With Xcode, Node, npm and Go installed, run `./script/build_and_run.sh --verify`. This builds the React dashboard, embeds it in a Go server, compiles the SwiftUI/AppKit menu app and launches the bundle. The Codex Run action uses the same script. Use `PROMPTDOCK_BUILD="$HOME/Applications" ./script/build_and_run.sh --verify` to rebuild in your Applications folder. The extension is plain Manifest V3 JavaScript.

## Optional hosted web edition

This is a separate deployment with per-Google-account storage. It has not been deployed. The installed Mac and Chrome clients connect to the local service only. Use JSON export and import to move data between installations.

Run `npm ci && npm run build && go build -o promptdock .`. On a separate host with persistent storage, place the binary behind an HTTPS reverse proxy pointing at 127.0.0.1 port 41737. Preserve the public Host header. Use an HTTPS origin supplied by a host or a custom domain.

Configure a Google OAuth web client with the redirect URI `https://YOUR-HOST/callback`. Set PUBLIC_ORIGIN to the HTTPS origin without a trailing slash, GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to the web client credentials, and PROMPTDOCK_DATA to a private persistent directory outside the web root. Start the binary with those environment variables. Keep credentials out of Git. Sessions end on server restart. Use a restricted Google test audience for personal use. No hosting plan or public URL is bundled.

