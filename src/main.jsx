import {SupportDialogs,SupportSettings,Patron,Promote,TipReminder} from "./Support.jsx";
import { prompts } from "./catalog.js";
import { guides } from "./guides.js";
import React, { useState as state, useEffect as effect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  FileText,
  Star,
  Share,
  Monitor,
  Cpu,
  Tag,
  ChartNoAxesColumn,
  Check,
  Copy,
  Settings,
  Plus,
  Menu,
  Folder,
  RefreshCw,
  Upload,
  X,
  Trash2,
  Pencil,
  Pin,
  ChevronUp,
  ChevronDown,
  Eye,
  Download,
  History,
  Braces,
  Search,
  ArrowUpRight,
  Link,
} from "lucide-react";
import "./style.css";
import { Resource, Guide, Site, Cover, Downloads, Directory, Rating } from "./Site";
import { categories } from "./categories";
import { Globe, Info } from "lucide-react";
const website = "https://getcuebit.com";
const uid = () => crypto.randomUUID(),
  now = () => Date.now();
const groups = ["Libraries", "Platforms", "Providers & models", "Tags"];
const initial = {
  Libraries: [],
  Platforms: ["ChatGPT", "Claude"].map((name) => ({ name, id: name })),
  "Providers & models": [],
  Tags: [],
};
const pages = [
  "All prompts",
  "Favorites",
  "Published",
  ...groups,
  "Analytics",
  "Templates",
  "Settings",
];
const icons = [
  FileText,
  Star,
  Share,
  Layers,
  Monitor,
  Cpu,
  Tag,
  ChartNoAxesColumn,
  Copy,
  Settings,
];
const msg = (content = "", role = "User") => ({ role, content });
const fresh = (lib, title = "", content = "") => ({
  id: uid(),
  lib,
  title,
  messages: [msg(content)],
  tags: [],
  uses: [],
  history: [],
});
const templates = [
  [
    "Writing",
    "Refine a draft",
    "Edit {{draft}} for {{audience}}. Preserve the facts and my voice. Explain the three most useful edits.",
  ],
  [
    "Work",
    "Meeting follow-up",
    "Turn {{notes}} into decisions, open questions and action items. Include owners and dates only where stated.",
  ],
  [
    "Study",
    "Practice quiz",
    "Quiz me on {{topic}} at {{level}}. Ask one question at a time and use my answer to choose the next one.",
  ],
  [
    "Development",
    "Review a change",
    "Review {{diff}} for correctness. Identify concrete failure cases, then suggest a minimal test for each.",
  ],
];
const matches = (s, q) => s.toLowerCase().includes(q.trim().toLowerCase());
const date = (t) =>
  new Date(t).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
async function api(path = "library", body, account) {
  const r = await fetch("/api/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      ...(account ? { "X-PromptDock-Account": account } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) return { login: true, ...(await r.json()) };
  if (!r.ok)
    throw Error(
      r.status === 404 ? "This prompt is unavailable." : await r.text(),
    );
  return r.json();
}
function download(data, name, type = "application/json") {
  const url = URL.createObjectURL(
    new Blob(
      [typeof data === "string" ? data : JSON.stringify(data, null, 2)],
      { type },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function Button({ icon: I, label, ...props }) {
  return (
    <button type="button" title={label} aria-label={label} {...props}>
      <I />
    </button>
  );
}
function Modal({ title, close, children }) {
  const ref = useRef();
  effect(() => {
    ref.current.showModal();
    ref.current.querySelector("input")?.focus();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <header>
        <h2>{title}</h2>
        <Button icon={X} label="Close" onClick={close} />
      </header>
      {children}
    </dialog>
  );
}
function Stats({ list }) {
  const n = list.filter((p) => p.uses.length).length;
  return (
    <dl className="stats">
      <div>
        <dt>Total prompts</dt>
        <dd>{list.length}</dd>
      </div>
      <div>
        <dt>Prompts used</dt>
        <dd>{n}</dd>
      </div>
      <div>
        <dt>Reuse rate</dt>
        <dd>{list.length ? Math.round((100 * n) / list.length) : 0}%</dd>
      </div>
    </dl>
  );
}
function Tabs({ items, value, set }) {
  return (
    <div className="tabs">
      {items.map((i) => (
        <button
          key={i}
          aria-pressed={value === i}
          className={value === i ? "active" : ""}
          onClick={() => set(i)}
        >
          {i}
        </button>
      ))}
    </div>
  );
}
function Finder({ q, setQ, children, className = "" }) {
  return (
    <div className={`row finder ${className}`}>
      <Search />
      <input
        type="search"
        placeholder={className === "promptFinder" ? "Search prompts" : "Search"}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      {children}
    </div>
  );
}
function promptText(p) {
  return p.messages
    .map((m) => (p.messages.length > 1 ? m.role + ": " : "") + m.content)
    .join("\n\n");
}

function PromptCopy({ p, use, text, quick = false }) {
  const [copying, setCopying] = state(false),
    [copied, mark] = state(false);
  effect(() => {
    if (!copied) return;
    const id = setTimeout(() => mark(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);
  async function copy() {
    setCopying(true);
    try {
      await navigator.clipboard.writeText(text ?? promptText(p));
      mark(true);
      await use?.(p);
    } catch {
      alert("Couldn’t copy the prompt. Select the text and copy it manually.");
    } finally {
      setCopying(false);
    }
  }
  if (quick)
    return (
      <Button
        icon={copied ? Check : Copy}
        className="quickCopy"
        label={copied ? "Copied" : "Copy " + p.title}
        disabled={copying}
        onClick={copy}
      />
    );
  return (
    <button className="primary" disabled={copying} onClick={copy}>
      <Copy />
      {copying ? "Copying…" : copied ? "Copied" : "Copy prompt"}
    </button>
  );
}

const variablePattern = /{{([^{}\n]+)}}/g;
function substitute(text, values) {
  return text.replace(variablePattern, (match, k) => values[k] || match);
}
function Reader({ p, use, extra, draft }) {
  const local = state({});
  const [values, set] = draft ?? local;
  const text = promptText(p);

  const keys = [
    ...new Set(Array.from(text.matchAll(variablePattern), (m) => m[1])),
  ];
  const result = substitute(text, values);
  return (
    <>
      {keys.map((k) => (
        <label key={k}>
          {k}
          <textarea
            rows="2"
            value={values[k] || ""}
            onChange={(e) => {
              set({ ...values, [k]: e.target.value });
            }}
          />
        </label>
      ))}
      <pre>{result}</pre>
      {p.notes && <p>{p.notes}</p>}
      <footer>
        {extra}
        <PromptCopy p={p} use={use} text={result} />
      </footer>
    </>
  );
}
function Editor({ db, add, p, meta, existing, save, close, remove, preview }) {
  const [d, set] = state(p),
    [history, toggle] = state(false),
    [saving, setSaving] = state(false);
  const patch = (o) => set({ ...d, ...o });
  const change = (i, o) =>
    patch({
      messages: d.messages.map((m, j) => (i === j ? { ...m, ...o } : m)),
    });
  return (
    <Modal title={existing ? "Edit prompt" : "New prompt"} close={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (d.title.trim() && d.messages.every((m) => m.content.trim())) {
            setSaving(true);
            try {
              await save(d, e.nativeEvent.submitter?.value === "promote");
            } finally {
              setSaving(false);
            }
          } else alert("Enter a title and a message.");
        }}
      >
        <div className="row">
          <input
            required
            autoFocus
            placeholder="Title"
            aria-label="Title"
            value={d.title}
            onChange={(e) => patch({ title: e.target.value })}
          />
          <Button
            icon={Star}
            className={d.favorite ? "star" : ""}
            label="Favorite"
            onClick={() => patch({ favorite: !d.favorite })}
          />
          <Button icon={Eye} label="Preview" onClick={() => preview(d)} />
          <Button
            icon={Download}
            label="Export JSON"
            onClick={() => download(d, "prompt.json")}
          />
          {existing && (
            <>
              <Button
                icon={History}
                label="History"
                onClick={() => toggle(!history)}
              />
              <Button icon={Trash2} label="Delete" onClick={remove} />
            </>
          )}
        </div>
        {history && (
          <section>
            <h3>Version history</h3>
            {!d.history.length && "No previous versions."}
            {d.history.map((v, i) => (
              <details key={i}>
                <summary>
                  {date(v.updated)} · {v.title}
                </summary>
                <pre>{v.messages.map((m) => m.content).join("\n")}</pre>
                <button
                  type="button"
                  onClick={() => {
                    patch({ ...v, share: d.share, community: d.community });
                    toggle(false);
                  }}
                >
                  Restore to editor
                </button>
              </details>
            ))}
          </section>
        )}
        {d.messages.map((m, i) => (
          <section key={i}>
            <div className="row">
              <select
                aria-label="Role"
                value={m.role}
                onChange={(e) => change(i, { role: e.target.value })}
              >
                {["User", "System", "Assistant", "Developer"].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  let t = document.getElementById("m" + i),
                    a = t.selectionStart,
                    b = t.selectionEnd,
                    k = t.value.slice(a, b) || prompt("Variable name");
                  if (k)
                    change(i, {
                      content:
                        t.value.slice(0, a) +
                        "{{" +
                        k +
                        "}}" +
                        t.value.slice(b),
                    });
                }}
              >
                <Braces />
                Variable
              </button>
              <button
                type="button"
                title="Copy an optimization request to paste into your AI app"
                onClick={async () => {
                  await navigator.clipboard.writeText(
                    "Improve this prompt for clarity and specificity. Preserve its intent and all {{variables}}. Return only the revised prompt.\n\n" +
                      m.content,
                  );
                  alert(
                    "Optimization request copied. Paste it into ChatGPT or Claude.",
                  );
                }}
              >
                Optimize
              </button>
              {d.messages.length > 1 && (
                <Button
                  icon={X}
                  label="Remove message"
                  onClick={() =>
                    patch({ messages: d.messages.filter((_, j) => j !== i) })
                  }
                />
              )}
            </div>
            <textarea
              id={"m" + i}
              required
              rows={6}
              placeholder="Write your prompt…"
              value={m.content}
              onChange={(e) => change(i, { content: e.target.value })}
            />
          </section>
        ))}
        <button
          type="button"
          onClick={() => patch({ messages: [...d.messages, msg()] })}
        >
          <Plus />
          Message
        </button>
        <div className="fields">
          {["lib", "platform", "model"].map((k, i) => (
            <label key={k}>
              {["Library", "Platform", "Provider & model"][i]}
              <select
                value={d[k] || ""}
                onChange={async (e) => {
                  const v = e.target.value;
                  if (v !== "new") patch({ [k]: v });
                  else {
                    const id = await add(groups[i]);
                    if (id) patch({ [k]: id });
                  }
                }}
              >
                <option value="">None</option>
                <option value="new">
                  {["New library…", "New platform…", "New model…"][i]}
                </option>
                {meta[groups[i]].map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {
          <div className="row wrap">
            <button
              type="button"
              onClick={async () => {
                const id = await add("Tags");
                if (id) patch({ tags: [...d.tags, id] });
              }}
            >
              <Plus />
              Tag
            </button>
            {meta.Tags.map((t) => (
              <button
                key={t.id}
                type="button"
                className={d.tags.includes(t.id) ? "active" : ""}
                onClick={() =>
                  patch({
                    tags: d.tags.includes(t.id)
                      ? d.tags.filter((x) => x !== t.id)
                      : [...d.tags, t.id],
                  })
                }
              >
                {t.name}
              </button>
            ))}
          </div>
        }
        <label>
          Notes
          <textarea
            rows="2"
            value={d.notes || ""}
            onChange={(e) => patch({ notes: e.target.value })}
          />
        </label>
        <label>
          Visibility
          <select
            value={d.community ? "community" : d.share ? "link" : "private"}
            onChange={(e) => {
              const mode = e.target.value;
              patch({
                share: mode === "private" ? "" : d.share || uid(),
                community: mode === "community" ? d.community || "Other" : "",
              });
            }}
          >
            <option value="private">Private</option>
            <option value="link">Link only</option>
            <option value="community">Community</option>
          </select>
        </label>
        {d.community && (
          <label>
            Category
            <select
              value={d.community}
              onChange={(e) => patch({ community: e.target.value })}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
        <small>
          {d.community
            ? "Anyone can find and copy the title and messages. Members can rate this prompt. Notes stay private."
            : d.share
              ? "Anyone with the link can read the title and messages. This prompt stays out of Community."
              : "Only you can read this prompt. Saving as private revokes any existing link."}
        </small>
        <footer>
          <button type="button" onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={saving}>
            {saving ? "Saving…" : "Save prompt"}
          </button>
          <Promote db={db} prompt={d} publishing disabled={saving} />
        </footer>
      </form>
    </Modal>
  );
}
function Manage({ group, meta, list, update, open, q, setQ }) {
  const rows = meta[group],
    lib = group === groups[0];
  function swap(i, j) {
    const a = [...rows];
    [a[i], a[j]] = [a[j], a[i]];
    update(a);
  }
  return (
    <>
      <Finder q={q} setQ={setQ} />
      {rows.map(
        (item, i) =>
          matches(item.name, q) && (
            <article key={item.id} className="row wrap">
              <button className="grow" onClick={() => open(item)}>
                {item.name}{" "}
                <small>
                  {
                    list.filter((p) =>
                      [p.lib, p.model, p.platform, ...p.tags].includes(item.id),
                    ).length
                  }
                </small>
              </button>
              {lib && (
                <>
                  <Button
                    label="Pin to sidebar"
                    icon={Pin}
                    className={!item.hidden ? "active" : ""}
                    onClick={() =>
                      update(
                        rows.map((x) =>
                          x === item ? { ...x, hidden: !x.hidden } : x,
                        ),
                      )
                    }
                  />
                  <Button
                    icon={ChevronUp}
                    label="Move up"
                    disabled={!i}
                    onClick={() => swap(i, i - 1)}
                  />
                  <Button
                    icon={ChevronDown}
                    label="Move down"
                    disabled={i === rows.length - 1}
                    onClick={() => swap(i, i + 1)}
                  />
                </>
              )}
              <Button
                icon={Pencil}
                label="Rename"
                onClick={() => {
                  const name = prompt("Name", item.name)?.trim();
                  if (name)
                    update(rows.map((x) => (x === item ? { ...x, name } : x)));
                }}
              />
              <Button
                icon={Trash2}
                label="Delete"
                onClick={() =>
                  confirm(
                    "Remove " +
                      item.name +
                      "? Its prompts will stay in All prompts.",
                  ) && update(rows.filter((x) => x !== item))
                }
              />
            </article>
          ),
      )}
      {!rows.length && (
        <p>
          {group === "Providers & models"
            ? "Add a label like “Anthropic · Claude Sonnet” to organize prompts by model. Select it in the prompt editor, then click it here to see matching prompts. No API key or model credits needed."
            : "No entries yet."}
        </p>
      )}
    </>
  );
}
function Analytics({ list }) {
  const [period, set] = state("7 days"),
    [start, a] = state(""),
    [end, b] = state("");
  const custom = period === "Custom",
    from = custom
      ? start
        ? +new Date(start + "T00:00")
        : 0
      : now() - parseInt(period) * 86400000,
    to = custom && end ? +new Date(end + "T23:59:59.999") : now();
  const ranked = list
    .map((p) => ({ ...p, uses: p.uses.filter((t) => t >= from && t <= to) }))
    .sort((a, b) => b.uses.length - a.uses.length);
  return (
    <>
      <Stats list={ranked} />
      <Tabs
        items={["7 days", "30 days", "90 days", "Custom"]}
        value={period}
        set={set}
      />
      {custom && (
        <div className="row">
          <input
            type="date"
            value={start}
            onChange={(e) => a(e.target.value)}
          />
          <input type="date" value={end} onChange={(e) => b(e.target.value)} />
        </div>
      )}
      <h3>{ranked.flatMap((p) => p.uses).length} uses</h3>
      {ranked
        .filter((p) => p.uses.length)
        .map((p) => (
          <article key={p.id}>
            {p.title} · {p.uses.length}
            <progress value={p.uses.length} max={ranked[0].uses.length} />
          </article>
        ))}
    </>
  );
}
function ShareLink({ url }) {
  const [copied, mark] = state(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(url);
        mark(true);
        setTimeout(() => mark(false), 2000);
      }}
    >
      <Link />
      {copied ? "Copied" : "Copy public link"}
    </button>
  );
}
function SignIn({ client }) {
  const ref = useRef();
  const [error, fail] = state(false);
  effect(() => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = () => {
      window.google.accounts.id.initialize({
        client_id: client,
        ux_mode: "redirect",
        login_uri: location.origin + "/login",
        auto_select: false,
      });
      window.google.accounts.id.renderButton(ref.current, {
        theme: "filled_black",
        size: "large",
        shape: "rectangular",
        width: 260,
        text: "continue_with",
      });
    };
    script.onerror = () => fail(true);
    document.head.appendChild(script);
    return () => script.remove();
  }, [client]);
  return (
    <div className="signin">
      <img src="/cuebit.svg?cube" alt="" />
      <h1>Cuebit</h1>
      <p>
        {new URLSearchParams(location.search).get("invite") === "required"
          ? "This account doesn’t have access. Try another Google account or contact support@getcuebit.com."
          : "Continue with Google to create or open your private prompt library."}
      </p>
      <div ref={ref} />
      <p><a href="/privacy">Privacy policy</a></p>
      {error && (
        <button onClick={() => location.reload()}>Retry Google sign-in</button>
      )}
    </div>
  );
}
function Invitations({ db }) {
  const [people, list] = state([]),
    [address, edit] = state(""),
    [busy, wait] = state(false),
    [notice, notify] = state("");
  effect(() => {
    let active = true;
    api("invitations")
      .then((result) => {
        if (active && result.people) list(result.people);
      })
      .catch((e) => {
        if (active) notify(e.message);
      });
    return () => {
      active = false;
    };
  }, [db]);
  async function change(action, { email, id }) {
    if (
      action === "suspend" &&
      !confirm(
        "Suspend " +
          email +
          "? This signs them out, disconnects their devices and pauses public links. Their library is preserved.",
      )
    )
      return;
    wait(action);
    notify(
      action === "resend"
        ? "Resending invitation…"
        : action === "invite"
          ? ""
          : "Updating access…",
    );
    try {
      const result = await api(
        "invitations",
        { action, email, id },
        db.account,
      );
      if (result.login) {
        location.reload();
        return;
      }
      list(result.people);
      if (action === "invite" || action === "resend") {
        if (action === "invite") edit("");
        notify(
          result.sent
            ? "Invitation sent to " + email.trim().toLowerCase() + "."
            : "Email delivery wasn’t confirmed. Use Resend or Copy invite below.",
        );
      } else
        notify(
          {
            cancel: "Invitation canceled.",
            suspend: "Access suspended.",
            restore:
              "Access restored. They can sign in again and reconnect devices.",
          }[action],
        );
    } catch (e) {
      notify(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="invites">
      <h3>Invitations</h3>
      <p>
        Anyone can join with Google. Send an optional email invitation or manage existing members below. Canceling an invitation doesn’t block sign-up.
      </p>
      <form
        className="row wrap"
        onSubmit={(e) => {
          e.preventDefault();
          change("invite", { email: address });
        }}
      >
        <input
          aria-label="Google account email"
          placeholder="Google account email"
          type="email"
          autoComplete="off"
          maxLength={254}
          value={address}
          required
          onChange={(e) => edit(e.target.value)}
        />
        <button disabled={!!busy} className="primary">
          <Plus />
          {busy === "invite" ? "Sending…" : "Send invite"}
        </button>
      </form>
      <p role="status">{notice}</p>
      {people.map((person) => {
        const { email, status } = person;
        const message =
          "You’re invited to Cuebit. Open " +
          website +
          "/library and sign in with " +
          email +
          " using Google to start your private prompt library.";
        return (
          <article className="row wrap" key={person.id || email}>
            <div className="person">
              {email}
              <small>
                {
                  {
                    pending: "Invited",
                    member: "Active",
                    suspended: "Suspended",
                  }[status]
                }
              </small>
            </div>
            {status === "pending" ? (
              <>
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(message);
                    notify("Invitation copied.");
                  }}
                >
                  <Copy />
                  Copy invite
                </button>
                <button
                  disabled={!!busy}
                  onClick={() => change("resend", person)}
                >
                  Resend
                </button>
                <button
                  disabled={!!busy}
                  onClick={() => change("cancel", person)}
                >
                  Cancel invite
                </button>
              </>
            ) : (
              <button
                disabled={!!busy}
                onClick={() =>
                  change(status === "member" ? "suspend" : "restore", person)
                }
              >
                {status === "member" ? "Suspend" : "Restore"}
              </button>
            )}
          </article>
        );
      })}
    </section>
  );
}
function Devices({ db, refresh }) {
  const heading = useRef();
  const [help, showHelp] = state(null);
  effect(() => {
    if (new URLSearchParams(location.search).has("devices") || new URLSearchParams(location.search).has("receipt")) {
      heading.current.scrollIntoView();
      history.replaceState(null, "", "/library");
    }
  }, []);
  const [key, set] = state(null),
    [connecting, connect] = state("");
  async function change(device, action) {
    if (action === "revoke" && !confirm("Disconnect " + device + "?")) return;
    connect(device);
    try {
      const result = await api("device", { device, action }, db.account);
      if (result.secret) set({ device, secret: result.secret });
      await refresh();
    } catch (e) {
      alert(e.message);
    } finally {
      connect("");
    }
  }
  return (
    <>
      <h3 ref={heading}>Downloads &amp; devices</h3>
      {["Mac", "Chrome", "Comet"].map((device) => {
        const on = db.devices.includes(device);
        return (
          <article className="row wrap" key={device}>
            <div className="device row wrap">
              <strong>
                {device === "Mac" ? "Mac menu bar app" : device + " extension"}
              </strong>
              <Button
                icon={Info}
                label={device + " setup instructions"}
                onClick={() => showHelp(device)}
              />
              <span>{on ? "Connected" : "Not connected"}</span>
            </div>
            <a
              className="clientDownload"
              href={
                "/api/downloads/" + (device === "Comet" ? "Chrome" : device)
              }
              download={"Cuebit-" + device + ".zip"}
            >
              <Download />
              Download ZIP
            </a>
            <button
              disabled={!!connecting}
              onClick={() => change(device, on ? "revoke" : "connect")}
            >
              {connecting === device
                ? on
                  ? "Disconnecting…"
                  : "Pairing…"
                : on
                  ? "Disconnect"
                  : "Pair"}
            </button>
          </article>
        );
      })}
      {help && (
        <Modal title={help + " setup"} close={() => showHelp(null)}>
          {help === "Mac" ? (
            <>
              <p>
                Requires Apple silicon and macOS 14 or later. Unzip Cuebit and
                move it to Applications. macOS may block this locally signed
                build because it isn’t notarized.
              </p>
              <p>
                Choose Pair next to Mac and copy the key. Open the Cuebit menu
                bar panel and choose Paste pairing key from the menu.
              </p>
              <p>
                To get a glowing cube when a chat draft matches a prompt, open
                Desktop suggestions in the Mac panel and choose Turn On. Allow
                Cuebit under System Settings → Privacy &amp; Security → Accessibility.
                Matching runs locally and is off by default.
              </p>
            </>
          ) : (
            <>
              <p>
                Chrome and Comet use the same extension. Unzip the download,
                open {help.toLowerCase()}://extensions and enable Developer
                mode. Choose Load unpacked and select the folder containing
                manifest.json.
              </p>
              <p>
                Pair each browser separately. Choose Pair next to {help}, copy
                the key, then open Cuebit in {help}, paste the key and select
                Connect.
              </p>
            </>
          )}
        </Modal>
      )}
      {key && (
        <Modal title={"Pair " + key.device} close={() => set(null)}>
          <p>
            Copy this private key now.{" "}
            {key.device === "Mac"
              ? "Open the menu bar panel and choose Paste pairing key in the menu."
              : "Open Cuebit in " +
                key.device +
                ", paste the key and choose Connect."}
          </p>
          <input readOnly type="password" value={key.secret} />
          <button
            onClick={async () => {
              await navigator.clipboard.writeText(key.secret);
              set(null);
            }}
          >
            Copy pairing key
          </button>
        </Modal>
      )}
    </>
  );
}
function App() {
  const query = new URLSearchParams(location.search);
  if (
    query.get("share") ||
    location.pathname === "/library" ||
    query.has("invite")
  )
    return <LibraryApp />;
  const page = [...prompts, ...guides].find(p => p.path === location.pathname);
  if (page) return <Resource page={page} api={api} />;
  if (location.pathname === "/community") return <Directory api={api} />;
  if (location.pathname === "/downloads") return <Downloads />;
  if (location.pathname === "/prompt-library") return <Guide />;
  return <Cover />;
}
function LibraryApp() {
  const [db, setDB] = state(),
    [error, fail] = state("");
  const share = new URLSearchParams(location.search).get("share");
  effect(() => {
    async function load() {
      try {
        const data = await api(
          share ? "public?id=" + encodeURIComponent(share) : "library",
        );
        if (!share) {
          const query = new URLSearchParams(location.search);
          const dest = query.get("return")
            ? "/?share=" + encodeURIComponent(query.get("return"))
            : query.has("devices")
              ? "/library?devices=1"
              : "";
          if (data.login) {
            if (dest) sessionStorage.setItem("cuebitNext", dest);
          } else {
            const next = dest || sessionStorage.getItem("cuebitNext");
            sessionStorage.removeItem("cuebitNext");
            if (
              next &&
              (next.startsWith("/?share=") || next === "/library?devices=1") &&
              next !== location.pathname + location.search
            ) {
              location.replace(next);
              return;
            }
          }
        }
        setDB((old) =>
          old?.account === data.account && old?.rev > data.rev ? old : data,
        );
        fail("");
      } catch (e) {
        fail(e.message);
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, [share]);
  if (error)
    return (
      <Site>
        <div className="directory">
          {error} <button onClick={() => location.reload()}>Reload</button>
        </div>
      </Site>
    );
  if (!db)
    return (
      <main role="status" className="loading">
        Opening Cuebit…
        <div aria-hidden="true" />
        <div aria-hidden="true" />
        <div aria-hidden="true" />
      </main>
    );
  if (share)
    return (
      <Site>
        <div className="public">
          <h1>{db.title}</h1>
          {db.category && <Rating p={db} id={share} api={api} set={setDB} />}
          <Reader p={db} />
        </div>
      </Site>
    );
  if (db.login)
    return (
      <Site>
        <SignIn client={db.client} />
      </Site>
    );
  return <Workspace key={db.account} db={db} setDB={setDB} />;
}
function PromptBrowser({
  db, open,
  results,
  name,
  saveStar,
  onEdit,
  onCopy,
  publish,
  exportPage,
}) {
  const [selected, select] = state(null);
  const current = results.find((p) => p.id === selected) || results[0];
  const [draft, setDraft] = state(null);
  if (!current) return null;
  const values = draft?.id === current.id ? draft.values : {};
  const filled = substitute(promptText(current), values);
  return (
    <div className="browser">
      <div className="cueList">
        {results.map((p) => (
          <div key={p.id} className="cueRow">
            <button aria-pressed={p === current} onClick={() => select(p.id)}>
              <span>{p.title}</span>
              {p.favorite && <Star fill="currentColor" />}
              <small>{p.messages[0].content}</small>
              {name(p.lib) && <small className="libraryLabel">{name(p.lib)}</small>}
            </button>
            <PromptCopy
              quick
              p={p}
              use={onCopy}
              text={p === current ? filled : undefined}
            />
          </div>
        ))}
      </div>
      <section className="reading" key={current.id}>
        <div className="row wrap tools">
          {name(current.lib) && (
            <span className="row">
              <Folder />
              {name(current.lib)}
            </span>
          )}
          <Button
            icon={Star}
            label="Favorite"
            className={current.favorite ? "star" : ""}
            onClick={() => saveStar(current)}
          />
          <button onClick={() => onEdit(current)}>
            <Pencil />
            Edit
          </button>
        </div>
        <div className="paper">
          <div className="row promptHeading">
            <h2>{current.title}</h2>
            {current.community && <Promote db={db} prompt={current} open={open} />}
            <PromptCopy quick p={current} use={onCopy} text={filled} />
          </div>
          <small>
            {[
              current.community
                ? "Community · " + current.community
                : current.share && "Link only",
              ...[current.platform, current.model, ...current.tags].map(name),
              date(current.updated),
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          <Reader
            draft={[values, (values) => setDraft({ id: current.id, values })]}

            p={current}
            use={onCopy}
            extra={
              current.share && (
                <>
                  <ShareLink url={publish(current)} />
                  <Button
                    icon={Share}
                    label="Export published HTML"
                    onClick={() => exportPage(current)}
                  />
                </>
              )
            }
          />
        </div>
      </section>
    </div>
  );
}
function DeleteAccount({ db, close }) {
  const [confirming, confirmStep] = state(false);
  const [email, setEmail] = state("");
  const [busy, setBusy] = state(false);
  const [error, setError] = state("");
  const matchesEmail = email.trim().toLowerCase() === db.email;
  async function remove() {
    if (!matchesEmail || busy) return;
    setBusy(true);
    try {
      const result = await api("delete-account", { email: email.trim().toLowerCase() }, db.account);
      if (result.login) return location.reload();
      if (!result.deleted) throw Error("Could not confirm account deletion.");
      location.replace("/");
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <Modal key={String(confirming)} title={confirming ? "Confirm permanent deletion" : "Delete Cuebit account?"}
      close={busy ? () => {} : close}>
      {confirming ? (
        <>
          <p>This cannot be undone. Your Google account stays active.</p>
          <label>Type <strong>{db.email}</strong> to confirm
            <input type="email" autoComplete="off" value={email} onChange={e => setEmail(e.target.value)} />
          </label>
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        <>
          <p>You’ll lose your prompts, libraries, history, public posts, ratings and Patron status. Shared links and promotions will stop, and paired devices will disconnect.</p>
          <p>Export your library first if you want a copy. Stripe keeps its own payment records.</p>
        </>
      )}
      <footer>
        <button disabled={busy} onClick={close}>Cancel</button>
        {confirming ? (
          <button className="deleteAccount" disabled={!matchesEmail || busy} onClick={remove}>
            {busy ? "Deleting…" : "Permanently delete account"}
          </button>
        ) : (
          <button className="deleteAccount" onClick={() => confirmStep(true)}>Continue to deletion</button>
        )}
      </footer>
    </Modal>
  );
}
function Workspace({ db, setDB }) {
  const [deleting, setDeleting] = state(false);
  const [offer,open]=state(null);
  const [page, go] = state(
      new URLSearchParams(location.search).has("devices") || new URLSearchParams(location.search).has("receipt")
        ? "Settings"
        : "All prompts",
    ),
    [q, setQ] = state(""),
    [sort, setSort] = state("Recently updated"),
    [drawer, show] = state(false),
    [edit, setEdit] = state(),
    [view, see] = state(),
    [filter, filterBy] = state(""),
    [fav, only] = state(false),
    [category, choose] = state(""),
    [sync, syncing] = state("");
  const file = useRef();
  function navigate(x) {
    go(x);
    setQ("");
    filterBy("");
    only(false);
    show(false);
  }
  const list = db.prompts,
    meta = db.meta || initial,
    libs = meta.Libraries,
    lib = libs.find((l) => l.id === page),
    group = groups.includes(page),
    home = page === pages[0];
  const names = Object.values(meta).flat(),
    name = (id) => names.find((x) => x.id === id)?.name;
  const create = () => setEdit(fresh(lib?.id || ""));
  async function commit(prompts, metadata = meta, path = "library", body) {
    syncing(path === "use" ? "Syncing usage…" : "Saving…");
    try {
      const next = await api(
        path,
        body || { rev: db.rev, prompts, meta: metadata },
        db.account,
      );
      setDB(next);
      return next;
    } catch (e) {
      alert(e.message);
      setDB(await api());
      return false;
    } finally {
      syncing("");
    }
  }
  async function add(g) {
    const n = prompt(
      g === "Providers & models"
        ? "Provider and model name"
        : "New " + g.toLowerCase().replace(/ies$/, "y").replace(/s$/, ""),
    )?.trim();
    const id = uid();
    if (
      n &&
      (await commit(list, { ...meta, [g]: [...meta[g], { name: n, id }] }))
    )
      return id;
  }
  async function save(d, promote) {
    const old = list.find((p) => p.id === d.id);
    let history = [];
    if (old) {
      const {
        history: prior,
        uses,
        share,
        community,
        listedAt,
        favorite,
        id,
        ...version
      } = old;
      history = [version, ...prior];
    }
    const next = {
      ...d,
      history,
      uses: old?.uses || [],
      updated: now(),
      created: old?.created || now(),
    };
    const saved = await commit([next, ...list.filter((p) => p !== old)]);
    if (saved) {
      if (promote && next.community) open(saved.prompts.find(p => p.id === next.id));
      setEdit(null);
      if (next.share && !old?.share) navigate("Published");
      else if (home) {
        navigate("All prompts");
        setSort("Recently updated");
      }
      else navigate(next.lib || "All prompts");
    }
  }
  async function importFile(f) {
    if (!f) return;
    try {
      const obj = JSON.parse(await f.text()),
        arr = Array.isArray(obj) ? obj : obj.prompts || [obj];
      const metadata = structuredClone(meta);
      if (obj.meta)
        for (const g of groups)
          for (const row of obj.meta[g])
            if (!metadata[g].some((x) => x.id === row.id))
              metadata[g].push(row);
      const items = arr.map((p) => {
        const messages = (p.messages || [msg(p.content || p.prompt)]).map(
          (m) => {
            if (typeof m.content !== "string" || !m.content)
              throw Error("Expected message content");
            return msg(m.content, m.role);
          },
        );
        if (typeof p.title !== "string" || !messages.length)
          throw Error("Expected a title and messages");
        return {
          ...fresh(""),
          ...p,
          id: uid(),
          messages,
          share: "",
          community: "",
          updated: now(),
          created: p.created || now(),
        };
      });
      if (await commit([...items, ...list], metadata)) navigate("All prompts");
    } catch (e) {
      alert("Cannot import. " + e.message);
    }
  }
  const row = (x, I) => (
    <button
      key={x}
      aria-current={page === x ? "page" : undefined}
      className={page === x ? "active" : ""}
      onClick={() => navigate(x)}
    >
      {typeof I === "string" ? <span>{I}</span> : <I />}
      {(typeof I === "string" ? name(x)?.slice(I.length).trim() : name(x)) ?? x}
    </button>
  );
  const saveStar = (p) =>
    commit(list.map((x) => (x === p ? { ...p, favorite: !p.favorite } : x)));
  const onCopy = (p) => commit(null, null, "use", { id: p.id });
  const compare = {
    "Recently updated": (a, b) => b.updated - a.updated,
    "Recently used": (a, b) => (b.uses.at(-1) || 0) - (a.uses.at(-1) || 0),
    "Newest first": (a, b) => b.created - a.created,
    "Oldest first": (a, b) => a.created - b.created,
    "Most used": (a, b) => b.uses.length - a.uses.length,
    "Title A–Z": (a, b) => a.title.localeCompare(b.title),
    Library: (a, b) => (name(a.lib) || "Unfiled").localeCompare(name(b.lib) || "Unfiled"),
  };
  const results = list
    .filter(
      (p) =>
        (!lib || p.lib === page) &&
        (!(fav || page === "Favorites") ||
          p.favorite) &&
        (page !== "Published" || p.share) &&
        (!filter || [p.lib, p.platform, p.model, ...p.tags].includes(filter)) &&
        matches(
          [
            p.title,
            p.notes,
            name(p.lib),
            ...p.messages.map((m) => m.content),
            ...p.tags.map(name),
          ].join(" "),
          q,
        ),
    )
    .sort((a, b) => compare[sort](a, b) || b.updated - a.updated);
  const importButton = (
    <button onClick={() => file.current.click()}>
      <Upload />
      Import JSON
    </button>
  );
  const publish = (p) => website + "/?share=" + p.share;
  function exportPage(p) {
    const escape = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
    download(
      '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width, initial-scale=1"><style>body{font:17px/1.6 system-ui;max-width:700px;margin:8vh auto;padding:24px;color-scheme:dark;background:#2b2b2d;color:#ededf0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit}</style><b style="color:#b29aff">Cuebit</b><h1>' +
        escape(p.title) +
        "</h1>" +
        p.messages
          .map(
            (m) =>
              "<b>" +
              escape(m.role) +
              "</b><pre>" +
              escape(m.content) +
              "</pre>",
          )
          .join(""),
      "published-prompt.html",
      "text/html",
    );
  }
  return (
    <>
      <input
        hidden
        type="file"
        accept=".json"
        ref={file}
        onChange={(e) => {
          importFile(e.target.files[0]);
          e.target.value = "";
        }}
      />
      <TipReminder {...{api,db,setDB,open}} paused={!!(edit||view||offer||drawer||deleting)}/>
      <SupportDialogs {...{api,Modal,db,setDB,offer,open}}/>
      {drawer && <div className="shade" onClick={() => show(false)} />}
      <aside className={drawer ? "shown" : ""}>
        <h2>
          <a className="homeBrand" href="/">
            <img src="/cuebit.svg?cube" alt="" />
            Cuebit
          </a>
        </h2>
        {pages.slice(0, 3).map((x, i) => row(x, icons[i]))}
        <a className="communityLink" href="/community">
          <Globe />
          Community
        </a>
        <div className="row sub">
          Libraries
          <Button
            label="Add library"
            icon={Plus}
            onClick={() => add("Libraries")}
          />
        </div>
        {libs
          .filter((x) => !x.hidden)
          .map((x) =>
            row(
              x.id,
              x.name.match(/^\p{Extended_Pictographic}/u)?.[0] || Folder,
            ),
          )}
        <div className="sub">Manage</div>
        {pages.slice(3, -1).map((x, i) => row(x, icons[i + 3]))}
        <div className="spacer" />
        <small role="status" className="sync">
          {sync}
        </small>
        {row("Settings", Settings)}
      </aside>
      <main>
        <header>
          <Button
            className="hamburger"
            icon={Menu}
            label="Navigation"
            onClick={() => show(true)}
          />
          <h1>{lib?.name || page}</h1>
          <button
            className="primary"
            onClick={group ? () => add(page) : create}
          >
            <Plus />
            {group
              ? ["New library", "Add platform", "Add model", "Add tag"][
                  groups.indexOf(page)
                ]
              : "New prompt"}
          </button>
        </header>
        {home && <Stats list={list} />}
        {group ? (
          <Manage
            {...{ q, setQ, meta, list }}
            group={page}
            update={(rows) => commit(list, { ...meta, [page]: rows })}
            open={(x) => {
              navigate(page === "Libraries" ? x.id : "All prompts");
              if (page !== "Libraries") filterBy(x.id);
            }}
          />
        ) : page === "Analytics" ? (
          <Analytics list={list} />
        ) : page === "Settings" ? (
          <>
            {db.support && <SupportSettings {...{api,db,setDB}}/>}
            <h3>Library data</h3>
            <div className="row wrap">
              {importButton}
              <button
                onClick={() => download({ prompts: list, meta }, "Cuebit.json")}
              >
                <Download />
                Export library
              </button>
            </div>
            <p>
              Import adds private copies. Exports include notes and version
              history.
            </p>
            <h3>Google account</h3>
            <p>{db.email} {db.support?.patron && <Patron/>}</p>
            <div className="row wrap">
              <button
                onClick={async () => {
                  await api("logout", {}, db.account);
                  location.reload();
                }}
              >
                Sign out
              </button>
              <button className="deleteAccount" onClick={() => setDeleting(true)}>
                <Trash2 /> Delete account
              </button>
            </div>
            {deleting && <DeleteAccount db={db} close={() => setDeleting(false)} />}
            {db.owner && <Invitations db={db} />}
            <Devices db={db} refresh={async () => setDB(await api())} />
            <div className="privacyLinks">
              <a href="/privacy">Privacy policy</a>
              <button onClick={async () => {
                if (!confirm("Email the Cuebit owner your account address for a privacy follow-up?")) return;
                try {
                  const result = await api("privacy", {}, db.account);
                  if (result.login) return location.reload();
                  alert("Request sent. Watch your email for a reply.");
                } catch {
                  alert("Could not confirm your request. Email support@getcuebit.com.");
                }
              }}>Contact Cuebit about privacy</button>
            </div>
          </>
        ) : page === "Templates" ? (
          <>
            <Finder {...{ q, setQ }}>
              <select value={category} onChange={(e) => choose(e.target.value)}>
                <option value="">All categories</option>
                {templates.map(([c]) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Finder>
            {templates
              .filter(
                ([c, t, m]) =>
                  (!category || category === c) && matches(t + m, q),
              )
              .map(([c, t, m]) => (
                <article key={t}>
                  <small>{c}</small>
                  <h3>{t}</h3>
                  <p>{m}</p>
                  <button onClick={() => setEdit(fresh("", t, m))}>
                    Use template
                  </button>
                </article>
              ))}
          </>
        ) : (
          <>
            <Finder className="promptFinder" {...{ q, setQ }}>
              <select aria-label="Sort prompts" value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.keys(compare).map((label) => <option key={label}>{label}</option>)}
              </select>
              <select
                aria-label="Filter"
                value={filter}
                onChange={(e) => filterBy(e.target.value)}
              >
                <option value="">All filters</option>
                {(lib ? groups.slice(1) : groups).map((g) => (
                  <optgroup key={g} label={g}>
                    {meta[g].map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <Button
                icon={Star}
                label="Favorites only"
                className={fav ? "star" : ""}
                onClick={() => only(!fav)}
              />
              <Button
                icon={RefreshCw}
                label="Clear filters"
                onClick={() => navigate(page)}
              />
            </Finder>
            {!results.length && (
              <div className="empty">
                <h2>
                  {!list.length
                    ? "No prompts yet"
                    : "No matching prompts"}
                </h2>
                {!list.length ? (
                  <>
                    <p>
                      Choose New prompt to write one, or start with a template
                      or JSON file.
                    </p>
                    <div className="row wrap emptyActions">
                      <button onClick={() => navigate("Templates")}>
                        <Copy />
                        Browse templates
                      </button>
                      {importButton}
                    </div>
                  </>
                ) : (
                  <button onClick={() => navigate("All prompts")}>
                    View all prompts
                  </button>
                )}
              </div>
            )}
            <PromptBrowser db={db} open={open}
              key={page + sort}
              {...{
                results,
                name,
                saveStar,
                onEdit: setEdit,
                onCopy,
                publish,
                exportPage,
              }}
            />
            <div className="grid compactPrompts">
              {results.map((p) => (
                <article key={p.id}>
                  <div className="row">
                    <button className="grow" onClick={() => setEdit(p)}>
                      {p.title}
                    </button>
                    <Button
                      icon={Star}
                      label="Favorite"
                      className={p.favorite ? "star" : ""}
                      onClick={() => saveStar(p)}
                    />
                    <PromptCopy quick p={p} use={onCopy} />
                    <Button
                      icon={Eye}
                      label="View prompt"
                      onClick={() => see(p)}
                    />
                  </div>
                  <small>
                    {p.community
                      ? "Community · "
                      : p.share
                        ? "Link only · "
                        : ""}
                    {date(p.updated)}
                  </small>
                  <p className="excerpt" onClick={() => setEdit(p)}>
                    {p.messages[0].content}
                  </p>
                  <small>
                    {name(p.lib) && <span className="libraryLabel">{name(p.lib)}</span>}
                    {[p.platform, p.model, ...p.tags]
                      .map(name)
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  <Promote db={db} prompt={p} open={open}/>
                  <footer>
                    {p.share && (
                      <>
                        <ShareLink url={publish(p)} />
                        <Button
                          icon={Share}
                          label="Export published HTML"
                          onClick={() => exportPage(p)}
                        />
                      </>
                    )}
                    <button onClick={() => see(p)}>
                      Use prompt
                      <ArrowUpRight />
                    </button>
                  </footer>
                </article>
              ))}
            </div>
          </>
        )}
      </main>
      {edit && (
        <Editor
          db={db}
          p={edit}
          existing={list.some((x) => x.id === edit.id)}
          add={add}
          meta={meta}
          save={save}
          close={() => setEdit(null)}
          preview={see}
          remove={async () => {
            if (
              confirm("Delete this prompt and its history?") &&
              (await commit(list.filter((x) => x.id !== edit.id)))
            )
              setEdit(null);
          }}
        />
      )}
      {view && (
        <Modal title={view.title || "Preview"} close={() => see(null)}>
          <Reader p={view} use={edit ? null : onCopy} />
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
