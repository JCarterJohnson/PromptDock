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
      "Google sign-in could not be verified. Return to PromptDock and retry.",
      403,
    );
  }
  if (claims.email_verified !== true || !claims.email)
    return fail("Verified Google email required.", 403);
  // Only an empty deployment may bootstrap its initial owner by email.
  // All returning users are identified by Google's immutable subject.
  const email = claims.email.toLowerCase();
  let account = await sql(
    "SELECT id FROM accounts WHERE google_sub=?",
    claims.sub,
  ).first("id");
  if (!account) {
    const open = env.REGISTRATION_OPEN === "true";
    const bootstrap = email === env.OWNER_EMAIL.toLowerCase();
    account = await sql(
      "INSERT INTO accounts(google_sub,email) SELECT ?,? WHERE ? OR (? AND NOT EXISTS(SELECT 1 FROM accounts)) ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email RETURNING id",
      claims.sub,
      email,
      Number(open),
      Number(bootstrap),
    ).first("id");
    if (!account)
      return fail(
        "Registration is closed. Sign in with an existing account.",
        403,
      );
  }
  const token = crypto.randomUUID() + crypto.randomUUID(),
    age = 30 * 86400;
  await env.DB.batch([
    sql("UPDATE accounts SET email=? WHERE id=?", email, account),
    sql(
      "DELETE FROM account_access WHERE account_id=? AND expires<=?",
      account,
      Date.now(),
    ),
    sql(
      "INSERT INTO account_access(digest,account_id,kind,expires) VALUES (?,?,?,?)",
      await digest(token),
      account,
      "web",
      Date.now() + age * 1000,
    ),
  ]);
  return new Response(null, {
    status: 303,
    headers: { Location: "/", "Set-Cookie": sessionCookie(token, age) },
  });
}
async function handle(r, env) {
  const url = new URL(r.url),
    path = url.pathname,
    post = r.method === "POST";
  const sql = (q, ...args) =>
    args.length ? env.DB.prepare(q).bind(...args) : env.DB.prepare(q);
  if (path === "/login" && post) return login(r, env, sql);
  if (!path.startsWith("/api/")) return env.ASSETS.fetch(r);
  if (r.method === "OPTIONS") return new Response(null, { status: 204 });
  if (path === "/api/public" && r.method === "GET") {
    const id = url.searchParams.get("id");
    if (!id) return fail("Missing link", 404);
    const data = await sql(
      "SELECT data FROM account_prompts WHERE share=?",
      id,
    ).first("data");
    if (!data) return fail("Unpublished", 404);
    const { title, messages } = JSON.parse(data);
    return json({
      title,
      messages: messages.map(({ role, content }) => ({ role, content })),
    });
  }
  const auth = r.headers.get("Authorization");
  const token = auth
    ? auth.match(/^Bearer (.+)$/)?.[1]
    : cookie(r, sessionName);
  const hash = token && (await digest(token));
  const session =
    hash &&
    (await sql(
      "SELECT t.kind,a.id,a.email FROM account_access t JOIN accounts a ON a.id=t.account_id WHERE t.digest=? AND t.expires>?",
      hash,
      Date.now(),
    ).first());
  if (!session || Boolean(auth) === (session.kind === "web"))
    return json({ login: true, client: env.GOOGLE_CLIENT_ID }, 401);
  const { kind, id: account, email } = session;
  const web = kind === "web";
  // The cookie authenticates the user. The header only detects stale tabs.
  if (web && post && r.headers.get("X-PromptDock-Account") !== account)
    return fail("Account changed. Reload PromptDock before continuing.", 409);
  if (
    post &&
    (r.headers.get("Content-Type") !== "application/json" ||
      (web && r.headers.get("Origin") !== url.origin))
  )
    return fail("Invalid origin or content type", 403);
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
    if (!["Mac", "Chrome"].includes(device)) return fail("Unknown device");
    const drop = sql(
      "DELETE FROM account_access WHERE account_id=? AND kind=?",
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
        "INSERT INTO account_access(digest,account_id,kind,expires) VALUES (?,?,?,?)",
        await digest(secret),
        account,
        device,
        Date.now() + 365 * 86400000,
      ),
    ]);
    return json({ secret });
  }
  if (post && path === "/api/use") {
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
      "SELECT id,share FROM account_prompts WHERE account_id=? AND share IS NOT NULL",
      account,
    ).all();
    const links = new Map(published.results.map((p) => [p.id, p.share]));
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
      p.share = p.share ? links.get(p.id) || crypto.randomUUID() : "";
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
      "SELECT kind FROM account_access WHERE account_id=? AND kind!='web' AND expires>?",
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
        "PromptDock could not complete that request. Please try again.",
        500,
      );
    }
    const out = new Response(response.body, response);
    const h = out.headers;
    h.set("Cache-Control", "no-store");
    h.set("X-Content-Type-Options", "nosniff");
    h.set("Referrer-Policy", "strict-origin");
    h.set("X-Robots-Tag", "noindex, nofollow");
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
