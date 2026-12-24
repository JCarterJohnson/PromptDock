# Publish Cuebit on the Chrome Web Store

[Developer Dashboard](https://chrome.google.com/webstore/devconsole) · [Google’s publishing guide](https://developer.chrome.com/docs/webstore/publish) · [User setup](../README.md)

**Recommended for this beta:** submit as **Unlisted** and share the store link with invitees after approval. Anyone with that link can install. Choose **Public** for a searchable listing. Neither choice grants a Cuebit account. Keep registration closed and GitHub private. Explain the invitation requirement before installation.

## Prepare the release

1. [Register as a developer](https://developer.chrome.com/docs/webstore/register) with an account you intend to keep. Google charges a one-time registration fee. Enable two-step verification.
2. [Package the extension](https://developer.chrome.com/docs/webstore/prepare). From the repository root on Mac, run the commands below. The website ZIP is for manual installation and wraps everything in an extension folder. The store package needs manifest.json at the top level.
3. Check the name, version and permissions in [manifest.json](../extension/manifest.json). For future updates, increase the manifest version before packaging. Use the existing store item for updates.
4. Use a separate, invited demo account with fictional prompts. Capture at least one [store screenshot](https://developer.chrome.com/docs/webstore/cws-dashboard-listing) at 1280 × 800 or 640 × 400. Show the real side panel with sample prompts. Remove account details, bookmarks and private chats from view. Use the [128 px cube](../extension/icons/128.png) for the store icon.
5. Publish a privacy policy at a publicly readable HTTPS address. Include a monitored support contact, what is collected, why, who processes it, retention, deletion and access revocation. Confirm these details with the operator. The signed-in library and private README are unsuitable policy URLs.
6. Test the exact unpacked store ZIP in a clean browser profile. Use the demo account’s Chrome pairing. Each account has one Chrome slot, so use a separate account from your everyday library.

```sh
mkdir -p build
(cd extension && zip -X -q ../build/Cuebit-Web-Store.zip manifest.json background.js cube.js matcher.js popup.html popup.css popup.js icons/*.png)
unzip -Z1 build/Cuebit-Web-Store.zip
```

Start with a fresh output filename when the packaged files change. Check that the ZIP contains only extension files.

## Draft listing

**Name** — Cuebit

**Short description** — Find, save and insert prompts from your Cuebit library in a browser side panel. An invitation is required.

**Description**

> Cuebit requires an invitation and a paired Cuebit account. You can explore the demo at https://cuebit.iamjohncarter.workers.dev/ before installing.
>
> Keep reusable prompts beside your chat. Search by title, narrow the list to a library or favorite, and copy a prompt or insert it into the active editor. Fill in variables for a specific task, or save a new private prompt without leaving the page.
>
> On supported AI chat sites, a small cube lights up when your draft resembles a saved prompt. Click it to see suggestions. Matching runs in your browser. Cuebit syncs your saved library and usage with your account. Turn the cube off in the extension’s Settings tab.
>
> To connect, sign in with your invited Google account, open Downloads & devices and choose Pair next to Chrome. Paste the key into Cuebit and select Connect.

**Single purpose** — Help people save, find and reuse prompts from their private Cuebit library while browsing.

## Privacy and permissions

Review [Google’s privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) against the release and the final policy before certifying anything.

| Permission or access | What Cuebit uses it for |
| --- | --- |
| sidePanel | Keeps the library beside the active page. |
| activeTab and scripting | Inserts the selected prompt in a focused editor after the user requests it. |
| storage | Saves the pairing key and cube preference locally. Keeps a prompt search index in browser session storage. |
| clipboardWrite | Copies a prompt when the user clicks Copy. |
| Listed chat sites | Finds the composer, reads draft text for local matching and displays the cube. See the manifest for the exact list. |

The extension sends the pairing credential to Cuebit to fetch prompts and libraries, save prompts and record uses. Matching runs in bundled JavaScript. Normalized draft terms stay inside the extension. Distinguish local processing from synced account content. Do not claim that Cuebit handles no user data. Check the service’s handling of Google account information, Cloudflare hosting and Resend invitations when writing the policy.

## Submit and verify

1. Choose **Add new item** and upload the store ZIP. Complete the listing, privacy fields and [distribution settings](https://developer.chrome.com/docs/webstore/cws-dashboard-distribution/).
2. In [Test instructions](https://developer.chrome.com/docs/webstore/cws-dashboard-test-instructions), give reviewers working access to an isolated test library. A fresh Chrome pairing key for that library can exercise the extension without a Google password. Put the key only in the dashboard’s private reviewer field. Keep it valid through review and revoke it afterward. Never include an owner key, password or personal prompt in the listing, repository or ZIP.
3. Suggested reviewer walkthrough: connect the provided test key, open Use, find the demo prompt, copy it into a blank text field, add a private prompt, refresh, then toggle the suggestion cube in Settings. Include a sample draft matching the seeded prompt and the supported site where reviewers can test it. Do not send the draft.
4. Submit for review. Disable automatic publication if you want to review the listing before release. After approval and publication, test the store install and link it from the downloads page. Keep the manual steps until the store version is available and tested in each browser.

Existing unpacked installations can have a different extension ID. Avoid running both copies together. Keep the private web library and use the appropriate device row to pair the store installation if needed.
