<img src="public/cuebit-cube.png" alt="" width="48" height="48">

# Cuebit

Cuebit is an AI prompt manager. Save a prompt once, then find it on the web, in Chrome or Comet, or from your Mac menu bar.

[Open Cuebit](https://getcuebit.com/) · [Prompt templates and guide](https://getcuebit.com/prompt-library) · [My library](https://getcuebit.com/library) · [Downloads & devices](https://getcuebit.com/library?devices=1) · [Community](https://getcuebit.com/community) · [Privacy](https://getcuebit.com/privacy)

**Anyone can [sign up with Google](https://getcuebit.com/library).** Each account gets its own private library. Try the [homepage demo](https://getcuebit.com/) or browse Community without signing in.

## Explore public examples

[Browse the community](https://getcuebit.com/community) or try a [meeting action list](https://getcuebit.com/prompts/meeting-action-items), [practice quiz](https://getcuebit.com/prompts/practice-quiz) or [code review](https://getcuebit.com/prompts/review-code-change). Each Cuebit template includes a fictional example and a local preview. Copy the template into a new private prompt to keep it.

[Organize prompts](https://getcuebit.com/prompt-storage) · [Mac](https://getcuebit.com/mac-prompt-manager) · [Chrome and Comet](https://getcuebit.com/chrome-prompt-extension) · [Suggestions](https://getcuebit.com/automatic-prompt-suggestions) · [ChatGPT and Claude](https://getcuebit.com/save-prompts-chatgpt-claude) · [Compare tools](https://getcuebit.com/prompt-manager-comparison)

## Save your first prompt

1. Open [My library](https://getcuebit.com/library) and sign in with your Google account.
2. Choose **New prompt**. Give it a title like **Meeting summary** and paste the example below into the message field.
3. Leave **Visibility** set to **Private** and select **Save prompt**.
4. Open the prompt and fill in the notes field. Copy the result into your chat and review it before sending.

> Summarize these meeting notes in three bullets. List each action, its owner and its deadline. Flag missing details instead of guessing.
>
> {{notes}}

Your library starts empty. Create your own folders under **Libraries**, star favorites, or browse **Templates**. You can use the website on its own. Sync requires an internet connection.

## Install Chrome or Comet

[Installation overview](https://getcuebit.com/downloads) · [Get the extension](https://getcuebit.com/library?devices=1)

Cuebit currently installs manually. Chrome 116 or newer and compatible Comet versions use the same extension.

1. In **Downloads & devices**, choose **Download ZIP** beside your browser. Unzip it and keep the extracted folder somewhere permanent.
2. Enter `chrome://extensions` in Chrome or `comet://extensions` in Comet. Turn on **Developer mode** and choose **Load unpacked**.
3. Select the **extension** folder containing `manifest.json`. If you see the **icons** folder alongside that file, you're in the right place. Select the current folder.
4. In [Downloads & devices](https://getcuebit.com/library?devices=1), select **Pair** beside that browser, then **Copy pairing key**. Keep this key private.
5. Open **Extensions → Cuebit**, paste the key, and choose **Connect**. Pin the purple cube for quicker access.
6. Refresh any chat pages you already had open. Check that **Meeting summary** appears in the **Use** tab.

**Using both browsers?** Load the same folder in each one. Pair Chrome with the Chrome key and Comet with the Comet key. Leave the first browser connected.

### Use the side panel

- Open the cube or press **Option + Shift + P** on Mac (**Alt + Shift + P** on Windows). Search under **Use** or choose **Add → Save private prompt**.
- Hover over a row and click the overlapping squares to copy the full template with its placeholders. Open the row first to fill in variables.
- To insert a prompt, focus the chat box, open Cuebit from that tab and choose **Insert into page**. Use **Copy** if the editor blocks insertion.
- **Use → Sort by** lets you choose Suggested (draft matches first), Relevance, Recent, Last updated, Most used or Title A–Z. Each prompt shows its library. Relevance compares loaded messages in the active conversation and your draft locally. Repeated topics, distinctive phrases and title matches count more. If messages are unavailable it uses the draft, then falls back to recent prompts.
- **Settings → Show the suggestion cube on AI sites** controls automatic suggestions. It starts on. The cube lights up when your draft resembles a saved prompt. Click the glowing cube to see up to three suggestions in a bubble. Choose a title to append its prompt to your draft, or use the copy icon to leave your draft alone. Press Escape to dismiss. The toolbar cube opens the full library. Nothing is sent automatically.

## Install the Mac app

Requires Apple silicon and macOS 14 or later. This build is locally signed and isn’t notarized. If macOS blocks it, you can keep using the web library.

1. In [Downloads & devices](https://getcuebit.com/library?devices=1), choose **Download ZIP** beside **Mac menu bar app**. Unzip it, move Cuebit to Applications and launch it.
2. On the website select **Pair** beside Mac, then **Copy pairing key**.
3. Press **Control + Option + P** or click the menu bar cube. Choose **… → Paste pairing key**. Your prompts should appear.
4. Hover over a prompt to quick-copy it, or open it to fill in variables. Press **Command + V** to paste. The optional Paste button requires Accessibility access.

**Desktop suggestions are off by default.** To enable them, open the cube → **Desktop suggestions → Turn On**. Allow Cuebit in **System Settings → Privacy & Security → Accessibility**. Use the same Cuebit control to turn suggestions off.

**Sort by → Relevance** ranks prompts on your Mac using the current conversation. Enable Desktop suggestions and allow Accessibility, then open Cuebit from the chat with **Control + Option + P** and choose Relevance. The panel shows how many messages the app made accessible. If the chat only exposes your draft, Cuebit says so. If nothing matches, it shows recent prompts. Use **… → Refresh** for a fresh snapshot. Each row shows its library. You can also sort by Suggested, Recent, Last updated, Most used or Title A–Z.

In ChatGPT, Claude, Gemini or Perplexity, the menu cube turns purple and pulses when a prompt matches. With Reduce Motion it stays still. Open Cuebit to see matches first. Some apps hide their drafts from macOS. Unlabeled multiline editors in those apps can also trigger matches.

## Privacy and sharing

Cuebit syncs saved prompts and usage with your paired account. Draft matching runs locally in the browser or on your Mac. Cuebit doesn’t send your chat draft to a matching service. The chat app still handles its own editor. Matches use multiple terms, phrases and common synonyms, so suggestions may vary by wording and language.

| Visibility | Who can read the prompt title and messages? |
| --- | --- |
| Private | Only you in your library |
| Link only | Anyone with the link |
| Community | Anyone browsing or searching Community |

Choose visibility in the editor. For **Community**, select a category. Save, then use **Published → Copy public link**. Check the title and messages for personal details first. Notes, history, tags and usage stay private. Returning to Private disables the public link. Other people may already have copies.

Browse **Trending**, **Top all time** or **Newest** by category. Signed-in members can rate other members’ prompts. **Analytics** tracks usage. Seeing a suggestion alone doesn’t count as a use.

## Common questions

**Do I need an invitation?** No. Choose Continue with Google. Use the same Google account each time to open the same library.

**My prompts aren’t showing up.** Check the website account, clear search and Favorites filters, then refresh the side panel or use **… → Refresh** on Mac. Signing out on the web leaves paired devices connected. Revoke a lost key in **Downloads & devices** by disconnecting only that device. Pair it again for a new key.

**How do I update?** Replace the contents of the existing extension folder, select **Settings → Reload extension** in each browser, then refresh your chat tabs. For Mac, quit Cuebit and replace the app in Applications with the new download.

**Can I back up my prompts?** Use **Settings → Export library**. The file includes private notes and history. **Import JSON** creates private copies.

---

[Invite members and manage access](docs/administration.md#invite-someone) · [Build and deploy](docs/administration.md#build-and-deploy) · [Chrome Web Store release guide](docs/chrome-web-store.md)
