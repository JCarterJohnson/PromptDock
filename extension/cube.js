(() => {
  const host = location.hostname.replace(/^www\./, "");
  const selectors = {
    "chatgpt.com":
      '#prompt-textarea, [data-testid="composer"] [contenteditable=true], textarea[placeholder*="anything" i], main form .ProseMirror[contenteditable=true]',
    "claude.ai":
      '[data-testid="chat-input"], div.ProseMirror[contenteditable=true]',
    "gemini.google.com": "rich-textarea [contenteditable=true]",
    "aistudio.google.com":
      'ms-prompt-input-wrapper textarea, ms-chunk-input textarea,textarea[aria-label*="prompt" i]',
    "copilot.microsoft.com": '#userInput,textarea[placeholder*="Copilot" i]',
    "perplexity.ai": '#ask-input,textarea[placeholder*="ask" i]',
    "grok.com": "textarea[placeholder],.ProseMirror[contenteditable=true]",
    "chat.deepseek.com": '#chat-input,textarea[placeholder*="DeepSeek" i]',
    "chat.mistral.ai":
      '#chat-input, .ProseMirror[contenteditable=true],textarea[placeholder*="message" i]',
    "chat.qwen.ai":
      '#chat-input,textarea.message-input-textarea,textarea[placeholder*="message" i]',
    "meta.ai": "[contenteditable=true][role=textbox]",
    "kimi.com":
      '.chat-input-editor[contenteditable=true],.chat-input [contenteditable=true],textarea[placeholder*="ask" i]',
    "poe.com":
      'textarea[class*="ChatMessageInput"],textarea[placeholder*="message" i]',
  };
  const selector = selectors[host];
  if (!selector) return;
  const anchor = document.createElement("div");
  anchor.style.cssText =
    "all:initial;position:fixed;z-index:2147483646;display:none;width:28px;height:28px;";
  const root = anchor.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>
button{display:grid;place-items:center;width:28px;height:28px;border:0;border-radius:8px;background:#25242a;color:#b6b4c0;box-shadow:0 0 0 1px #8885;cursor:pointer;position:relative;padding:0}
button:hover,button:focus-visible{color:#dfd5ff;outline:1px solid #baa3ff}
svg{width:20px;height:20px}
.active{color:#cfbbff;box-shadow:0 0 0 1px #b29aff,0 0 12px #a680ff77}
.active:after{content:attr(data-count);position:absolute;right:-6px;top:-6px;font:600 10px/15px system-ui;width:15px;border-radius:50%;color:#1c152b;background:#ccbaff}
@media(prefers-reduced-motion:no-preference){
.active svg{animation:roll .6s ease-out}
.active{animation:pulse 1.3s ease-out 2}
}
@keyframes roll{40%{transform:translateY(-4px) rotate(30deg)}100%{transform:rotate(120deg)}}
@keyframes pulse{50%{box-shadow:0 0 0 3px #b29aff66,0 0 17px #b29affaa}}
</style><button type="button" title="Open Cuebit" aria-label="Open Cuebit"><svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" fill="none"><path d="M12 2 21 7v10l-9 5-9-5V7Z M3 7l9 5 9-5M12 12v10"/><path fill="currentColor" opacity=".35" d="M3 7l9-5 9 5-9 5Z"/></svg></button>`;
  const button = root.querySelector("button");
  let field,
    ids = [],
    timer,
    frame,
    serial = 0,
    enabled = false;
  function mark(matches) {
    const changed = ids.join() !== matches.join();
    ids = matches;
    if (changed)
      chrome.runtime.sendMessage({ type: "cube:changed" }).catch(() => {});
    button.dataset.count = ids.length;
    button.classList.toggle("active", !!ids.length);
    button.title = ids.length
      ? ids.length +
        " matching prompt" +
        (ids.length === 1 ? "" : "s") +
        " in Cuebit"
      : "Open Cuebit";
    button.setAttribute("aria-label", button.title);
  }
  function input() {
    if (!enabled || !field) return;
    clearTimeout(timer);
    const current = ++serial;
    timer = setTimeout(async () => {
      if (!enabled || !field || !chrome.runtime.id) return;
      const text = field.value ?? field.innerText ?? "";
      const terms = CueMatch.words(text.slice(-1800)).slice(-64);
      const hits =
        terms.length < 2
          ? []
          : await chrome.runtime
              .sendMessage({ type: "cube:match", words: terms })
              .catch(() => []);
      if (current === serial) mark(hits || []);
    }, 240);
  }
  // Rich-text editors can update their document on paste without an input event.
  const edits = new MutationObserver(input);
  const resize = new ResizeObserver(schedule);
  function place() {
    frame = 0;
    if (!chrome.runtime.id) {
      observer.disconnect();
      resize.disconnect();
      edits.disconnect();
      anchor.remove();
      return;
    }
    if (!enabled || document.hidden) {
      anchor.style.display = "none";
      return;
    }
    if (!field?.isConnected || !field.getClientRects().length) {
      edits.disconnect();
      field?.removeEventListener("input", input);
      resize.disconnect();
      field = [...document.querySelectorAll(selector)].find(
        (x) =>
          (x.isContentEditable || x.tagName === "TEXTAREA") &&
          !x.closest("[role=dialog],aside,nav,[role=search]") &&
          x.getBoundingClientRect().width > 100 &&
          x.getClientRects().length,
      );
      if (!field) {
        anchor.style.display = "none";
        mark([]);
        return;
      }
      field.addEventListener("input", input);
      if (field.isContentEditable)
        edits.observe(field, {
          characterData: true,
          childList: true,
          subtree: true,
        });
      resize.observe(field);
      mark([]);
      input();
    }
    const r = field.getBoundingClientRect();
    let box = r;
    for (
      let node = field.parentElement;
      node && node !== document.body;
      node = node.parentElement
    ) {
      const rect = node.getBoundingClientRect();
      if (rect.width > r.width + 260 || rect.height > r.height + 190) break;
      if (rect.top <= r.top && rect.height >= r.height) box = rect;
      if (node.matches('form,[data-testid="composer"],[class*="rounded-3xl"]'))
        break;
    }
    if (!anchor.isConnected) document.documentElement.append(anchor);
    anchor.style.display =
      r.bottom > 0 && r.top < innerHeight && box.top >= 37 ? "block" : "none";
    anchor.style.top = Math.round(box.top - 36) + "px";
    anchor.style.left =
      Math.round(Math.max(6, Math.min(innerWidth - 38, box.left + 14))) + "px";
  }
  function schedule() {
    if (!frame && enabled) frame = requestAnimationFrame(place);
  }
  const observer = new MutationObserver(schedule);
  async function activate() {
    if (document.hidden || !chrome.runtime.id) return;
    enabled = await chrome.runtime
      .sendMessage({ type: "cube:sync" })
      .catch(() => false);
    if (enabled) {
      observer.observe(document.body, { childList: true, subtree: true });
      schedule();
      input();
    } else {
      serial++;
      observer.disconnect();
      anchor.style.display = "none";
      mark([]);
    }
  }
  button.onmousedown = (e) => e.preventDefault();
  button.onclick = async (e) => {
    if (!e.isTrusted) return;
    const opened = await chrome.runtime
      .sendMessage({ type: "cube:open" })
      .catch(() => false);
    if (!opened) button.title = "Open Cuebit from the browser toolbar";
  };
  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m.type === "cube:results") reply(ids);
    if (m.type === "cube:reset") activate();
  });
  window.addEventListener("resize", schedule);
  document.addEventListener("scroll", schedule, true);
  document.addEventListener("visibilitychange", activate);
  window.addEventListener("focus", activate);
  activate();
})();
