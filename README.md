# PromptDock

[Open PromptDock](https://promptdock.iamjohncarter.workers.dev/) and choose **Continue with Google** using the owner account. This is a single-owner private preview. The web editor, Chrome extension and Apple silicon Mac app use the same hosted library. There is no local server to run. All clients need an internet connection.

## Everyday use

- **Website** — Create or edit prompts, choose an optional library, add tags or notes, and manage history. The Libraries page supports pinning, renaming, reordering and removing groups. Use Settings to import or export JSON. Backup files include private notes and history. Imports create private copies.
- **Templates** — Type `{{topic}}` or select text and choose Variable. Fill the fields when using a prompt. Optimize copies a request to use with your own AI assistant.
- **Mac** — Launch PromptDock from Applications and use the stacked layers menu icon or **Control + Option + P**. Choose a prompt, fill any variables and copy it. Press **Command + V** in the destination. Optional Accessibility permission enables a Paste button targeting the previous app. It uses the clipboard and never presses Return.
- **Chrome** — Focus a text box and open PromptDock from Extensions or **Option + Shift + P**. Choose Insert into page or Copy. Restricted pages and some editors require Copy. Chrome works when the Mac app is closed.
- **Sync** — The website refreshes when focused. Chrome fetches on open. The Mac fetches on open and offers Refresh in its menu. Both clients can read prompts and record usage. Editing and publishing require a Google web session.

## Publishing

Check **Publish a read-only link** and save. Open Published and choose **Copy public link**. Anyone holding that URL can view the current title and messages and fill variables without signing in. Check those fields for private material first. Notes, history, tags and usage stay private. There is no public directory. Uncheck the box and save to revoke the URL. Copies and exported HTML files already shared cannot be revoked.

## Pairing and installation

The installed clients are already paired. To replace a device, sign in to the website and go to Settings → Connected devices. Disconnect the previous pairing, select Pair, and copy the key. One key per client type is active at a time. Keys expire after a year. Signing out of the website ends that session only.

- **Mac** — Unzip the locally signed app into Applications. It targets Apple silicon and macOS 14 or later. It is not Apple-notarized. In the menu bar panel use the ellipsis → Paste pairing key. The device key is stored in the current user's Application Support/PromptDock directory.
- **Chrome** — Keep the unpacked extension directory in a permanent location. At chrome://extensions enable Developer mode and Load unpacked, then select the directory containing manifest.json. Paste the Chrome key into the extension and choose Connect. It uses chrome.storage.local. Use Disconnect to clear the local key and revoke it in website Settings.

## Build and deploy

The source includes the React/Vite web app, a Cloudflare Worker, D1 schema, SwiftUI/AppKit app and a Manifest V3 extension. The dashboard URL is set in mac/main.swift and extension/popup.js. Neither distribution includes personal keys or the database.

1. Use Node 22.14+ with npm. Run `npm ci` and `npm run build`. Output goes to dist and build/worker.mjs.
2. For a **fresh** installation only, create a Cloudflare D1 database and run cloud/schema.sql once. The deployed database is already initialized. Never initialize it again for a code update.
3. In Google Auth Platform, use a Web client in Testing mode. Register the exact HTTPS origin and the same origin with /login as the redirect URI. Add only the owner as a tester. The Worker verifies Google ID tokens, checks the verified owner email, then pins the Google subject on first sign-in.
4. For a redeploy, supply CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, PROMPTDOCK_DB (database UUID), GOOGLE_CLIENT_ID and OWNER_EMAIL in the shell environment. The API token needs Workers Scripts edit access. Keep it out of source control. Run `npm run deploy` to update the promptdock Worker and its static assets. The script leaves the database intact. Pushing to GitHub alone does not deploy changes.
5. On a Mac with Xcode, use `./script/build_and_run.sh --verify` to build and launch the menu app. Set PROMPTDOCK_BUILD to the desired parent folder. For the extension, reload its installed directory after changes.

The current deployment uses workers.dev and D1. No domain purchase or paid upgrade is required for this setup. Cloudflare usage and storage limits apply. There is no app-level prompt count limit.

## Before opening registration

This deployment has one library. Removing the email restriction would not isolate other users. Before inviting others, scope prompts, metadata, device tokens, sessions and usage to each account, test isolation, review privacy and consent requirements and plan for hosted quotas. Keep GitHub private and Google in Testing until that work is complete.
