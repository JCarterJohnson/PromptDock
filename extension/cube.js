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
aside{position:absolute;bottom:calc(100% + 15px);left:-6px;width:min(448px,calc(100vw - 20px));box-sizing:border-box;background:#242427;border:1px solid #46464d;border-radius:15px;padding:7px;color:#f2f1f6;box-shadow:0 8px 28px #0005;font:13px/1.4 system-ui,sans-serif}
aside:after{content:"";position:absolute;bottom:-5px;left:var(--tip,15px);width:8px;height:8px;background:#242427;border:solid #46464d;border-width:0 1px 1px 0;transform:rotate(45deg)}
aside section{max-height:var(--room);overflow:auto}
aside div{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;border-radius:10px;padding:12px 10px 12px 14px;column-gap:12px}
aside div+div{margin-top:6px}
aside div:hover,aside div:focus-within{background:#37363e}
aside button{display:block;width:auto;height:auto;padding:0;color:inherit;font:inherit;text-align:left;border-radius:7px}
aside button:focus-visible{outline:2px solid #b796ff;outline-offset:-2px}
aside button:first-child{min-width:0;font:600 15px/1.4 system-ui,sans-serif;white-space:normal;overflow-wrap:anywhere}
aside button.more{grid-column:1;color:#c7b1ff;font-size:12px;margin-top:8px;justify-self:start}
aside button.more:hover{text-decoration:underline}
aside button.copy{color:#c7b1ff;padding:9px;grid-column:2;grid-row:1;margin-top:-6px}
aside button.copy:hover{background:#51485f}
aside svg{display:block;width:16px;height:16px;filter:none}
aside small{display:block;color:#b9b7c2;font:400 13px/1.55 system-ui,sans-serif;margin-top:6px;white-space:pre-wrap;overflow-wrap:anywhere}
aside footer:not(:empty){padding:6px 9px;color:#d6c7ff;font-size:12px}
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
  const bubble = document.createElement("aside");
  bubble.setAttribute("aria-label", "Suggested prompts");
  bubble.innerHTML = '<section></section><footer role="status"></footer>';
  const choices = bubble.firstChild,
    note = bubble.lastChild;
  button.setAttribute("aria-expanded", "false");
  let opening = 0;
  function closeBubble() {
    opening++;
    bubble.remove();
    choices.replaceChildren();
    button.setAttribute("aria-expanded", "false");
    document.removeEventListener("pointerdown", outside, true);
    window.removeEventListener("keydown", escape, true);
  }
  function outside(e) {
    if (!e.composedPath().includes(anchor)) closeBubble();
  }
  function escape(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closeBubble();
      field?.focus();
    }
  }
  function fitBubble() {
    const { left, top } = anchor.getBoundingClientRect();

    const x = Math.max(
      10,
      Math.min(left - 6, innerWidth - bubble.offsetWidth - 10),
    );
    bubble.style.left = x - left + "px";
    bubble.style.setProperty("--tip", left - x + 9 + "px");
    bubble.style.setProperty("--room", Math.max(48, top - 70) + "px");
  }
  function append(text) {
    field.focus();
    const value =
      ((field.value ?? field.innerText).trim() ? "\n\n" : "") + text;
    if (field.isContentEditable) {
      const selection = getSelection();
      selection.selectAllChildren(field);
      selection.collapseToEnd();
      return document.execCommand("insertText", false, value);
    }
    const end = field.value.length;
    field.setRangeText(value, end, end, "end");
    field.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: value,
      }),
    );
    return true;
  }
  function addChoice(p) {
    const row = document.createElement("div"),
      use = document.createElement("button"),
      copy = document.createElement("button"),
      preview = document.createElement("small");
    use.type = copy.type = "button";
    use.textContent = p.title;
    use.setAttribute("aria-label", "Append to draft: " + p.title);
    const plain = p.text.trim().replace(/\s+/g, " ");
    const short =
      plain.length > 150
        ? plain.slice(0, 150).replace(/\s+\S*$/, "") + "…"
        : plain;
    preview.textContent = short;
    use.append(preview);
    copy.className = "copy";
    copy.setAttribute("aria-label", "Copy " + p.title);
    copy.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></svg>';
    row.append(use, copy);
    if (short !== plain) {
      const more = document.createElement("button");
      more.type = "button";
      more.className = "more";
      more.textContent = "Show full prompt";
      more.setAttribute("aria-expanded", "false");
      more.onclick = (e) => {
        e.stopPropagation();
        const expand = more.getAttribute("aria-expanded") === "false";
        preview.textContent = expand ? p.text : short;
        more.textContent = expand ? "Show less" : "Show full prompt";
        more.setAttribute("aria-expanded", String(expand));
        if (expand)
          choices.scrollTop =
            row.getBoundingClientRect().top -
            choices.getBoundingClientRect().top +
            choices.scrollTop;
      };
      row.append(more);
    }
    choices.append(row);
    row.onmousedown = (e) => e.preventDefault();
    row.onclick = async (e) => {
      if (!e.isTrusted || !e.target.closest("button")) return;
      const copying = copy.contains(e.target);
      const ticket = opening;
      try {
        if (copying) await navigator.clipboard.writeText(p.text);
        else if (!append(p.text)) throw Error();
      } catch {
        note.textContent = copying
          ? "Couldn’t copy. Try again."
          : "Couldn’t insert here. Use Copy.";
        return;
      }
      const done = copying ? "Copied" : "Added to draft";
      if (ticket === opening) note.textContent = done;
      const synced = await chrome.runtime
        .sendMessage({ type: "cube:use", id: p.id })
        .catch(() => false);
      if (ticket !== opening) return;
      if (!synced) note.textContent = done + ". Usage couldn’t sync.";
      else if (!copying) closeBubble();
      else
        setTimeout(() => {
          if (ticket === opening && note.textContent === done)
            note.textContent = "";
        }, 1400);
    };
  }
  async function toggleBubble(keyboard) {
    if (bubble.isConnected) return closeBubble();
    const ticket = ++opening;
    note.textContent = "Loading suggestions…";
    root.append(bubble);
    button.setAttribute("aria-expanded", "true");
    fitBubble();
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape, true);
    const rows = await chrome.runtime
      .sendMessage({ type: "cube:choices", ids })
      .catch(() => null);
    if (ticket !== opening) return;
    note.textContent = rows?.length
      ? ""
      : "Suggestions unavailable. Try again.";
    if (rows) rows.forEach(addChoice);
    if (keyboard) choices.querySelector("button")?.focus();
  }
  function mark(matches) {
    const changed = ids.join() !== matches.join();
    const newHit = matches.some((id) => !ids.includes(id));
    if (changed) closeBubble();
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
  function findEditor() {
    return [...document.querySelectorAll(selector)].find(
      (x) =>
        (x.isContentEditable || x.tagName === "TEXTAREA") &&
        !x.closest("[role=dialog],aside,nav,[role=search]") &&
        x.getBoundingClientRect().width > 100 &&
        x.getClientRects().length,
    );
  }
  // Only an open panel sorted by relevance requests the current conversation.
  const messages = {
    "chatgpt.com": [
      'main [data-message-author-role="user"]',
      'main [data-message-author-role="assistant"]',
    ],
    "claude.ai": [
      '[data-testid="user-message"]',
      '.font-claude-response,[data-testid="assistant-message"]',
    ],
    "gemini.google.com": ["user-query", "model-response"],
    "aistudio.google.com": ["ms-chat-turn.user", "ms-chat-turn.model"],
    "copilot.microsoft.com": [
      '[data-content="user-message"]',
      '[data-content="ai-message"]',
    ],
    "perplexity.ai": [
      'main [data-testid="query"]',
      'main [data-testid="answer"]',
    ],
    "grok.com": ["main .message-bubble.user", "main .message-bubble.assistant"],
    "chat.deepseek.com": [
      ".ds-message:has(.ds-message__content--user)",
      ".ds-message .ds-markdown",
    ],
    "chat.mistral.ai": [
      '[data-message-author-role="user"]',
      '[data-message-author-role="assistant"]',
    ],
    "chat.qwen.ai": [".user-message-content", ".response-message-content"],
    "kimi.com": [".segment-user", ".segment-assistant"],
    "poe.com": [
      '[class*="ChatMessage_humanMessage"]',
      '[class*="ChatMessage_botMessage"]',
    ],
  };
  function discussion() {
    const [user, assistant] = messages[host] || [
      '[data-testid="user-message"]',
      '[data-testid="assistant-message"]',
    ];
    const both = user + "," + assistant;
    const turns = [];
    for (const node of document.querySelectorAll(both)) {
      if (
        node.closest(
          "nav,aside,[role=dialog],[aria-hidden=true],[contenteditable=true]",
        ) ||
        node.parentElement?.closest(both) ||
        !node.getClientRects().length
      )
        continue;
      const text = node.innerText.trim();
      if (text) turns.push({ text, weight: node.matches(user) ? 1 : 0.65 });
    }
    // ChatGPT also renders paired turns with no author-role attributes.
    if (host === "chatgpt.com" && !turns.length) {
      for (const node of document.querySelectorAll(
        "main [data-virtualized-turn]",
      )) {
        if (
          !node.getClientRects().length ||
          node.closest("aside,nav,[role=dialog],[aria-hidden=true]")
        )
          continue;
        const question = node
          .querySelector(".bg-user-message")
          ?.innerText.trim();
        const reply = node.innerText.replace(question || "", "").trim();
        if (question) turns.push({ text: question, weight: 1 });
        if (reply) turns.push({ text: reply, weight: 0.65 });
      }
    }
    const editor = findEditor();
    const draft = (editor?.value ?? editor?.innerText ?? "").trim();
    const count = turns.length;
    if (draft) turns.push({ text: draft, weight: 1.4 });
    return { turns, count };
  }
  chrome.runtime.onConnect.addListener((port) => {
    if (port.name !== "cuebit:relevance") return;
    let previous;
    function update() {
      if (document.hidden) return;
      const { turns, count } = discussion();
      const signature = JSON.stringify(turns);
      if (signature === previous) return;
      previous = signature;
      port.postMessage({ count, terms: discussionTerms(turns) });
    }
    let timer;
    function scheduleUpdate() {
      if (!timer)
        timer = setTimeout(() => {
          timer = null;
          update();
        }, 1000);
    }
    const changes = new MutationObserver(scheduleUpdate);
    changes.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    document.addEventListener("input", scheduleUpdate, true);
    port.onDisconnect.addListener(() => {
      clearTimeout(timer);
      changes.disconnect();
      document.removeEventListener("input", scheduleUpdate, true);
    });
    update();
  });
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
      closeBubble();
      anchor.style.display = "none";
      return;
    }
    if (!field?.isConnected || !field.getClientRects().length) {
      edits.disconnect();
      field?.removeEventListener("input", input);
      resize.disconnect();
      field = findEditor();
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
    if (bubble.isConnected) fitBubble();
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
      closeBubble();
      serial++;
      observer.disconnect();
      anchor.style.display = "none";
      mark([]);
    }
  }
  button.onmousedown = (e) => e.preventDefault();
  button.onclick = async (e) => {
    if (!e.isTrusted) return;
    if (ids.length) return toggleBubble(e.detail === 0);
    const opened = await chrome.runtime
      .sendMessage({ type: "cube:open" })
      .catch(() => false);
    if (!opened) button.title = "Open Cuebit from the browser toolbar";
  };
  chrome.runtime.onMessage.addListener((m, _, reply) => {
    if (m.type === "cube:results") reply(ids);
    if (m.type === "cube:reset") {
      closeBubble();
      activate();
    }
  });
  window.addEventListener("resize", schedule);
  document.addEventListener("scroll", schedule, true);
  document.addEventListener("visibilitychange", activate);
  window.addEventListener("focus", activate);
  activate();
})();
