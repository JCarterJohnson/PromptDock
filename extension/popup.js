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
async function request(path, id) {
  const r = await fetch(origin + "/api/" + path, {
    credentials: "omit",
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
    },
    method: id ? "POST" : "GET",
    body: id ? JSON.stringify({ id }) : undefined,
  });
  if (!r.ok) throw Error("Check your connection or pairing key.");
  return r.json();
}
async function start() {
  main.replaceChildren();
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
  el("h3", "Connect Cuebit").className = "brand";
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
function list() {
  main.replaceChildren();
  const row = el("header");
  el("strong", "Cuebit", null, row).className = "brand";
  el(
    "button",
    "Library ↗",
    () => chrome.tabs.create({ url: origin + "/library" }),
    row,
  );
  el(
    "button",
    "Disconnect",
    async () => {
      await chrome.storage.local.remove("key");
      start();
    },
    row,
  );
  const search = el("input");
  search.placeholder = "Search prompts";
  search.value = query;
  search.focus();
  const filters = el("header"),
    select = el("select", "", null, filters);
  el("option", "All libraries", null, select).value = "";
  for (const l of db.meta?.Libraries || [])
    el("option", l.name, null, select).value = l.id;
  select.value = lib;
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
  const results = el("section");
  search.oninput = () => {
    query = search.value;
    render();
  };
  function render() {
    results.replaceChildren();
    for (const p of db.prompts
      .filter(
        (p) =>
          (!lib || p.lib === lib) &&
          (!favorites || p.favorite) &&
          (p.title + p.messages.map((m) => m.content).join(" "))
            .toLowerCase()
            .includes(query.toLowerCase()),
      )
      .sort(
        (a, b) => (b.uses.at(-1) || b.updated) - (a.uses.at(-1) || a.updated),
      )) {
      const item = el(
        "button",
        (p.favorite ? "★ " : "") + p.title,
        () => detail(p),
        results,
      );
      el("small", p.messages[0].content, null, item);
    }
    if (!results.childElementCount)
      el(
        "p",
        db.prompts.length
          ? "No matches"
          : "Create your first prompt in Library.",
        null,
        results,
      );
  }
  render();
}
function detail(p) {
  main.replaceChildren();
  el("button", "‹ Back", list);
  el("h3", p.title);
  const text = p.messages
    .map((m) => (p.messages.length > 1 ? m.role + ": " : "") + m.content)
    .join("\n\n");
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
  async function done() {
    db = await request("use", p.id).catch(() => {
      status.textContent = "Prompt used. Usage count couldn’t sync.";
      return db;
    });
  }
  el(
    "button",
    "Copy",
    async () => {
      status.textContent = "Copying…";
      await navigator.clipboard.writeText(result());
      status.textContent = "Copied";
      await done();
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
      await done();
      window.close();
    },
    row,
  );
}
start();
