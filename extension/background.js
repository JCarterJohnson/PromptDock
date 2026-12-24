importScripts("matcher.js");
chrome.storage.local.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
chrome.action.onClicked.addListener((tab) =>
  chrome.sidePanel.open({ windowId: tab.windowId }),
);
// Only a deliberate click fetches the matched text. Drafts stay on device.
async function bubbleAction(msg) {
  const { key, cube = true } = await chrome.storage.local.get(["key", "cube"]);
  if (!key || !cube) return false;
  const use = msg.type === "cube:use";
  const res = await fetch(
    "https://cuebit.iamjohncarter.workers.dev/api/" + (use ? "use" : "library"),
    {
      credentials: "omit",
      method: use ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: use ? JSON.stringify({ id: msg.id }) : undefined,
    },
  );
  if (!res.ok || (await chrome.storage.local.get("key")).key !== key)
    return false;
  if (use) return true;
  const { prompts } = await res.json();
  return msg.ids
    .slice(0, 3)
    .map((id) => prompts.find((p) => p.id === id))
    .filter(Boolean)
    .map(({ id, title, messages }) => ({
      id,
      title,
      text: messages
        .map((m) => (messages.length > 1 ? m.role + ": " : "") + m.content)
        .join("\n\n"),
    }));
}
// Refresh on chat activation, never in response to draft input.
let loading;
async function sync() {
  const { key, cube = true } = await chrome.storage.local.get(["key", "cube"]);
  if (!key || !cube) return false;
  const { indexedAt = 0 } = await chrome.storage.session.get("indexedAt");
  if (Date.now() - indexedAt < 60000) return true;
  const res = await fetch(
    "https://cuebit.iamjohncarter.workers.dev/api/library",
    { headers: { Authorization: "Bearer " + key }, credentials: "omit" },
  );
  if (!res.ok) {
    await chrome.storage.session.clear();
    return false;
  }
  const { prompts } = await res.json();
  if ((await chrome.storage.local.get("key")).key !== key) return false;
  await chrome.storage.session.set({
    index: CueMatch.index(prompts),
    indexedAt: Date.now(),
  });
  return true;
}
async function notify() {
  for (const tab of await chrome.tabs.query({}))
    chrome.tabs.sendMessage(tab.id, { type: "cube:reset" }).catch(() => {});
}
chrome.storage.local.onChanged.addListener(async (changes) => {
  if (!changes.key && !changes.cube) return;
  await chrome.storage.session.clear();
  notify();
});
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (sender.tab && (msg.type === "cube:choices" || msg.type === "cube:use")) {
    bubbleAction(msg).then(reply, () => reply(false));
    return true;
  }
  if (msg.type === "cube:open" && sender.tab) {
    chrome.sidePanel.open({ windowId: sender.tab.windowId }).then(
      () => reply(true),
      () => reply(false),
    );
    return true;
  }
  if (msg.type === "cube:update" && !sender.tab) {
    chrome.storage.session.remove("indexedAt").then(notify);
    return;
  }
  if (msg.type === "cube:sync") {
    loading ??= sync().finally(() => (loading = null));
    loading.then(reply, () => reply(false));
    return true;
  }
  if (msg.type === "cube:match" && sender.tab) {
    chrome.storage.session
      .get("index")
      .then(({ index }) => reply(index ? CueMatch.rank(index, msg.words) : []));
    return true;
  }
});
