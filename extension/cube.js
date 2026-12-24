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
button{display:grid;place-items:center;width:28px;height:28px;appearance:none;border:0;outline:0;background:transparent;color:#bab7c6;cursor:pointer;position:relative;padding:0;overflow:visible}
svg{width:23px;height:23px;filter:drop-shadow(0 1px 1px #0006);transform-origin:center}
button:not(.active):not(:hover):not(:focus-visible) path{fill:currentColor}
button:focus-visible svg{filter:drop-shadow(0 0 3px #9567ff)}
.active{color:#c1a5ff}
.active svg{filter:drop-shadow(0 0 4px #a47aff99)}
.active:after{content:attr(data-count);position:absolute;left:27px;bottom:2px;font:650 11px/15px system-ui;width:15px;border-radius:50%;color:#1c152b;background:#ccbaff}
.rolling:after{animation:reveal 1.06s both}
@keyframes reveal{0%,80%{opacity:0;transform:scale(.6)}94%{opacity:1;transform:scale(1.12)}100%{opacity:1;transform:scale(1)}}
@media(prefers-color-scheme:light){button{color:#736e85}.active,button:hover,button:focus-visible{color:#794ede}}
</style><button type="button" title="Open Cuebit" aria-label="Open Cuebit"><svg viewBox="0 0 64 64" aria-hidden="true">
  <path fill="#c3a6ff" d="M30 3.5Q32 2.4 34 3.5L56 15.6Q57 16.2 56 16.8L33 29.4Q32 30 31 29.4L8 16.8Q7 16.2 8 15.6Z"/>
  <path fill="#b493ff" d="M6 20.4Q6 19.1 7.2 19.8L29.4 32Q30.4 32.6 30.4 33.8V60Q30.4 61.3 29.2 60.6L8 48.9Q6 47.8 6 45.6Z"/>
  <path fill="#a47df5" d="M58 20.4Q58 19.1 56.8 19.8L34.6 32Q33.6 32.6 33.6 33.8V60Q33.6 61.3 34.8 60.6L56 48.9Q58 47.8 58 45.6Z"/>
</svg></button>`;
  const button = root.querySelector("button");
  const icon = button.querySelector("svg");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let tumble;
  function roll() {
    if (reduced.matches) return;
    // Two short hops out and a smaller rebound back to the original click target.
    const poses = [
      [0, 0, 0, 0, 1],
      [0.09, -2, 1, -12, 0.94],
      [0.24, 10, -9, 70, 1.09],
      [0.38, 20, 0, 120, 0.96],
      [0.49, 25, -4, 151, 1.03],
      [0.58, 27, 0, 164, 1],
      [0.73, 13, -7, 83, 1.06],
      [0.86, 0, 0, 0, 0.96],
      [0.93, -2, -2, -9, 1],
      [1, 0, 0, 0, 1],
    ];
    tumble = icon.animate(
      poses.map(([offset, x, y, a, scale]) => ({
        offset,
        transform:
          "translate(" +
          x +
          "px," +
          y +
          "px) rotate(" +
          a +
          "deg) scale(" +
          scale +
          ")",
        easing:
          y < 0 ? "cubic-bezier(.38,0,.78,.65)" : "cubic-bezier(.2,.48,.56,1)",
      })),
      { duration: 1060 },
    );
    button.classList.add("rolling");
    tumble.onfinish = tumble.oncancel = (event) => {
      if (event.target === tumble) button.classList.remove("rolling");
    };
  }
  let field,
    composer,
    ids = [],
    timer,
    frame,
    serial = 0,
    enabled = false;
  function mark(matches) {
    const changed = ids.join() !== matches.join();
    const newHit = matches.some((id) => !ids.includes(id));
    ids = matches;
    if (changed)
      chrome.runtime.sendMessage({ type: "cube:changed" }).catch(() => {});
    if (!ids.length || newHit) tumble?.cancel();
    if (newHit) roll();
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
      // ChatGPT's inline tools can make the editor much narrower than its bar.
      composer =
        host === "chatgpt.com" &&
        field.closest('fieldset, form, [data-testid="composer"]');
      if (composer) resize.observe(composer);
      mark([]);
      input();
    }
    const r = field.getBoundingClientRect();
    let box = composer ? composer.getBoundingClientRect() : r;
    for (
      let node = field.parentElement;
      !composer && node && node !== document.body;
      node = node.parentElement
    ) {
      const rect = node.getBoundingClientRect();
      if (rect.width > r.width + 260 || rect.height > r.height + 190) break;
      if (rect.top <= r.top && rect.height >= r.height) box = rect;
      if (node.matches('form,[data-testid="composer"],[class*="rounded-3xl"]'))
        break;
    }
    if (!anchor.isConnected) document.documentElement.append(anchor);
    const offset = host === "chatgpt.com" ? 42 : 36;
    anchor.style.display =
      r.bottom > 0 && r.top < innerHeight && box.top > offset
        ? "block"
        : "none";
    anchor.style.top = Math.round(box.top - offset) + "px";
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
