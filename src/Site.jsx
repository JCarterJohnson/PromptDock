import React, { useState, useEffect } from "react";
import {
  Box,
  Braces,
  Globe,
  Pause,
  Play,
  ArrowRight,
  Copy,
  Folder,
  Layers,
  Star,
  Search,
  Check,
  ArrowUpRight,
} from "lucide-react";
import { categories } from "./categories";
import "./site.css";

function Logo() {
  return (
    <a className="wordmark" href="/">
      <img src="/cuebit.svg?cube" alt="" />
      Cuebit
    </a>
  );
}
export function Site({ children }) {
  return (
    <div className="site">
      <nav className="siteNav">
        <Logo />
        <a href="/community">Community</a>
        <a href="/downloads">Downloads</a>
        <a href="/library">
          Open library <ArrowRight />
        </a>
      </nav>
      <main>{children}</main>
      <footer className="bottom">
        <Logo />
        <a href="/community">Community</a>
        <a href="/downloads">Downloads</a>
        <a href="/library">Library</a>
        <a href="/privacy">Privacy</a>
        <a href="mailto:support@getcuebit.com">Contact</a>
      </footer>
    </div>
  );
}
const samples = [
  [
    "Keep my voice",
    "Writing",
    "Rewrite the following text for clarity. Keep my voice, tone, and phrasing. If a sentence already works, leave it alone.",
  ],
  [
    "Compare sources",
    "Research",
    "Identify where the two sources disagree. Quote the strongest evidence for each position and explain what would settle the question.",
  ],
  [
    "Review a change",
    "Development",
    "Review this diff for behavior changes. For each issue, give a concrete input that would trigger it and suggest a minimal test.",
  ],
];
function Demo() {
  const [selected, set] = useState(0),
    [folder, filter] = useState("All prompts"),
    [stars, mark] = useState([0]),
    [q, search] = useState(""),
    [feedback, say] = useState("");
  const visible = (i, f) =>
    f === "All prompts" ||
    (f === "Favorites" ? stars.includes(i) : samples[i][1] === f);
  const shown = samples.map((_, i) => i).filter((i) => visible(i, folder));
  const current = shown.includes(selected) ? selected : shown[0];
  function toggle(i) {
    mark(stars.includes(i) ? stars.filter((x) => x !== i) : [...stars, i]);
  }
  async function copy(i) {
    try {
      await navigator.clipboard.writeText(samples[i][2]);
      say(samples[i][0] + " copied");
    } catch {
      say("Select the sample text to copy it.");
    }
    setTimeout(() => say(""), 2000);
  }
  const hits = samples.filter(([title, , body]) =>
    (title + " " + body).toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <section aria-label="Try Cuebit with sample prompts" className="try">
      <div className="demoWindow">
        <div className="lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <div className="demoPanes">
          <div className="folders">
            <Logo />
            {["All prompts", "Favorites", ...samples.map((x) => x[1])].map(
              (f, i) => (
                <React.Fragment key={f}>
                  {i === 2 && <small>Libraries</small>}
                  <button aria-pressed={f === folder} onClick={() => filter(f)}>
                    {i === 0 ? <Layers /> : i === 1 ? <Star /> : <Folder />}
                    {f}
                  </button>
                </React.Fragment>
              ),
            )}
          </div>
          <div className="titles">
            <b>{folder}</b>
            {shown.map((i) => (
              <div key={i} className="row" data-active={current === i}>
                <button onClick={() => set(i)}>{samples[i][0]}</button>
                <button
                  aria-label={"Favorite " + samples[i][0]}
                  aria-pressed={stars.includes(i)}
                  onClick={() => toggle(i)}
                >
                  <Star fill={stars.includes(i) ? "currentColor" : "none"} />
                </button>
              </div>
            ))}
            {!shown.length && <p>No favorites yet.</p>}
          </div>
          <div className="sampleText">
            {current !== undefined ? (
              <>
                <div className="row">
                  <h2>{samples[current][0]}</h2>
                  <button
                    aria-label="Copy current sample"
                    onClick={() => copy(current)}
                  >
                    <Copy />
                  </button>
                </div>
                <p>{samples[current][2]}</p>
              </>
            ) : (
              <p>Star a prompt to save it here.</p>
            )}
            <small role="status">{feedback}</small>
          </div>
        </div>
      </div>
      <div className="quick">
        <label className="row">
          <Search />
          <input
            aria-label="Search sample prompts"
            type="search"
            value={q}
            onChange={(e) => search(e.target.value)}
            placeholder="Search prompts"
          />
        </label>
        {hits.map((item) => (
          <button
            key={item[0]}
            onClick={() => {
              filter("All prompts");
              set(samples.indexOf(item));
              copy(samples.indexOf(item));
            }}
          >
            {item[0]}
            {feedback === item[0] + " copied" ? <Check /> : <Copy />}
          </button>
        ))}
        {!hits.length && <p>No matches</p>}
      </div>
    </section>
  );
}
const walkthroughs = [
  [
    "find",
    Search,
    "Quick copy",
    "Find a prompt in seconds",
    "Search from your Mac menu bar and copy a saved prompt straight into the app you’re using. Your library stays in sync across the web, Chrome and Comet.",
  ],
  [
    "fill",
    Braces,
    "Variables",
    "Change just the details",
    "Save a prompt with a blank like {{topic}}. Fill it in from the side panel, check the preview, then insert the result into your draft.",
  ],
  [
    "match",
    Box,
    "Suggestions",
    "Watch for the purple cube",
    "On supported chat sites, the cube lights up when your draft matches a saved prompt. Click it to see suggestions. Matching runs in your browser.",
  ],
  [
    "share",
    Globe,
    "Community",
    "Try someone else’s prompt",
    "Browse by category, compare ratings and copy a prompt to try. Members can rate prompts and publish their own.",
  ],
];

function Walkthrough({ item: [id, Icon, label, title, body] }) {
  const ref = React.useRef(null);
  const paused = React.useRef(false);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const video = ref.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;

    const update = () => {
      if (!visible || document.hidden || paused.current || reduce.matches)
        video.pause();
      else video.play().catch(() => {});
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.intersectionRatio >= 0.45;
        update();
      },
      { threshold: 0.45 },
    );
    observer.observe(video);
    document.addEventListener("visibilitychange", update);
    reduce.addEventListener("change", update);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      reduce.removeEventListener("change", update);
    };
  }, []);
  return (
    <section className="walkthrough">
      <div>
        <span>
          <Icon />
          {label}
        </span>
        <h2>{title}</h2>
        <p>{body}</p>
        {id === "share" && (
          <a href="/community">
            Browse the community <ArrowRight />
          </a>
        )}
      </div>
      <div className="clip">
        <video
          ref={ref}
          aria-label={title}
          muted
          loop
          playsInline
          preload="none"
          poster={`/${id}.png`}
          src={`/${id}.mp4`}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        <button
          type="button"
          aria-label={`${playing ? "Pause" : "Play"} demo — ${label}`}
          onClick={() => {
            const video = ref.current;
            paused.current = !video.paused;
            if (paused.current) video.pause();
            else video.play().catch(() => {});
          }}
        >
          {playing ? <Pause /> : <Play />}
        </button>
      </div>
    </section>
  );
}
export function Cover() {
  return (
    <Site>
      <div className="intro">
        <h1>Keep your best prompts close.</h1>
        <p>
          Save prompts once. Use them from your Mac menu bar, Chrome, Comet, or
          the web.
        </p>
        <div className="row">
          <a className="cta" href="/library">
            Open library
          </a>
          <a href="/community">
            Explore prompts <ArrowRight />
          </a>
        </div>
      </div>
      <Demo />
      <div className="tour">
        {walkthroughs.map((item) => (
          <Walkthrough item={item} key={item[0]} />
        ))}
      </div>
      <section className="libraryEnd">
        <h2>Your private library</h2>
        <p>
          Organize prompts into libraries, fill in variables, and see which
          prompts you use most.
        </p>
        <a href="/downloads">
          Get Cuebit for Mac, Chrome and Comet <ArrowRight />
        </a>
      </section>
    </Site>
  );
}
export function Downloads() {
  return (
    <Site>
      <div className="intro">
        <h1>Use Cuebit in your apps.</h1>
        <p>
          Sign in with your invited Google account to download and pair your
          devices.
        </p>
        <a className="cta" href="/library?devices=1">
          Open downloads in Settings <ArrowRight />
        </a>
      </div>
      <div className="pair">
        <section>
          <h2>Mac menu bar</h2>
          <p>
            Unzip Cuebit and move it to Applications. Choose Pair in Settings,
            then Paste pairing key from the menu bar panel. Requires Apple
            silicon and macOS 14 or later.
          </p>
          <p>
            Optional Desktop suggestions make the menu bar cube glow when your
            draft matches a saved prompt in ChatGPT, Claude, Gemini or
            Perplexity. Matching runs on your Mac and requires Accessibility
            access.
          </p>
          <kbd>Control + Option + P</kbd>
        </section>
        <section>
          <h2>Chrome and Comet</h2>
          <p>
            Use the same extension in both browsers. Enable Developer mode at
            chrome://extensions or comet://extensions and choose Load unpacked.
            Select the unzipped folder. Pair each browser with its own key in
            Settings.
          </p>
          <kbd>Option + Shift + P</kbd>
        </section>
      </div>
    </Site>
  );
}
function Score({ p }) {
  return (
    <span className="score">
      <Star />
      {p.votes
        ? p.average.toFixed(1) +
          " · " +
          p.votes +
          (p.votes === 1 ? " rating" : " ratings")
        : "Unrated"}
    </span>
  );
}
export function Directory({ api }) {
  const params = new URLSearchParams(location.search);
  const [sort, order] = useState(
      ["top", "newest"].includes(params.get("sort"))
        ? params.get("sort")
        : "trending",
    ),
    [category, filter] = useState(
      categories.includes(params.get("category")) ? params.get("category") : "",
    ),
    [q, search] = useState(""),
    [offset, page] = useState(0),
    [data, set] = useState(),
    [error, fail] = useState("");
  useEffect(() => {
    const view = new URLSearchParams();
    if (sort !== "trending") view.set("sort", sort);
    if (category) view.set("category", category);
    history.replaceState(
      null,
      "",
      "/community" + (view.size ? "?" + view : ""),
    );
    let active = true;
    set(null);
    fail("");
    const timer = setTimeout(
      () =>
        api("community?" + new URLSearchParams({ sort, category, q, offset }))
          .then((v) => {
            if (active) set(v);
          })
          .catch((e) => {
            if (active) fail(e.message);
          }),
      q ? 200 : 0,
    );
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, category, sort, offset]);
  return (
    <Site>
      <div className="directory">
        <h1>Community prompts</h1>
        <p>
          Browse public prompts. Members can publish from their library and rate
          other people’s prompts.
        </p>
        <div className="row filters">
          <label className="row">
            <Search />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                search(e.target.value);
                page(0);
              }}
              placeholder="Search public prompts"
              aria-label="Search public prompts"
            />
          </label>
          <select
            aria-label="Category"
            value={category}
            onChange={(e) => {
              filter(e.target.value);
              page(0);
            }}
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="tabs">
          {Object.entries({
            trending: "Trending",
            top: "Top all time",
            newest: "Newest",
          }).map(([id, name]) => (
            <button
              key={id}
              className={sort === id ? "active" : ""}
              aria-pressed={sort === id}
              onClick={() => {
                order(id);
                page(0);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <small>
          {
            {
              trending:
                "Most ratings in the last 7 days, then highest recent average. New prompts follow.",
              top: "Highest average rating first. More ratings break ties.",
              newest: "Most recently published first.",
            }[sort]
          }
        </small>
        {error ? (
          <p role="alert">{error}</p>
        ) : !data ? (
          <p role="status">Loading prompts…</p>
        ) : !data.items.length ? (
          <div className="noResults">
            <h2>
              {q || category || offset
                ? "No matching prompts"
                : "No community prompts yet"}
            </h2>
            {q || category || offset ? (
              <button
                onClick={() => {
                  search("");
                  filter("");
                  page(0);
                }}
              >
                Clear filters
              </button>
            ) : (
              <>
                <p>
                  To publish one, open a prompt in your library, choose
                  Community, pick a category, and save.
                </p>
                <a href="/library">
                  Open library <ArrowRight />
                </a>
              </>
            )}
          </div>
        ) : (
          data.items.map((p, i) => (
            <a
              className="listing"
              key={p.share}
              href={"/?share=" + encodeURIComponent(p.share)}
            >
              <small>{offset + i + 1}</small>
              <div>
                <small>{p.category}</small>
                <h2>{p.title}</h2>
                <p>{p.excerpt}</p>
              </div>
              <Score p={p} />
              <ArrowUpRight />
            </a>
          ))
        )}
        <div className="row">
          {offset > 0 && (
            <button onClick={() => page(offset - 30)}>Previous</button>
          )}
          {data?.more && (
            <button onClick={() => page(offset + 30)}>Next</button>
          )}
        </div>
      </div>
    </Site>
  );
}
export function Rating({ p, id, api, set }) {
  const [busy, wait] = useState(false),
    [status, notify] = useState("");
  async function vote(stars) {
    wait(true);
    notify("Saving rating…");
    try {
      const result = await api("rate", { id, stars }, p.account);
      if (result.login) {
        location.href = "/library?return=" + encodeURIComponent(id);
        return;
      }
      set(result);
      notify("Rating saved.");
    } catch (e) {
      notify(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="rating">
      <div className="row wrap">
        <a href="/community">Community</a> / {p.category}
        <Score p={p} />
      </div>
      {p.mine ? (
        <p>You published this prompt.</p>
      ) : p.account ? (
        <div className="row wrap">
          <span>Your rating</span>
          <div className="stars">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={n + (n === 1 ? " star" : " stars")}
                aria-pressed={n === p.rating}
                disabled={busy}
                onClick={() => vote(n)}
              >
                <Star fill={n <= p.rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <small role="status">{status}</small>
        </div>
      ) : (
        <a href={"/library?return=" + encodeURIComponent(id)}>
          Sign in to rate this prompt <ArrowRight />
        </a>
      )}
    </section>
  );
}
