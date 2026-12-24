# Cuebit administration and deployment

[Back to the user guide](../README.md)

## Invite someone

As the owner, go to **Settings → Invitations**. Enter the exact email the person uses with Google and select **Send invite**. Cuebit saves access and sends a Google sign-in link via Resend. If delivery is unconfirmed, the invitation remains valid. Choose **Resend** or **Copy invite**. A successful send means the provider accepted the email.

The recipient chooses **Continue with Google**. Only a verified matching email can claim a pending invitation. Case differences are ignored, but aliases are distinct. First sign-in consumes the invitation and binds the new private library to that Google account. Forwarding the site URL does not grant access. No additional Google Cloud test-user entry is needed for this basic sign-in flow.

- **Cancel invite** removes an unused invitation.
- **Suspend** blocks sign-in, invalidates existing sessions and device keys, and pauses that member’s public links. Their library stays intact.
- **Restore** reopens access for the same Google account and makes its previously published links available again. The member must sign in and pair devices again.

Only the owner's signed-in web session can manage the list. The list shows email and membership status without exposing private libraries.

## Device access

Each account has one key per device type. Keys expire after a year. Disconnecting the device on the website revokes its key. The Mac stores its key in the user’s Application Support/PromptDock directory. The extension uses chrome.storage.local. Signing out of the website ends the web session only.

The deployed database has already received cloud/migrate-browsers.sql and cloud/migrate-community.sql. These migrations preserve existing browser pairings and keep older public links unlisted.

## Build and deploy

The source includes the React/Vite web app, a Cloudflare Worker, D1 schema, SwiftUI/AppKit app and a Manifest V3 extension. The dashboard URL is set in mac/main.swift and extension/popup.js. Neither distribution includes personal keys or the database.

1. Use Node 22.14+ with npm. Run `npm ci` and `npm run build`. Output goes to dist and build/worker.mjs.
2. For a **fresh** installation only, create a Cloudflare D1 database and run cloud/schema.sql once. The deployed database is already initialized. Never initialize it again for a code update.
3. In Google Auth Platform, use a Web client in Testing mode. Register the exact HTTPS origin and the same origin with /login as the redirect URI. Add only the owner as a tester. An empty database permits the configured owner to sign in first with a verified Google email. Returning users are identified by the Google subject, even if their email changes.
4. For a redeploy, supply CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID, PROMPTDOCK_DB (database UUID), GOOGLE_CLIENT_ID and OWNER_EMAIL in the shell environment. The API token needs Workers Scripts edit access. Keep it out of source control. Run `npm run deploy` to update the promptdock Worker and its static assets. The script leaves the database intact. Pushing to GitHub alone does not deploy changes.
5. On a Mac with Xcode, use `./script/build_and_run.sh --verify` to build and launch the menu app. Set PROMPTDOCK_BUILD to the desired parent folder. For the extension, reload its installed directory after changes.

Store both Resend keys as encrypted Worker secrets. Use a sending-only key for getcuebit.com in CUEBIT_INVITE_KEY for invitations from invites@getcuebit.com. Keep CUEBIT_RESEND_API_KEY scoped to cuebit.topoviz.org for privacy requests. The deploy script preserves secret bindings. Refresh the ZIPs in downloads from the app bundle and extension source before deploying client changes. Never include local pairing data.

The current deployment uses Cloudflare Workers and D1. Spaceship holds the getcuebit.com registration. Cloudflare manages its DNS and DNSSEC. Cloudflare usage and storage limits apply. There is no app-level prompt count limit.

## Account boundaries and registration

The deployed Worker and deployment script set REGISTRATION_OPEN to false. After initial owner setup, only existing active accounts and invited addresses can sign in. Google OAuth remains in Testing. New accounts start empty. Opening registration and changing GitHub visibility are separate decisions.

A session or device token determines the account. Browser writes also check the active account ID so stale tabs cannot save into another account. Prompt IDs, metadata, history, usage, revisions and device pairings belong to that account. The server issues share IDs and exposes only the title and message roles and contents for link-only prompts. Community also exposes the category, listing time and aggregate ratings.

The live database has already been migrated, including cloud/migrate-invitations.sql for the owner role and invite list. Fresh installs use only cloud/schema.sql. The one-time cloud/migrate-owner.sql script applied after schema.sql preserves the previous owner's data and access records. The previous_* tables are inactive snapshots from cutover. Do not rerun the migration or use the snapshots as live authorization data.

## Website addresses

The canonical address is https://getcuebit.com. Bind getcuebit.com and www.getcuebit.com to the cuebit Worker. The www address redirects to the apex, preserving paths and query strings. The public Cuebit Worker forwards requests directly to the original promptdock Worker through its LIBRARY service binding. All hostnames serve the same release and D1 database. Deploy the main app with the existing script. The cuebit entry point in cloud/entry.mjs only needs deployment when its routing changes. Keep workers.dev enabled for both Workers and leave preview URLs off.

Authorize https://getcuebit.com, https://cuebit.iamjohncarter.workers.dev and https://promptdock.iamjohncarter.workers.dev on the same Google web client as JavaScript origins. Add each origin followed by /login as an authorized redirect URI. Browser sessions are independent on each host. Existing device keys and published links work on either host.
