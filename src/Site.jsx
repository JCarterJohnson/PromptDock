import {Patron} from "./Support.jsx";
import { prompts } from "./catalog.js";
import { guides } from "./guides.js";
import React, { useState, useEffect } from "react";
import {
  Mail,
  Box,
  Braces,
  Globe,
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
        <span className="footerInfo">
          <a href="/prompt-library">Prompt guide</a>
          <a href="/privacy">Privacy</a>
        </span>
        <div className="footerLinks">
          {/* Brand paths from Simple Icons (CC0). */}
          <a href="https://www.producthunt.com/products/cuebit" aria-label="Product Hunt" title="Product Hunt">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
              <path d="M13.604 8.4h-3.405V12h3.405c.995 0 1.801-.806 1.801-1.801 0-.993-.805-1.799-1.801-1.799zM12 0C5.372 0 0 5.372 0 12s5.372 12 12 12 12-5.372 12-12S18.628 0 12 0zm1.604 14.4h-3.405V18H7.801V6h5.804c2.319 0 4.2 1.88 4.2 4.199 0 2.321-1.881 4.201-4.201 4.201z" />
            </svg>
          </a>
          <a href="https://github.com/JCarterJohnson/PromptDock" aria-label="GitHub" title="GitHub">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
            </svg>
          </a>
          <a href="mailto:support@getcuebit.com" aria-label="Contact Cuebit" title="Contact Cuebit">
            <Mail aria-hidden="true" />
          </a>
        </div>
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
    "Type a few words in All prompts, check the result and copy the full prompt. The same library syncs to your Mac menu bar, Chrome and Comet.",
  ],
  [
    "fill",
    Braces,
    "Variables",
    "Change just the details",
    "Use {{notes}} as a placeholder for this week’s meeting notes. Fill it in, check the preview and copy the result. The saved template stays the same.",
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
      <button
        className="clip"
        type="button"
        aria-label={`${playing ? "Pause" : "Play"} demo — ${label}`}
        onClick={() => {
          const video = ref.current;
          paused.current = !video.paused;
          if (paused.current) video.pause();
          else video.play().catch(() => {});
        }}
      >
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
      </button>
    </section>
  );
}
export function Cover() {
  return (
    <Site>
      <div className="intro">
        <h1>Keep your best prompts close.</h1>
        <p>
          Cuebit is a private AI prompt manager. Save, search and reuse your
          prompts on the web, Mac, Chrome and Comet.
        </p>
        <div className="row">
          <a className="cta" href="/library">
            Get started
          </a>
          <a href="/community">
            Explore prompts <ArrowRight />
          </a>
        </div>
      </div>
      <Demo />
      <p className="demoNote">
        Screen recordings use sample prompts. You can try the examples above
        without signing in.
      </p>
      <div className="tour">
        {walkthroughs.map((item) => (
          <Walkthrough item={item} key={item[0]} />
        ))}
      </div>
      <section className="libraryEnd">
        <h2>Private prompt storage across your devices</h2>
        <p>
          Save a template on the web, find it in your Mac menu bar, and
          fill in the details from your browser. Sign in with Google to
          create your private library.
        </p>
        <a href="/downloads">
          Get Cuebit for Mac, Chrome and Comet <ArrowRight />
        </a>
        <p>
          <a href="/prompt-library">
            How to build a prompt library <ArrowRight />
          </a>
        </p>
      </section>
      <GuideLinks />
    </Site>
  );
}
export function Downloads() {
  return (
    <Site>
      <div className="intro">
        <h1>Get Cuebit for Mac, Chrome and Comet</h1>
        <p>Sign in with Google to sync your private library across devices.</p>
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
          <a href="https://github.com/JCarterJohnson/PromptDock/raw/refs/heads/main/downloads/Cuebit-Chrome.zip">
            Download extension ZIP <ArrowRight />
          </a>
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
  const params = new URLSearchParams(globalThis.location?.search);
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
    [data, set] = useState({ items: prompts }),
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
                (data?.items.some(p=>p.sponsored)?"Sponsored placements appear first. ":"")+"Most ratings in the last 7 days, then highest recent average. New prompts follow.",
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
          <div className="promptGrid">
            {data.items.map((p, i) => {
              const official = prompts.find((item) => item.share === p.share);
              return (
                <a
                  key={p.share}
                  className="listing"
                  href={
                    official?.path || "/?share=" + encodeURIComponent(p.share)
                  }
                >
                  <small className="cardMeta">
                    <span>{p.category}</span>
                    {!!p.sponsored && <span className="sponsored">Sponsored</span>}
                    {official && (
                      <span className="publisher">
                        <Box aria-hidden="true" /> Cuebit
                      </span>
                    )}
                  </small>
                  {p.patron && <Patron name={p.patron}/>}
                  <h2>{p.title}</h2>
                  <p>{official?.description || p.excerpt}</p>
                  <div className="cardFoot">
                    <small>#{offset + i + 1}</small>
                    <Score p={p} />
                    <ArrowUpRight aria-hidden="true" />
                  </div>
                </a>
              );
            })}
          </div>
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
        {p.patron && <Patron name={p.patron}/>}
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

export function Guide() {
  return (
    <Site>
      <article className="guide">
        <h1>How to build a reusable AI prompt library</h1>
        <p>
          A prompt library stores instructions you want to use again. Start with
          a task you repeat, like turning meeting notes into a list of
          decisions. Save the instructions and leave a blank for the notes that
          change each week.
        </p>
        <h2>Give each prompt a job</h2>
        <p>
          In Cuebit, open All prompts and choose New prompt. Use a title you
          would search for, such as “Meeting summary with owners”. Put it in
          Work, keep visibility private and save it. Mark it as a favorite if
          you use it every week.
        </p>
        <h2>Three prompt templates to try</h2>
        <p>
          Copy a template into a chat and replace the double braces with your
          material. If you save it in Cuebit, each placeholder becomes a field
          you can fill before copying.
        </p>
        {[
          [
            "Meeting summary",
            "Turn {{notes}} into a short meeting summary. List decisions first, then action items with owners and deadlines. Flag missing owners or dates instead of guessing.",
          ],
          [
            "Compare sources",
            "Compare {{source A}} and {{source B}} on {{question}}. For each claim, quote the relevant passage from each source. Separate direct disagreements from gaps in coverage.",
          ],
          [
            "Edit for clarity",
            "Edit {{draft}} for {{audience}}. Keep my tone, names and numbers intact. Show the revision first, then flag any sentence where the meaning was unclear.",
          ],
        ].map(([title, body]) => (
          <section key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
            <CopyExample body={body} />
          </section>
        ))}
        <h2>Test it before you reuse it</h2>
        <p>
          Try the meeting prompt with “We chose Friday for launch. Maya will
          send the announcement.” A useful result lists Friday as the launch
          date and leaves Maya’s deadline unknown. If the model confuses them,
          edit the prompt and try the same notes again. Cuebit keeps version
          history so you can compare changes.
        </p>
        <h2>Where should you store prompts?</h2>
        <p>
          A notes file works for a handful of fixed instructions. A prompt
          manager helps when you need variables, search or access from several
          apps. Cuebit syncs your saved prompts between the web library, Mac
          menu bar and browser side panel. On supported chat sites, the
          extension matches your draft locally.
        </p>
        <h2>How to reuse a prompt in ChatGPT and Claude</h2>
        <p>
          Save the meeting summary template above in your{" "}
          <a href="/library">library</a>. Fill in the notes field with the
          Friday launch example, check the preview and copy the completed
          prompt. Paste it into a new chat in each app. Compare how each answer
          handles Maya’s missing deadline. Next week, replace the notes and keep
          the same instructions.
        </p>
        <p>
          To find the template without leaving a chat,{" "}
          <a href="/downloads">pair the browser extension or Mac app</a>. Search
          for “Meeting summary” in the side panel or Mac menu bar. On supported
          sites, you can also click the glowing cube above your draft to see
          suggested prompts.
        </p>
        <h2>Who can see my prompts?</h2>
        <p>
          New prompts are private by default. Anyone with a link-only URL can
          read that prompt. Community prompts are public. Remove confidential
          details before sharing and use placeholders for personal information.
        </p>
        <p>
          <a href="/library">Continue with Google</a> to get your own private
          library. You can also <a href="/">try the demo</a> or{" "}
          <a href="/community">browse community prompts</a>.
        </p>
        <GuideLinks />
      </article>
    </Site>
  );
}
function CopyExample({ body }) {
  const [label, set] = useState("Copy prompt");
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(body);
          set("Copied");
        } catch {
          set("Select the text to copy");
        }
        setTimeout(() => set("Copy prompt"), 1800);
      }}
    >
      <Copy />
      {label}
    </button>
  );
}

function GuideLinks({ current }) {
  return (
    <div className="guideLinks">
      <h2>More ways to use Cuebit</h2>
      {guides
        .filter((g) => g !== current)
        .map((g) => (
          <a key={g.path} href={g.path}>
            {g.title} <ArrowRight />
          </a>
        ))}
    </div>
  );
}
export function Resource({ page, api }) {
  const [input, change] = useState("");
  const [rating, setRating] = useState();
  const template = prompts.find((p) => p.slug === page.slug);
  useEffect(() => {
    if (page.share)
      api("public?id=" + page.share)
        .then(setRating)
        .catch(() => setRating(null));
  }, [page]);
  if (page.sections)
    return (
      <Site>
        <article className="guide">
          <a href="/prompt-library">Prompt guide</a>
          <h1>{page.title}</h1>
          <p>{page.description}</p>
          {page.sections.map(([heading, text], i) => (
            <React.Fragment key={heading}>
              <h2>{heading}</h2>
              <p>{text}</p>
              {i === 1 && page.path === "/prompt-manager-comparison" && (
                <p>
                  Product references ·{" "}
                  <a href="https://www.raycast.com/core-features/snippets">
                    Raycast Snippets
                  </a>{" "}
                  and <a href="https://blaze.today/">Text Blaze</a>
                </p>
              )}
            </React.Fragment>
          ))}
          <section>
            <small>Try the template</small>
            <h3>
              <a href={template.path}>
                {template.title} <ArrowRight />
              </a>
            </h3>
            <p>{template.description}</p>
            <CopyExample body={template.body} />
          </section>
          <p>
            <a href="/downloads">Set up Cuebit</a> ·{" "}
            <a href="/community">Explore all prompts</a>
          </p>
          <GuideLinks current={page} />
        </article>
      </Site>
    );
  const variable = page.body.match(/{{(.+?)}}/)[1];
  const filled = input.trim()
    ? page.body.replace("{{" + variable + "}}", () => input)
    : page.body;
  return (
    <Site>
      <article className="guide template">
        <a href="/community">Community</a> · {page.category} · By{" "}
        <span className="publisher">
          <Box aria-hidden="true" /> Cuebit
        </span>
        <h1>{page.title}</h1>
        <p>{page.description}</p>
        <section>
          <h2>Prompt template</h2>
          <p className="previewText">{page.body}</p>
          <CopyExample body={page.body} />
        </section>
        <h2>Try an example</h2>
        <p>{page.example}</p>
        <button onClick={() => change(page.example)}>
          Use this example <ArrowRight />
        </button>
        <p>
          <strong>What to look for</strong> · {page.result}
        </p>
        <label>
          Enter your {variable}
          <textarea
            rows="4"
            value={input}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <small>
          This preview runs in your browser. Cuebit doesn’t send your input to a
          model.
        </small>
        {input.trim() && (
          <section>
            <h3>Preview</h3>
            <p className="previewText">{filled}</p>
            <CopyExample key={filled} body={filled} />
          </section>
        )}
        <p>
          To save the reusable version, copy the template and choose New prompt
          in <a href="/library">your private library</a>.
        </p>
        {rating && (
          <Rating p={rating} id={page.share} api={api} set={setRating} />
        )}
        {rating === null && <p>Ratings are temporarily unavailable.</p>}
        <div className="guideLinks">
          <h2>Related prompts</h2>
          {prompts
            .filter((p) => p.category === page.category && p !== page)
            .map((p) => (
              <a key={p.path} href={p.path}>
                {p.title} <ArrowRight />
              </a>
            ))}
          <a href="/prompt-library">
            Build a prompt library <ArrowRight />
          </a>
        </div>
      </article>
    </Site>
  );
}
