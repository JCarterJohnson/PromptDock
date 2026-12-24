const main = document.querySelector("main"),
  origin = "https://cuebit.iamjohncarter.workers.dev";
let key,
  db,
  query = "",
  lib = "",
  favorites = false;
function el(tag, text, click, parent = main) {
  const x = document.createElement(tag);
  x.textContent = text;
  if (click)
    x.onclick = async () => {
      x.disabled = true;
      try {
        await click();
      } catch {
        const message = el(
          "p",
          "Couldn’t finish that action. Check the connection and try again.",
        );
        message.setAttribute("role", "alert");
      } finally {
        x.disabled = false;
      }
    };
  parent.append(x);
  return x;
}
async function request(path, body) {
  const r = await fetch(origin + "/api/" + path, {
    credentials: "omit",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw Error("Check your connection or pairing key.");
  const data = await r.json();
  if (
    path === "prompts" ||
    (path === "library" &&
      JSON.stringify(data.prompts) !== JSON.stringify(db?.prompts))
  )
    chrome.runtime.sendMessage({ type: "cube:update" }).catch(() => {});
  return data;
}
async function start() {
  main.replaceChildren();
  db = null;
  view = "connect";
  const loading = el("p", "Syncing library…");
  loading.setAttribute("role", "status");
  key = (await chrome.storage.local.get("key")).key;
  try {
    if (key) {
      db = await request("library");
      return list();
    }
  } catch {
    loading.textContent = "Check your connection or pairing key.";
  }
  if (!key) loading.remove();
  el("strong", "Cuebit").className = "brand";
  el("h3", "Connect your library");
  el("button", "Open Cuebit ↗", () =>
    chrome.tabs.create({ url: origin + "/library?devices=1" }),
  );
  el(
    "p",
    "In Cuebit Settings, choose Pair next to the browser you’re using (Chrome or Comet). Paste its key here.",
  );
  const field = el("input");
  field.type = "password";
  field.placeholder = "Pairing key";
  const status = el("p");
  el("button", "Connect", async () => {
    try {
      status.textContent = "Connecting…";
      key = field.value.trim();
      db = await request("library");
      await chrome.storage.local.set({ key });
      list();
    } catch {
      status.textContent = "Check your key and connection.";
    }
  });
}
let draft = { title: "", content: "", lib: "" },
  view = "",
  refreshing = false;
if (!chrome.runtime.getManifest().side_panel)
  document.body.classList.add("legacy");
let order = "Suggested",
  discussionPort,
  generation = 0;
function stopDiscussion() {
  generation++;
  discussionPort?.disconnect();
  discussionPort = null;
}
async function watchDiscussion() {
  stopDiscussion();
  if (view !== "Use" || order !== "Relevance" || document.hidden) return;
  const current = generation;
  const results = main.querySelector("section");
  const show = (detail) =>
    results.dispatchEvent(new CustomEvent("discussion", { detail }));
  show(null);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (current !== generation) return;
  if (!tab) return show({ terms: [], count: 0 });
  const port = chrome.tabs.connect(tab.id, { name: "cuebit:relevance" });
  discussionPort = port;
  port.onMessage.addListener((data) => {
    if (current === generation) show(data);
  });
  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    if (current === generation) show({ terms: [], count: 0 });
  });
}
chrome.tabs.onActivated.addListener(watchDiscussion);
chrome.tabs.onUpdated.addListener((_, change, tab) => {
  if (tab.active && change.status === "complete" && order === "Relevance")
    watchDiscussion();
});
document.addEventListener("visibilitychange", watchDiscussion);
function shell(name) {
  stopDiscussion();
  view = name;
  main.replaceChildren();
  const head = el("header");
  el("strong", "Cuebit", null, head).className = "brand";
  el(
    "button",
    "Open library ↗",
    () => chrome.tabs.create({ url: origin + "/library" }),
    head,
  );
  const nav = el("nav");
  for (const [label, action] of [
    [
      "Use",
      () => {
        list();
        return refresh();
      },
    ],
    ["Add", add],
    ["Settings", settings],
  ]) {
    const b = el("button", label, action, nav);
    b.setAttribute("aria-pressed", String(name === label));
  }
}
let suggestions = [];
async function readMatches() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const ids = tab
    ? await chrome.tabs
        .sendMessage(tab.id, { type: "cube:results" })
        .catch(() => [])
    : [];
  updateMatches(ids || []);
}
function updateMatches(ids) {
  suggestions = ids;
  if (view === "Use")
    main.querySelector("section")?.dispatchEvent(new Event("rerank"));
}
chrome.tabs.onActivated.addListener(() => readMatches());
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!sender.tab || !["cube:changed", "cube:open"].includes(msg.type)) return;
  chrome.tabs
    .query({
      active: true,
      currentWindow: true,
    })
    .then(([current]) => {
      if (current?.id !== sender.tab.id) return;
      if (msg.type === "cube:open" && db) {
        query = lib = "";
        favorites = false;
        list();
        refresh();
      }
      readMatches();
    });
});
function settings() {
  shell("Settings");
  const label = el("label", "");
  label.className = "cubeSwitch";
  const toggle = el("input", "", null, label);
  toggle.type = "checkbox";
  el("span", "Show the suggestion cube on AI sites", null, label);
  chrome.storage.local
    .get("cube")
    .then((v) => (toggle.checked = v.cube !== false));
  toggle.onchange = () => chrome.storage.local.set({ cube: toggle.checked });
  el(
    "p",
    "Matches are calculated on this device. Cuebit doesn’t send your draft to a server.",
  );
  el("button", "Reload extension", () => chrome.runtime.reload());
  el("h3", "Library connection");
  el("button", "Manage devices ↗", () =>
    chrome.tabs.create({ url: origin + "/library?devices=1" }),
  );
  el("p", "Disconnect removes the saved key from this browser only.");
  el("button", "Disconnect", async () => {
    await chrome.storage.local.remove("key");
    order = "Suggested";
    query = lib = "";
    favorites = false;
    draft = { title: "", content: "", lib: "" };
    view = "";
    await start();
  });
}
function picker(container, value, empty) {
  const select = el("select", "", null, container);
  select.setAttribute("aria-label", "Library");
  el("option", empty, null, select).value = "";
  for (const l of db.meta.Libraries)
    el("option", l.name, null, select).value = l.id;
  select.value = value;
  return select;
}
function add() {
  shell("Add");
  const form = el("form");
  const title = el("input", "", null, el("label", "Title", null, form));
  title.required = true;
  title.value = draft.title;
  title.placeholder = "Name your prompt";
  const content = el("textarea", "", null, el("label", "Prompt", null, form));
  content.required = true;
  content.value = draft.content;
  content.placeholder = "Write a prompt. Use {{topic}} for a variable.";
  const select = picker(
    el("label", "Library", null, form),
    draft.lib,
    "No library",
  );
  form.oninput = () => {
    draft = { title: title.value, content: content.value, lib: select.value };
  };
  const status = el("p", "", null, form);
  status.setAttribute("role", "status");
  const save = el("button", "Save private prompt", null, form);
  save.className = "primary";
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    if (!title.value.trim() || !content.value.trim()) {
      status.textContent = "Enter a title and prompt.";
      return;
    }
    save.disabled = true;
    main.querySelector("nav").inert = true;
    form.inert = true;
    try {
      db = await request("prompts", {
        title: title.value,
        content: content.value,
        lib: select.value,
      });
      draft = { title: "", content: "", lib: "" };
      query = lib = "";
      favorites = false;
      list();
    } catch {
      save.disabled = false;
      form.inert = false;
      main.querySelector("nav").inert = false;
      status.textContent = "Couldn’t save. Check your connection and library.";
    }
  };
  title.focus();
}
async function refresh() {
  if (view !== "Use" || !db || refreshing) return;
  refreshing = true;
  const activeKey = key;
  try {
    const updated = await request("library");
    if (activeKey !== key || !db) return;
    if (view === "Use") main.querySelector("[role=status]").textContent = "";
    if (JSON.stringify(db) === JSON.stringify(updated)) return;
    db = updated;
    if (view === "Use") {
      const field = main.querySelector("input"),
        pos = field.selectionStart;
      const focused = document.activeElement === field;
      list(false);
      if (focused) {
        const next = main.querySelector("input");
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    }
  } catch {
    if (view === "Use" && db)
      main.querySelector("[role=status]").textContent =
        "Couldn’t refresh. Check your connection or pairing.";
  } finally {
    refreshing = false;
  }
}
window.addEventListener("focus", () => {
  if (view === "Use") refresh();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});
function list(focus = true) {
  shell("Use");
  readMatches();
  const bar = el("div");
  bar.className = "search";
  const search = el("input", "", null, bar);
  search.type = "search";
  const reload = el(
    "button",
    "↻",
    () => {
      watchDiscussion();
      return refresh();
    },
    bar,
  );
  reload.title = "Refresh prompts";
  reload.setAttribute("aria-label", reload.title);
  search.placeholder = "Search prompts";
  search.value = query;
  if (focus) search.focus();
  if (!db.meta.Libraries.some((l) => l.id === lib)) lib = "";
  const filters = el("header"),
    select = picker(filters, lib, "All libraries");
  select.onchange = () => {
    lib = select.value;
    render();
  };
  el(
    "button",
    favorites ? "★ Favorites" : "☆ Favorites",
    () => {
      favorites = !favorites;
      list();
    },
    filters,
  );
  filters.lastElementChild.setAttribute("aria-pressed", String(favorites));
  const status = el("p");
  status.setAttribute("role", "status");
  const sorting = el("div");
  sorting.className = "sorting";
  const count = el("span", "", null, sorting);
  const label = el("label", "Sort by", null, sorting);
  const sort = el("select", "", null, label);
  for (const name of [
    "Suggested",
    "Relevance",
    "Recent",
    "Last updated",
    "Most used",
    "Title A–Z",
  ])
    el("option", name, null, sort);
  sort.value = order;
  const hint = el("div");
  hint.className = "context";
  let scores = new Map();
  sort.onchange = () => {
    order = sort.value;
    hint.textContent = "";
    watchDiscussion();
    render();
  };
  const results = el("section");
  results.addEventListener("discussion", ({ detail }) => {
    scores = detail ? rankDiscussion(db.prompts, detail.terms) : new Map();
    hint.textContent = !detail
      ? "Checking this chat locally…"
      : !detail.terms.length
        ? "No chat text available. Showing recent prompts."
        : ![...scores.values()].some(Boolean)
          ? "No matches in this chat. Showing recent prompts."
          : detail.count
            ? "Ranked locally using " +
              detail.count +
              " loaded message" +
              (detail.count === 1 ? "" : "s") +
              " in this chat."
            : "Draft only. No conversation messages detected.";
    render();
  });
  watchDiscussion();
  search.oninput = () => {
    query = search.value;
    render();
  };
  results.addEventListener("rerank", render);
  function render() {
    results.replaceChildren();
    const matches =
      order !== "Suggested" || query || lib || favorites
        ? []
        : suggestions.filter((id) => db.prompts.some((p) => p.id === id));
    const position = (p) =>
      matches.includes(p.id) ? matches.indexOf(p.id) : 99;
    if (matches.length) el("h3", "Suggested for this chat", null, results);
    let rest = false;
    const filtered = db.prompts
      .filter(
        (p) =>
          (!lib || p.lib === lib) &&
          (!favorites || p.favorite) &&
          (p.title + p.messages.map((m) => m.content).join(" "))
            .toLowerCase()
            .includes(query.toLowerCase()),
      )
      .sort((a, b) => {
        const recent =
          (b.uses.at(-1) || b.updated) - (a.uses.at(-1) || a.updated);
        switch (order) {
          case "Relevance":
            return (scores.get(b.id) || 0) - (scores.get(a.id) || 0) || recent;
          case "Recent":
            return recent;
          case "Last updated":
            return b.updated - a.updated;
          case "Most used":
            return b.uses.length - a.uses.length || recent;
          case "Title A–Z":
            return a.title.localeCompare(b.title);
          default:
            return position(a) - position(b) || recent;
        }
      });
    count.textContent =
      filtered.length + (filtered.length === 1 ? " prompt" : " prompts");
    const libraries = new Map(db.meta.Libraries.map((l) => [l.id, l.name]));
    for (const p of filtered) {
      if (matches.length && !matches.includes(p.id) && !rest) {
        el("h3", "All other prompts", null, results);
        rest = true;
      }
      const row = el("div", "", null, results);
      row.className = "promptRow";
      const item = el(
        "button",
        (p.favorite ? "★ " : "") + p.title,
        () => detail(p),
        row,
      );
      el("small", p.messages[0].content, null, item);
      el("span", libraries.get(p.lib) || "No library", null, item).className =
        "libraryTag";
      quickCopy(p, row, status);
    }
    if (!results.childElementCount) {
      const empty = el("div", "", null, results);
      empty.className = "empty";
      el(
        "h3",
        db.prompts.length ? "No matching prompts" : "No prompts yet",
        null,
        empty,
      );
      if (!db.prompts.length) el("button", "Add a prompt", add, empty);
      else
        el(
          "button",
          "Clear filters",
          () => {
            lib = query = "";
            favorites = false;
            list();
          },
          empty,
        );
    }
  }
  render();
}
function promptText(p) {
  return p.messages
    .map((m) => (p.messages.length > 1 ? m.role + ": " : "") + m.content)
    .join("\n\n");
}
async function recordUse(p, status) {
  const activeKey = key;
  const next = await request("use", { id: p.id }).catch(() => {
    status.textContent = "Prompt used. Usage count couldn’t sync.";
    return null;
  });
  if (next && key === activeKey) db = next;
}

function quickCopy(p, row, status) {
  const copy = el(
    "button",
    "",
    async () => {
      await navigator.clipboard.writeText(promptText(p));
      copy.classList.add("copied");
      copy.title = "Copied";
      clearTimeout(reset);
      reset = setTimeout(() => {
        copy.classList.remove("copied");
        copy.title = label;
      }, 1500);
      await recordUse(p, status);
    },
    row,
  );
  let reset;
  const label = "Copy " + p.title;
  copy.className = "quickCopy";
  copy.title = label;
  copy.setAttribute("aria-label", label);
  copy.innerHTML =
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"><g><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></g><path d="m5 12 4 4L20 5"/></svg>';
}
function detail(p) {
  shell("Use");
  view = "detail";
  el("button", "‹ Back", () => list());
  el("h3", p.title);
  const text = promptText(p);
  const re = /{{([^{}\n]+)}}/g,
    fields = new Map();
  for (const [, k] of text.matchAll(re))
    if (!fields.has(k)) {
      const x = el("input");
      x.placeholder = k;
      fields.set(k, x);
      x.oninput = () => (preview.textContent = result());
    }
  const result = () => text.replace(re, (m, k) => fields.get(k).value || m);
  const preview = el("pre", text),
    status = el("p"),
    row = el("header");
  el(
    "button",
    "Copy",
    async () => {
      status.textContent = "Copying…";
      await navigator.clipboard.writeText(result());
      status.textContent = "Copied";
      await recordUse(p, status);
    },
    row,
  );
  el(
    "button",
    "Insert into page",
    async () => {
      status.textContent = "Inserting…";
      let inserted = false;
      try {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        const [answer] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          args: [result()],
          func: (value) => {
            const field = document.activeElement;
            if (field.isContentEditable) {
              field.focus();
              return document.execCommand("insertText", false, value);
            }
            if (
              !field.matches(
                "textarea,input[type=text],input:not([type]),input[type=search]",
              ) ||
              field.readOnly ||
              field.disabled
            )
              return false;
            field.setRangeText(
              value,
              field.selectionStart,
              field.selectionEnd,
              "end",
            );
            field.dispatchEvent(
              new InputEvent("input", {
                bubbles: true,
                inputType: "insertText",
                data: value,
              }),
            );
            return true;
          },
        });
        inserted = answer.result;
      } catch {}
      if (!inserted) {
        status.textContent =
          "Focus a text field on a web page first, or use Copy.";
        return;
      }
      await recordUse(p, status);
      if (status.textContent === "Inserting…") status.textContent = "Inserted";
    },
    row,
  );
}
start();
