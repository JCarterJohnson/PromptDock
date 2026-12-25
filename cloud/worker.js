import {enabled,start,support,webhook,patronName} from "./support.js";
import { browse, publicPrompt, rate } from "./community.js";
import { categories } from "../src/categories.js";
import macZip from "../downloads/Cuebit-Mac.zip";
import chromeZip from "../downloads/Cuebit-Chrome.zip";
import { createRemoteJWKSet, jwtVerify } from "jose";
const keys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);
const cookie = (r, name) =>
  r.headers
    .get("Cookie")
    ?.split(/; */)
    .find((x) => x.startsWith(name + "="))
    ?.slice(name.length + 1);
const sessionName = "__Host-promptdock";
const sessionCookie = (value, age) =>
  sessionName +
  "=" +
  value +
  "; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=" +
  age;
const json = (value, status = 200) => Response.json(value, { status });
const fail = (s, status = 400) => new Response(s, { status });
const digest = async (token) =>
  Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
    ),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
async function login(r, env, sql) {
  const form = await r.formData(),
    csrf = cookie(r, "g_csrf_token");
  if (!csrf || csrf !== form.get("g_csrf_token"))
    return fail("Please start sign-in again.", 403);
  let claims;
  try {
    const verified = await jwtVerify(form.get("credential"), keys, {
      audience: env.GOOGLE_CLIENT_ID,
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub"],
    });
    claims = verified.payload;
  } catch {
    return fail(
      "Google sign-in could not be verified. Return to Cuebit and retry.",
      403,
    );
  }
  if (claims.email_verified !== true || !claims.email)
    return fail("Verified Google email required.", 403);
  const email = claims.email.trim().toLowerCase();
  const token = crypto.randomUUID() + crypto.randomUUID(),
    age = 30 * 86400,
    now = Date.now();
  // Admission, invitation consumption and session creation share one transaction.
  const result = await env.DB.batch([
    sql(
      "INSERT INTO accounts(google_sub,email,role) SELECT ?,?,'owner' WHERE ? AND NOT EXISTS (SELECT 1 FROM accounts WHERE role='owner') ON CONFLICT(google_sub) DO NOTHING",
      claims.sub,
      email,
      Number(email === env.OWNER_EMAIL.toLowerCase()),
    ),
    sql(
      "INSERT INTO accounts(google_sub,email) SELECT ?,? WHERE (? OR EXISTS(SELECT 1 FROM invitations WHERE email=?)) ON CONFLICT(google_sub) DO NOTHING",
      claims.sub,
      email,
      Number(env.REGISTRATION_OPEN === "true"),
      email,
    ),
    sql(
      "DELETE FROM invitations WHERE email=? AND EXISTS(SELECT 1 FROM accounts WHERE google_sub=? AND role='member')",
      email,
      claims.sub,
    ),
    sql(
      "UPDATE accounts SET email=? WHERE google_sub=? AND role!='suspended'",
      email,
      claims.sub,
    ),
    sql(
      "DELETE FROM account_access WHERE expires<=? AND account_id=(SELECT id FROM accounts WHERE google_sub=?)",
      now,
      claims.sub,
    ),
    sql(
      "INSERT INTO account_access(digest,account_id,kind,expires) SELECT ?,id,'web',? FROM accounts WHERE google_sub=? AND role!='suspended'",
      await digest(token),
      now + age * 1000,
      claims.sub,
    ),
  ]);
  if (!result.at(-1).meta.changes)
    return new Response(null, {
      status: 303,
      headers: { Location: "/library?invite=required" },
    });
  return new Response(null, {
    status: 303,
    headers: { Location: "/library", "Set-Cookie": sessionCookie(token, age) },
  });
}
async function sendInvitation(env, email) {
  if (!env.CUEBIT_INVITE_KEY) return false;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.CUEBIT_INVITE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Cuebit <invites@getcuebit.com>",
        to: [email],
        subject: "Your invitation to Cuebit",
        html: `<div style="background:#1e1e20;color:#eeeef0;font:16px/1.6 -apple-system,Arial,sans-serif;padding:36px 24px"><div style="max-width:490px;margin:auto"><img src="https://getcuebit.com/cuebit-cube.png" width="32" height="32" alt="" style="vertical-align:middle;margin-right:8px;border:0"><strong style="font-size:21px;color:#eeeef0;vertical-align:middle">Cuebit</strong><h1 style="font-size:22px">Your invitation to Cuebit</h1><p>Save prompts in your private library and use them on the web, Mac, Chrome and Comet.</p><p>Continue with Google to open your own private library.</p><a href="https://getcuebit.com/library" style="display:inline-block;padding:10px 18px;background:#b29aff;color:#1e1e20;border-radius:6px;text-decoration:none;font-weight:600">Sign in to Cuebit</a><p>Find the Mac app and browser extension in Settings after signing in.</p><small style="color:#babac0">If you weren’t expecting this invitation, you can ignore it.</small></div></div>`,
        text: "You’re invited to Cuebit, a private place to organize prompts and use them on the web, Mac, Chrome and Comet.\n\nContinue with Google to open your own private library:\nhttps://getcuebit.com/library\n\nAfter signing in, open Settings to download the Mac app or Chrome extension. If you weren’t expecting this invitation, you can ignore it.",
      }),
    });
    return response.ok && Boolean((await response.json()).id);
  } catch {
    return false;
  }
}
async function invitations(r, env, sql) {
  let sent;
  if (r.method === "POST") {
    const { action, email: input, id } = await r.json();
    const email = typeof input === "string" ? input.trim().toLowerCase() : "";
    if (action === "invite") {
      if (
        email.length > 254 ||
        !/^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(email)
      )
        return fail("Enter the email address used to sign in to Google.");
      const saved = await sql(
        "INSERT OR IGNORE INTO invitations(email) SELECT ? WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE email=?)",
        email,
        email,
      ).run();
      if (!saved.meta.changes)
        return fail(
          "This address is already listed. Check pending invitations and members.",
          409,
        );
      sent = await sendInvitation(env, email);
    } else if (action === "resend") {
      if (
        !(await sql("SELECT 1 FROM invitations WHERE email=?", email).first())
      )
        return fail("This invitation is no longer pending.", 409);
      sent = await sendInvitation(env, email);
    } else if (action === "cancel") {
      await sql("DELETE FROM invitations WHERE email=?", email).run();
    } else if (action === "suspend" && id) {
      await env.DB.batch([
        sql(
          "UPDATE accounts SET role='suspended' WHERE id=? AND role='member'",
          id,
        ),
        sql(
          "DELETE FROM account_access WHERE account_id=? AND EXISTS(SELECT 1 FROM accounts WHERE id=? AND role='suspended')",
          id,
          id,
        ),
      ]);
    } else if (action === "restore" && id) {
      await sql(
        "UPDATE accounts SET role='member' WHERE id=? AND role='suspended'",
        id,
      ).run();
    } else return fail("Invalid invitation action");
  }
  const rows = await sql(
    "SELECT email,NULL AS id,'pending' AS status FROM invitations UNION ALL SELECT email,id,role AS status FROM accounts WHERE role!='owner' ORDER BY email",
  ).all();
  return json({ people: rows.results, sent });
}
async function handle(r, env) {
  const url = new URL(r.url),
    path = url.pathname,
    post = r.method === "POST";
  if (url.hostname === "www.getcuebit.com") {
    url.hostname = "getcuebit.com";
    return Response.redirect(url.href, 308);
  }
  const sql = (q, ...args) =>
    args.length ? env.DB.prepare(q).bind(...args) : env.DB.prepare(q);
  if(post && path==="/api/stripe/webhook" && enabled(env))return webhook(r,env,sql);
  if (path === "/login" && post) return login(r, env, sql);
  if (url.searchParams.has("share") || url.searchParams.has("invite")) {
    if (["/", "/library", "/community", "/downloads", "/prompt-library"].includes(path))
      return env.ASSETS.fetch(new Request(new URL("/library", url), r));
  }
  if (path === "/api/community" && r.method === "GET")
    return json(await browse(sql, url.searchParams));
  if (!path.startsWith("/api/")) return env.ASSETS.fetch(r);
  if (r.method === "OPTIONS") return new Response(null, { status: 204 });
  const auth = r.headers.get("Authorization");
  const token = auth
    ? auth.match(/^Bearer (.+)$/)?.[1]
    : cookie(r, sessionName);
  const hash = token && (await digest(token));
  const session =
    hash &&
    (await sql(
      "SELECT t.kind,a.id,a.email,a.role FROM account_access t JOIN accounts a ON a.id=t.account_id WHERE t.digest=? AND t.expires>? AND a.role!='suspended'",
      hash,
      Date.now(),
    ).first());
  if (path === "/api/public" && r.method === "GET") {
    if (!url.searchParams.get("id")) return fail("Missing link", 404);
    const data = await publicPrompt(
      sql,
      url.searchParams.get("id"),
      !auth && session?.kind === "web" ? session.id : undefined,
    );
    return data ? json(data) : fail("Unpublished", 404);
  }
  if (!session || Boolean(auth) === (session.kind === "web"))
    return json({ login: true, client: env.GOOGLE_CLIENT_ID }, 401);
  const { kind, id: account, email } = session;
  const web = kind === "web";
  // The cookie authenticates the user. The header only detects stale tabs.
  if (web && post && r.headers.get("X-PromptDock-Account") !== account)
    return fail("Account changed. Reload Cuebit before continuing.", 409);
  if (
    post &&
    (r.headers.get("Content-Type") !== "application/json" ||
      (web && r.headers.get("Origin") !== url.origin))
  )
    return fail("Invalid origin or content type", 403);
  if (
    web &&
    r.method === "GET" &&
    (path === "/api/downloads/Mac" || path === "/api/downloads/Chrome")
  ) {
    const device = path.split("/").pop();
    return new Response(device === "Mac" ? macZip : chromeZip, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition":
          'attachment; filename="Cuebit-' + device + '.zip"',
      },
    });
  }
  if(web && enabled(env)){
    if(post && path==="/api/checkout")return start(env,sql,account,await r.json());
    if(post && path==="/api/patron-name")return patronName(sql,account,await r.json());
    if(r.method==="GET" && path==="/api/support"){
      const receipt=url.searchParams.get("receipt");
      const payment=receipt && await sql("SELECT share,paid_at FROM payments WHERE account_id=? AND session_id=?",account,receipt).first();
      return json({...await support(sql,account),account,receipt:payment?.paid_at?(payment.share?"promotion":"tip"):null});
    }
  }
  if (web && post && path === "/api/rate") {
    const { id, stars } = await r.json();
    if (!(await rate(sql, id, account, stars)))
      return fail(
        "Choose a community prompt published by another member.",
        403,
      );
    return json(await publicPrompt(sql, id, account));
  }
  if (web && post && path === "/api/privacy") {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.CUEBIT_RESEND_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "Cuebit <invites@cuebit.topoviz.org>",
        to: [env.OWNER_EMAIL],
        reply_to: email,
        subject: "Cuebit privacy request",
        text: email + " requested a privacy follow-up. Reply to confirm their request before making any changes.",
      }),
    });
    return result.ok ? json({ sent: true }) : fail("Request failed.", 502);
  }
  if (path === "/api/invitations" && (post || r.method === "GET")) {
    if (!web || session.role !== "owner")
      return fail("Only the owner can manage invitations.", 403);
    return invitations(r, env, sql);
  }
  if (post && web && path === "/api/delete-account") {
    const confirmation = await r.json();
    if (confirmation.email !== email) return fail("Enter your account email to confirm.");
    await env.DB.batch([
      sql("DELETE FROM community_ratings WHERE voter=? OR share IN (SELECT share FROM account_prompts WHERE account_id=? AND share IS NOT NULL)", account, account),
      sql("DELETE FROM payments WHERE account_id=?", account),
      sql("DELETE FROM patron_names WHERE account_id=?", account),
      sql("DELETE FROM account_access WHERE account_id=?", account),
      sql("DELETE FROM account_prompts WHERE account_id=?", account),
      sql("DELETE FROM accounts WHERE id=?", account),
    ]);
    return Response.json({ deleted: true }, {
      headers: { "Set-Cookie": sessionCookie("", 0) },
    });
  }
  if (post && web && path === "/api/logout") {
    await sql(
      "DELETE FROM account_access WHERE account_id=? AND digest=?",
      account,
      hash,
    ).run();
    return new Response("true", {
      headers: { "Set-Cookie": sessionCookie("", 0) },
    });
  }
  if (post && web && path === "/api/device") {
    const { action, device } = await r.json();
    if (!["Mac", "Chrome", "Comet"].includes(device))
      return fail("Unknown device");
    const drop = sql(
      "DELETE FROM account_access WHERE account_id=? AND coalesce(browser,kind)=?",
      account,
      device,
    );
    if (action === "revoke") {
      await drop.run();
      return json(true);
    }
    if (action !== "connect") return fail("Unknown action");
    const secret = crypto.randomUUID() + crypto.randomUUID();
    await env.DB.batch([
      drop,
      sql(
        "INSERT INTO account_access(digest,account_id,kind,expires,browser) VALUES (?,?,?,?,?)",
        await digest(secret),
        account,
        device === "Mac" ? "Mac" : "Chrome",
        Date.now() + 365 * 86400000,
        device === "Mac" ? null : device,
      ),
    ]);
    return json({ secret });
  }
  if (post && kind === "Chrome" && path === "/api/prompts") {
    const { title, content, lib = "" } = await r.json();
    if (
      typeof title !== "string" ||
      !title.trim() ||
      typeof content !== "string" ||
      !content.trim() ||
      typeof lib !== "string"
    )
      return fail("Enter a title and prompt.");
    if (lib) {
      const meta = await sql(
        "SELECT meta FROM accounts WHERE id=?",
        account,
      ).first("meta");
      if (!JSON.parse(meta)?.Libraries?.some((row) => row.id === lib))
        return fail("Library unavailable");
    }
    const id = crypto.randomUUID(),
      now = Date.now();
    const prompt = {
      id,
      title: title.trim(),
      lib,
      messages: [{ role: "User", content }],
      tags: [],
      uses: [],
      history: [],
      created: now,
      updated: now,
      share: "",
    };
    await env.DB.batch([
      sql(
        "INSERT INTO account_prompts(account_id,id,data) VALUES (?,?,?)",
        account,
        id,
        JSON.stringify(prompt),
      ),
      sql("UPDATE accounts SET rev=rev+1 WHERE id=?", account),
    ]);
  } else if (post && path === "/api/use") {
    const { id } = await r.json();
    if (!id) return fail("Missing prompt");
    const [used] = await env.DB.batch([
      sql(
        "UPDATE account_prompts SET data=json_insert(data,'$.uses[#]',?) WHERE account_id=? AND id=?",
        Date.now(),
        account,
        id,
      ),
      sql(
        "UPDATE accounts SET rev=rev+1 WHERE id=? AND EXISTS (SELECT 1 FROM account_prompts WHERE account_id=? AND id=?)",
        account,
        account,
        id,
      ),
    ]);
    if (!used.meta.changes) return fail("Missing prompt", 404);
  } else if (post && path === "/api/library" && web) {
    const { rev, meta, prompts } = await r.json();
    if (!Number.isInteger(rev) || !meta || !Array.isArray(prompts))
      return fail("Invalid library");
    // D1 rolls the whole batch back on a stale revision (rev is NOT NULL).
    const published = await sql(
      "SELECT id,share,json_extract(data,'$.listedAt') listedAt FROM account_prompts WHERE account_id=? AND share IS NOT NULL",
      account,
    ).all();
    const links = new Map(published.results.map((p) => [p.id, p]));
    const writes = [
      sql(
        "UPDATE accounts SET rev=CASE WHEN rev=? THEN rev+1 END, meta=? WHERE id=?",
        rev,
        JSON.stringify(meta),
        account,
      ),
      sql("DELETE FROM account_prompts WHERE account_id=?", account),
    ];
    for (const p of prompts) {
      if (
        !p.id ||
        typeof p.title !== "string" ||
        !Array.isArray(p.messages) ||
        !p.messages.length ||
        p.messages.some(
          (m) => typeof m.content !== "string" || typeof m.role !== "string",
        )
      )
        return fail("Invalid prompt");
      p.share = p.share ? links.get(p.id)?.share || crypto.randomUUID() : "";
      if (p.share && categories.includes(p.community))
        p.listedAt = links.get(p.id)?.listedAt || Date.now();
      else {
        delete p.listedAt;
        delete p.community;
      }
      writes.push(
        sql(
          "INSERT INTO account_prompts(account_id,id,share,data) VALUES(?,?,?,?)",
          account,
          p.id,
          p.share || null,
          JSON.stringify(p),
        ),
      );
    }
    try {
      await env.DB.batch(writes);
    } catch (e) {
      if (e.message.includes("NOT NULL constraint failed: accounts.rev"))
        return fail(
          "Library changed. Review the latest changes and retry.",
          409,
        );
      throw e;
    }
  } else if (path !== "/api/library" || r.method !== "GET")
    return fail("Unavailable", 403);
  const [head, rows, devices] = await env.DB.batch([
    sql("SELECT rev,meta FROM accounts WHERE id=?", account),
    sql(
      "SELECT data FROM account_prompts WHERE account_id=? ORDER BY rowid",
      account,
    ),
    sql(
      "SELECT coalesce(browser,kind) AS kind FROM account_access WHERE account_id=? AND kind!='web' AND expires>?",
      account,
      Date.now(),
    ),
  ]);
  const { rev, meta } = head.results[0];
  const prompts = rows.results.map((x) => JSON.parse(x.data));
  if (!web)
    return json({
      prompts: prompts.map(
        ({ id, title, messages, updated, uses, lib, favorite }) => ({
          id,
          title,
          messages,
          updated,
          uses,
          lib,
          favorite,
        }),
      ),
      meta: { Libraries: JSON.parse(meta)?.Libraries || [] },
    });
  return json({
    rev,
    meta: JSON.parse(meta),
    prompts,
    email,
    support: enabled(env) ? await support(sql,account) : null,
    owner: session.role === "owner",
    account,
    devices: devices.results.map((d) => d.kind),
  });
}
export default {
  async fetch(r, env) {
    let response;
    try {
      response = await handle(r, env);
    } catch (e) {
      console.error(e.name);
      response = fail(
        "Cuebit could not complete that request. Please try again.",
        500,
      );
    }
    const out = new Response(response.body, response);
    const h = out.headers;
    h.set("Cache-Control", "no-store");
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "strict-origin");
    const url = new URL(r.url);
    if (
      url.pathname === "/library" ||
      url.pathname === "/login" ||
      url.pathname.startsWith("/api/") ||
      url.searchParams.has("share") ||
      url.searchParams.has("invite")
    ) h.set("X-Robots-Tag", "noindex, nofollow");
    h.set(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; frame-src https://accounts.google.com; connect-src 'self' https://accounts.google.com; style-src 'self' 'unsafe-inline' https://accounts.google.com; img-src 'self' data: https://*.googleusercontent.com; frame-ancestors 'none'; base-uri 'none'",
    );
    const origin = r.headers.get("Origin");
    if (origin?.startsWith("chrome-extension://")) {
      h.set("Access-Control-Allow-Origin", origin);
      h.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
      h.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    }
    return out;
  },
};
