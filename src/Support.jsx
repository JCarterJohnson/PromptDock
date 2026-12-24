import React, { useState, useEffect } from "react";
import { Heart, Coffee, ArrowUpRight, Info, X } from "lucide-react";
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
        <div className="row wrap">
          <strong>{prompt.title}</strong>
          <PromoInfo />
        </div>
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
          {busy
            ? "Opening Stripe…"
            : prompt
              ? "Promote · $5 / 24h"
              : "Leave a tip"}{" "}
          <ArrowUpRight />
        </button>
      </div>
      <small>One-time payment through Stripe</small>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
function PromoInfo() {
  const [shown, set] = useState(false);
  return (
    <>
      <button
        type="button"
        className="promoInfo"
        aria-label="Promotion details"
        aria-expanded={shown}
        onClick={() => set(!shown)}
      >
        <Info size={16} />
      </button>
      {shown && (
        <small className="promoHelp">
          $5 puts this public prompt in the sponsored spots at the top of
          Trending for 24 hours. Keep it public. Promote it again after it
          expires. No automatic renewal.
        </small>
      )}
    </>
  );
}
export function Promote({
  db,
  prompt,
  open,
  publishing = false,
  disabled = false,
}) {
  const until = db.support?.promotions[prompt.share];
  const [, refresh] = useState(0);
  useEffect(() => {
    const remaining = until - Date.now();
    if (remaining > 0) {
      const timer = setTimeout(() => refresh(Date.now()), remaining + 100);
      return () => clearTimeout(timer);
    }
  }, [until]);
  if (!db.support || !prompt.community || !prompt.share) return null;
  if (until > Date.now())
    return <small>Sponsored until {new Date(until).toLocaleString()}</small>;
  return (
    <div className="row wrap promoActions">
      <button
        type={publishing ? "submit" : "button"}
        value="promote"
        className="promoGlow"
        disabled={disabled}
        onClick={publishing ? undefined : () => open(prompt)}
      >
        {publishing ? "Save & promote" : "Promote"} · $5 / 24h
      </button>
      <PromoInfo />
    </div>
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
export function SupportDialogs({ api, Modal, db, setDB, offer, open }) {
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
    close = () => {
      if (tip) localStorage.setItem("cuebit:tips:" + account, String(Date.now() + delay));
      open(null);
    };
  return (
    <Modal
      title={tip ? "Enjoying Cuebit?" : "Promote on Trending"}
      close={close}
    >
      <div className="supportBlock">
        <Checkout api={api} account={account} prompt={tip ? null : offer} />
        <div className="row wrap tipActions">
          <button onClick={close}>{tip ? "Not now" : "Cancel"}</button>
        </div>
      </div>
    </Modal>
  );
}

const delay = 8 * 60 * 1000;
export function TipReminder({ api, db, setDB, open, paused }) {
  const { account, support } = db;
  const key = "cuebit:tips:" + account;
  const [visible, show] = useState(false);
  const banner = React.useRef(null);
  const eligible = account && !!support && !support.patron;
  function dismiss() {
    localStorage.setItem(key, String(Date.now() + delay));
    show(false);
  }
  useEffect(() => {
    if (!eligible || visible || localStorage.getItem(key) === "off") return;
    if (!localStorage.getItem(key))
      localStorage.setItem(key, String(Date.now() + delay));
    if (paused) return;
    let stopped = false,
      timer;
    async function schedule() {
      clearTimeout(timer);
      if (document.hidden || !document.hasFocus()) return;
      const remaining = Number(localStorage.getItem(key)) - Date.now();
      if (remaining > 0) {
        timer = setTimeout(schedule, remaining);
        return;
      }
      if (document.querySelector("dialog[open]")) {
        timer = setTimeout(schedule, 10000);
        return;
      }
      try {
        const current = await api("support");
        if (stopped || current.account !== account) return;
        if (current.patron) setDB((old) => ({ ...old, support: current }));
        else if (document.hasFocus() && !document.hidden) show(true);
      } catch {
        if (!stopped) timer = setTimeout(schedule, 60000);
      }
    }
    schedule();
    window.addEventListener("focus", schedule);
    document.addEventListener("visibilitychange", schedule);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener("focus", schedule);
      document.removeEventListener("visibilitychange", schedule);
    };
  }, [key, eligible, paused, visible]);
  useEffect(() => {
    if (!visible) return;
    const outside = (e) => {
      if (!banner.current?.contains(e.target)) dismiss();
    };
    const escape = (e) => {
      if (e.key === "Escape") dismiss();
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [visible, key]);
  if (!eligible || paused || !visible) return null;
  return (
    <div
      ref={banner}
      className="tipBanner"
      role="region"
      aria-label="Support Cuebit"
    >
      <Heart size={16} /> <span>Enjoying Cuebit?</span>
      <button
        className="primary"
        onClick={() => {
          dismiss();
          open("tip");
        }}
      >
        Tip from $0.99
      </button>
      <button aria-label="Dismiss reminder" onClick={dismiss}>
        <X size={16} />
      </button>
    </div>
  );
}
