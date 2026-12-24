import React, { useState, useEffect } from "react";
import { Heart, Coffee, ArrowUpRight } from "lucide-react";
export function Patron({ name }) {
  return (
    <span className="patronLine">
      {name && <span>@{name}</span>}
      <span className="patronTag">
        <Heart size={13} fill="currentColor" /> Patron
      </span>
    </span>
  );
}
function Checkout({ api, account, prompt }) {
  const [amount, setAmount] = useState("0.99"),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const result = await api(
        "checkout",
        prompt
          ? { kind: "promotion", share: prompt.share }
          : { kind: "tip", cents: Math.round(Number(amount) * 100) },
        account,
      );
      if (!result.url) throw Error("Please sign in again.");
      location.assign(result.url);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      {prompt ? (
        <p>
          <strong>{prompt.title}</strong> will appear with a Sponsored label
          alongside other paid prompts at the top of Trending for 24 hours. Keep
          it public for the full period. Its ratings stay the same.
        </p>
      ) : (
        <>
          <p>
            Help me keep building Cuebit. Leave a one-time tip of $0.99 or more.
            You’ll get a Patron badge as a thank-you, with no extra perks.
          </p>
          <div className="row wrap">
            {["0.99", "3", "5", "10"].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={amount === v}
                onClick={() => setAmount(v)}
              >
                ${v}
              </button>
            ))}
          </div>
        </>
      )}
      <div className="row wrap tipActions">
        {!prompt && (
          <label className="row">
            USD{" "}
            <input
              required
              aria-label="Custom tip in USD"
              type="number"
              step="0.01"
              min="0.99"
              max="999999.99"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Opening Stripe…" : prompt ? "Promote for $5" : "Leave a tip"}{" "}
          <ArrowUpRight />
        </button>
      </div>
      <small>One-time payment through Stripe</small>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function Promote({ db, prompt, open }) {
  if (!db.support || !prompt.community || !prompt.share) return null;
  const until = db.support.promotions[prompt.share];
  return until > Date.now() ? (
    <p>Sponsored until {new Date(until).toLocaleString()}</p>
  ) : (
    <button onClick={() => open(prompt)}>Promote · $5 for 24 hours</button>
  );
}
export function SupportSettings({ api, db, setDB }) {
  const [name, setName] = useState(db.support.name),
    [message, setMessage] = useState("");
  async function save(e) {
    e.preventDefault();
    try {
      const result = await api("patron-name", { name }, db.account);
      if (result.login) throw Error("Please sign in again.");
      setDB((old) => ({
        ...old,
        support: { ...old.support, name: result.name },
      }));
      setMessage(result.name ? "Public name saved." : "Public name hidden.");
    } catch (e) {
      setMessage(e.message);
    }
  }
  return (
    <section className="supportBlock">
      <h3 className="row">
        <Coffee /> Support Cuebit
      </h3>
      {db.support.patron && (
        <>
          <Patron name={db.support.name} />
          <p>
            Thank you for supporting Cuebit. Tip reminders are off for your
            account.
          </p>
          <form onSubmit={save}>
            <label>Public name on your Community prompts</label>
            <div className="row wrap">
              <input
                aria-label="Public Patron name"
                placeholder="Optional username"
                value={name}
                maxLength={24}
                onChange={(e) => setName(e.target.value)}
              />
              <button>Save name</button>
            </div>
            <small>
              Leave blank to hide your name and badge in Community. Your email
              stays private.
            </small>
            <p role="status">{message}</p>
          </form>
        </>
      )}
      <Checkout api={api} account={db.account} />
    </section>
  );
}
export function SupportDialogs({ api, Modal, db, setDB, offer, open, paused }) {
  const [receipt, setReceipt] = useState(() =>
    new URLSearchParams(location.search).get("receipt"),
  );
  const [status, setStatus] = useState("");
  const { account, support } = db;
  useEffect(() => {
    if (!receipt) return;
    let stopped = false,
      timer,
      tries = 0;
    async function check() {
      try {
        const current = await api(
          "support?receipt=" + encodeURIComponent(receipt),
        );
        if (stopped || current.account !== account) return;
        if (current.receipt) {
          setDB((old) => ({ ...old, support: current }));
          setStatus(
            current.receipt === "tip"
              ? "Thank you! Your Patron badge is active."
              : "Your 24-hour promotion is active for your public prompt.",
          );
        } else if (++tries < 10) {
          timer = setTimeout(check, 2000);
          return;
        } else
          setStatus(
            "Still waiting for payment confirmation. Refresh Settings later before trying again.",
          );
      } catch {
        if (stopped) return;
        setStatus(
          "Couldn’t check your payment. Check Settings before paying again.",
        );
      }
      history.replaceState(null, "", "/library?devices=1");
    }
    check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [receipt, account]);
  useEffect(() => {
    if (!support || support.patron || offer || paused || receipt) return;
    let stopped = false;
    const key = "cuebit:tips:" + account;
    const timer = setInterval(
      async () => {
        if (
          document.hidden ||
          !document.hasFocus() ||
          localStorage.getItem(key) === "off" ||
          document.querySelector("dialog[open]")
        )
          return;
        try {
          const current = await api("support");
          if (stopped || current.account !== account) return;
          if (current.patron) setDB((old) => ({ ...old, support: current }));
          else if (
            document.hasFocus() &&
            !document.querySelector("dialog[open]")
          )
            open("tip");
        } catch {
          /* An optional reminder can wait. */
        }
      },
      8 * 60 * 1000,
    );
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [account, !!support, support?.patron, offer, paused, receipt]);
  if (receipt)
    return (
      <Modal
        title="Payment status"
        close={() => {
          history.replaceState(null, "", "/library?devices=1");
          setReceipt(null);
        }}
      >
        <p role="status">{status || "Checking your payment…"}</p>
      </Modal>
    );
  if (!offer || !support || (offer === "tip" && support.patron)) return null;
  const tip = offer === "tip",
    close = () => open(null);
  return (
    <Modal
      title={tip ? "Enjoying Cuebit?" : "Promote on Trending"}
      close={close}
    >
      <div className="supportBlock">
        <Checkout api={api} account={account} prompt={tip ? null : offer} />
        <div className="row wrap tipActions">
          <button onClick={close}>{tip ? "Not now" : "Cancel"}</button>
          {tip && (
            <button
              onClick={() => {
                localStorage.setItem("cuebit:tips:" + account, "off");
                close();
              }}
            >
              Don’t ask again on this browser
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
