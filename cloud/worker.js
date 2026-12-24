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
  if (
    !claims.email_verified ||
    claims.email?.toLowerCase() !== env.OWNER_EMAIL.toLowerCase()
  )
    return fail("This private preview is limited to the owner.", 403);
  const owner = await sql(
    "UPDATE library SET owner=COALESCE(owner,?) WHERE id=1 RETURNING owner",
    claims.sub,
  ).first("owner");
  if (owner !== claims.sub) return fail("Different account.", 403);
  const token = crypto.randomUUID() + crypto.randomUUID(),
    age = 30 * 86400;
  await env.DB.batch([
    sql("DELETE FROM access WHERE expires<=?", Date.now()),
    sql(
      "INSERT INTO access VALUES (?,?,?)",
      await digest(token),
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
    const data = await sql("SELECT data FROM prompts WHERE share=?", id).first(
      "data",
    );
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
  const kind =
    hash &&
    (await sql(
      "SELECT kind FROM access WHERE digest=? AND expires>?",
      hash,
      Date.now(),
    ).first("kind"));
  if (!kind || Boolean(auth) === (kind === "web"))
    return json({ login: true, client: env.GOOGLE_CLIENT_ID }, 401);
  const web = kind === "web";
  if (
    post &&
    (r.headers.get("Content-Type") !== "application/json" ||
      (web && r.headers.get("Origin") !== url.origin))
  )
    return fail("Invalid origin or content type", 403);
  if (post && web && path === "/api/logout") {
    await sql("DELETE FROM access WHERE digest=?", hash).run();
    return new Response("true", {
      headers: { "Set-Cookie": sessionCookie("", 0) },
    });
  }
  if (post && web && path === "/api/device") {
    const { action, device } = await r.json();
    if (!["Mac", "Chrome"].includes(device)) return fail("Unknown device");
    const drop = sql("DELETE FROM access WHERE kind=?", device);
    if (action === "revoke") {
      await drop.run();
      return json(true);
    }
    if (action !== "connect") return fail("Unknown action");
    const secret = crypto.randomUUID() + crypto.randomUUID();
    await env.DB.batch([
      drop,
      sql(
        "INSERT INTO access VALUES (?,?,?)",
        await digest(secret),
        device,
        Date.now() + 365 * 86400000,
      ),
    ]);
    return json({ secret });
  }
  if (post && path === "/api/use") {
    const { id } = await r.json();
    if (!id) return fail("Missing prompt");
    await env.DB.batch([
      sql("UPDATE library SET rev=rev+1 WHERE id=1"),
      sql(
        "UPDATE prompts SET data=json_insert(data,'$.uses[#]',?) WHERE id=?",
        Date.now(),
        id,
      ),
    ]);
  } else if (post && path === "/api/library" && web) {
    const { rev, meta, prompts } = await r.json();
    if (!Number.isInteger(rev) || !meta || !Array.isArray(prompts))
      return fail("Invalid library");
    // D1 rolls the whole batch back on a stale revision (rev is NOT NULL).
    const writes = [
      sql(
        "UPDATE library SET rev=CASE WHEN rev=? THEN rev+1 END, meta=? WHERE id=1",
        rev,
        JSON.stringify(meta),
      ),
      sql("DELETE FROM prompts"),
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
      if (p.share && !/^[0-9a-f-]{36}$/.test(p.share))
        return fail("Invalid share link");
      writes.push(
        sql(
          "INSERT INTO prompts(id,share,data) VALUES(?,?,?)",
          p.id,
          p.share || null,
          JSON.stringify(p),
        ),
      );
    }
    try {
      await env.DB.batch(writes);
    } catch (e) {
      if (e.message.includes("NOT NULL constraint failed: library.rev"))
        return fail(
          "Library changed. Review the latest changes and retry.",
          409,
        );
      throw e;
    }
  } else if (path !== "/api/library" || r.method !== "GET")
    return fail("Unavailable", 403);
  const [head, rows, devices] = await env.DB.batch([
    sql("SELECT rev,meta FROM library WHERE id=1"),
    sql("SELECT data FROM prompts ORDER BY rowid"),
    sql("SELECT kind FROM access WHERE kind!='web' AND expires>?", Date.now()),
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
    email: env.OWNER_EMAIL,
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
