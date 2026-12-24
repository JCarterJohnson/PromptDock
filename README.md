# Cuebit

[Open Cuebit](https://cuebit.iamjohncarter.workers.dev/) and choose **Continue with Google** using the invited Google account. Public registration is closed. Access is by invitation. Each Google account has a private library. The web editor, Chrome extension and Apple silicon Mac app sync with the account that paired them. There is no local server to run. All clients need an internet connection.

## Invite someone

As the owner, go to **Settings → Invitations**. Enter the exact email the person uses with Google and select **Send invite**. Cuebit saves access and sends a Google sign-in link via Resend. If delivery is unconfirmed, the invitation remains valid. Choose **Resend** or **Copy invite**. A successful send means the provider accepted the email.

The recipient chooses **Continue with Google**. Only a verified matching email can claim a pending invitation. Case differences are ignored, but aliases are distinct. First sign-in consumes the invitation and binds the new private library to that Google account. Forwarding the site URL does not grant access. No additional Google Cloud test-user entry is needed for this basic sign-in flow.

- **Cancel invite** removes an unused invitation.
- **Suspend** blocks sign-in, invalidates existing sessions and device keys, and pauses that member’s public links. Their library stays intact.
- **Restore** reopens access for the same Google account and makes its previously published links available again. The member must sign in and pair devices again.

Only the owner's signed-in web session can manage the list. The list shows email and membership status without exposing private libraries.

## Everyday use

- **Website** — Create or edit prompts, choose an optional library, add tags or notes, and manage history. The Libraries page supports pinning, renaming, reordering and removing groups. Use Settings to import or export JSON. Backup files include private notes and history. Imports create private copies.
- **Templates** — Type `{{topic}}` or select text and choose Variable. Fill the fields when using a prompt. Optimize copies a request to use with your own AI assistant.
- **Mac** — Launch Cuebit from Applications and use the quotation mark menu icon or **Control + Option + P**. Choose a prompt, fill any variables and copy it. Press **Command + V** in the destination. Optional Accessibility permission enables a Paste button targeting the previous app. It uses the clipboard and never presses Return.
- **Desktop suggestions** are off by default on each Mac. Open Cuebit with Control + Option + P, select Desktop suggestions, choose Turn On and allow Cuebit under System Settings → Privacy & Security → Accessibility. Select Turn Off in the same panel to stop matching. Only the frontmost ChatGPT, Claude, Gemini or Perplexity desktop client is eligible. Cuebit checks the focused editor, including unlabeled multiline inputs, so some non-chat editors can also match. Apps that hide their draft from macOS Accessibility cannot trigger suggestions. Drafts stay in memory on the Mac. Cuebit uses the bundled extension matcher and refreshes the paired library every two minutes while a supported client is active. A purple cube pulses on matches (steady with Reduce Motion). Open the panel to see up to three suggested prompts. Only using a prompt affects stats.
- **Chrome and Comet** — Focus a text box and open Cuebit from Extensions or **Option + Shift + P**. The toolbar and shortcut open the native side panel in Chrome 116+ and compatible Comet versions. Use searches and inserts prompts. Add saves private prompts. Settings manages pairing. Choose Insert into page or Copy. After switching tabs, invoke Cuebit on the destination tab to grant insertion access. Restricted pages and some editors require Copy. Chrome works when the Mac app is closed.
- **Sync** — The website refreshes when focused. The panel fetches on open and refreshes the Use list on focus or manual refresh. The Mac fetches on open and offers Refresh in its menu. Both clients can read prompts and record usage. Browser pairings can also append private prompts. Editing existing prompts and publishing require a Google web session.

## Local prompt suggestions

Cuebit 1.3 adds a cube above supported web chat composers. The Settings tab in the side panel has a switch for automatic suggestions. The approved host list is in extension/manifest.json. Reload existing chat tabs after installing. The cube runs in browser pages only.

Cuebit uses your existing pairing to fetch the saved library on chat activation and after library updates. It keeps a word index in extension session storage. After a pause in typing, the content script passes normalized terms from the composer to the local extension worker. Drafts are never included in a network request by Cuebit. The chat site itself still controls its own editor.

Matching requires at least two distinct terms. Title coverage, adjacent words, common synonyms and term rarity influence the top three results. This is a heuristic, particularly for non-English drafts. Click the cube to open the Use tab. Nothing is inserted or submitted automatically. Changes to a site's composer markup can require a selector update in extension/cube.js.

For unpacked updates, replace files in place, use Settings → Reload extension in both browsers and reload existing chat pages. Keep the same installed folder to preserve the pairing.

## Publishing

The homepage at / has a self-contained sample library. Open /library for the private workspace, /downloads for installation instructions and /community to explore public prompts.

New prompts default to **Private**. In the editor, choose **Link only** for an unlisted URL or **Community** and a category for public discovery. Save, then choose **Copy public link** in Published. Anyone with the URL can read the title and messages and fill variables. Check these fields for private material. Notes, history, tags and usage stay private. Switching to Link only removes the listing and keeps the URL. Private revokes the URL. Copies already made cannot be revoked.

Each signed-in member can rate another member’s listed prompt from one to five stars. Changing the score updates one vote. Trending ranks by distinct ratings first made in the past seven days, then their average. Top all time ranks by average, then vote count. Newest ranks by listing date. All three support category filters and search.

Existing deployments should apply cloud/migrate-community.sql to D1 before deploying. Existing links remain unlisted.

## Pairing and installation

Signed-in members can download the ZIPs directly under Settings → Downloads & devices. To replace a device, sign in to the website and go to Settings → Downloads & devices. Disconnect the previous pairing, select Pair, and copy the key. Mac, Chrome and Comet each have an independent key per account. Replacing one leaves the others connected. Existing deployments must apply cloud/migrate-browsers.sql once before updating the Worker. Existing pairings retain their original names. Switching Google accounts in the browser does not change the device pairing. Use separate browser and macOS profiles on shared devices. Keys expire after a year. Signing out of the website ends that session only.

- **Mac** — Unzip the locally signed app into Applications. It targets Apple silicon and macOS 14 or later. It is not Apple-notarized. In the menu bar panel use the ellipsis → Paste pairing key. The device key is stored in the current user's Application Support/PromptDock directory.
- **Chrome and Comet** — Keep the unpacked extension directory in a permanent location. At chrome://extensions or comet://extensions enable Developer mode and Load unpacked, then select the directory containing manifest.json. Paste the matching browser key into the extension and choose Connect. It uses chrome.storage.local. Use Disconnect to clear the local key and revoke it in website Settings.

## Build and deploy

The source includes the React/Vite web app, a Cloudflare Worker, D1 schema, SwiftUI/AppKit app and a Manifest V3 extension. The dashboard URL is set in mac/main.swift and extension/popup.js. Neither distribution includes personal keys or the database.

1. Use Node 22.14+ with npm. Run `npm ci` and `npm run build`. Output goes to dist and build/worker.mjs.
2. For a **fresh** installation only, create a Cloudflare D1 database and run cloud/schema.sql once. The deployed database is already initialized. Never initialize it again for a code update.
3. In Google Auth Platform, use a Web client in Testing mode. Register the exact HTTPS origin and the same origin with /login as the redirect URI. Add only the owner as a tester. An empty database permits the configured owner to sign in first with a verified Google email. Returning users are identified by the Google subject, even if their email changes.
4. For a redeploy, supply CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, PROMPTDOCK_DB (database UUID), GOOGLE_CLIENT_ID and OWNER_EMAIL in the shell environment. The API token needs Workers Scripts edit access. Keep it out of source control. Run `npm run deploy` to update the promptdock Worker and its static assets. The script leaves the database intact. Pushing to GitHub alone does not deploy changes.
5. On a Mac with Xcode, use `./script/build_and_run.sh --verify` to build and launch the menu app. Set PROMPTDOCK_BUILD to the desired parent folder. For the extension, reload its installed directory after changes.

Set CUEBIT_RESEND_API_KEY as an encrypted Worker secret using a sending-only key for cuebit.topoviz.org. The deploy script preserves secret bindings. Refresh the ZIPs in downloads from the app bundle and extension source before deploying client changes. Never include local pairing data.

The current deployment uses workers.dev and D1. No domain purchase or paid upgrade is required for this setup. Cloudflare usage and storage limits apply. There is no app-level prompt count limit.

## Account boundaries and registration

The deployed Worker and deployment script set REGISTRATION_OPEN to false. After initial owner setup, only existing active accounts and invited addresses can sign in. Google OAuth remains in Testing. New accounts start empty. Opening registration and changing GitHub visibility are separate decisions.

A session or device token determines the account. Browser writes also check the active account ID so stale tabs cannot save into another account. Prompt IDs, metadata, history, usage, revisions and device pairings belong to that account. The server issues share IDs and exposes only the title and message roles and contents for link-only prompts. Community also exposes the category, listing time and aggregate ratings.

The live database has already been migrated, including cloud/migrate-invitations.sql for the owner role and invite list. Fresh installs use only cloud/schema.sql. The one-time cloud/migrate-owner.sql script applied after schema.sql preserves the previous owner's data and access records. The previous_* tables are inactive snapshots from cutover. Do not rerun the migration or use the snapshots as live authorization data.

## Website addresses

The public Cuebit Worker forwards requests directly to the original promptdock Worker through its LIBRARY service binding. Both hostnames serve the same release and D1 database. Deploy the main app with the existing script. The cuebit entry point in cloud/entry.mjs only needs deployment when its routing changes. Keep workers.dev enabled for both Workers and leave preview URLs off.

Authorize both https://cuebit.iamjohncarter.workers.dev and https://promptdock.iamjohncarter.workers.dev on the same Google web client as JavaScript origins. Add each origin followed by /login as an authorized redirect URI. Browser sessions are independent on each host. Existing device keys and published links work on either host.
