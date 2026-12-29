// Deploy the existing project. Create the D1 schema only once, separately.
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
const {
  CLOUDFLARE_API_TOKEN: token,
  CLOUDFLARE_ACCOUNT_ID: account,
  PROMPTDOCK_DB: db,
  GOOGLE_CLIENT_ID,
  OWNER_EMAIL,
} = process.env;
if (!token || !account || !db || !GOOGLE_CLIENT_ID || !OWNER_EMAIL)
  throw Error("Set the five deployment variables in README.md.");
const root =
  "https://api.cloudflare.com/client/v4/accounts/" + account + "/workers";
const worker = "/scripts/promptdock";
async function send(path, method, body, auth = token) {
  const headers = { Authorization: "Bearer " + auth };
  if (!(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(root + path, { method, headers, body });
  const data = await response.json();
  if (!data.success)
    throw Error(path + " " + data.errors?.map((e) => e.message).join(", "));
  return data.result;
}
const manifest = {},
  files = new Map();
const mime = {
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  png: "image/png",
  ico: "image/x-icon",
  jpg: "image/jpeg",
  xml: "application/xml",
  txt: "text/plain",
};
for (const entry of readdirSync("dist", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!entry.isFile()) continue;
  const path = entry.parentPath + "/" + entry.name;
  const bytes = readFileSync(path);
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 32);
  manifest[path.slice("dist".length)] = { size: bytes.length, hash };
  files.set(
    hash,
    new Blob([bytes.toString("base64")], {
      type: mime[entry.name.split(".").pop()] || "application/octet-stream",
    }),
  );
}
const session = await send(worker + "/assets-upload-session", "POST", {
  manifest,
});
let jwt = session.jwt;
for (const bucket of session.buckets || []) {
  const data = new FormData();
  for (const hash of bucket) data.append(hash, files.get(hash), hash);
  const result = await send(
    "/assets/upload?base64=true",
    "POST",
    data,
    session.jwt,
  );
  if (result?.jwt) jwt = result.jwt;
}
const metadata = {
  keep_bindings: ["secret_text"],
  main_module: "worker.mjs",
  compatibility_date: "2026-12-24",
  bindings: [
    { type: "d1", name: "DB", id: db },
    { type: "assets", name: "ASSETS" },
    { type: "plain_text", name: "GOOGLE_CLIENT_ID", text: GOOGLE_CLIENT_ID },
    { type: "plain_text", name: "REGISTRATION_OPEN", text: "true" },
    { type: "plain_text", name: "OWNER_EMAIL", text: OWNER_EMAIL },
  ],
  assets: { jwt, config: { run_worker_first: true } },
  observability: {
    enabled: true,
    head_sampling_rate: 0.01,
    logs: { enabled: true, invocation_logs: false },
    traces: { enabled: true, head_sampling_rate: 0.01 },
  },
};
const form = new FormData();
form.append(
  "metadata",
  new Blob([JSON.stringify(metadata)], { type: "application/json" }),
);
form.append(
  "worker.mjs",
  new Blob([readFileSync("build/worker.mjs")], {
    type: "application/javascript+module",
  }),
  "worker.mjs",
);
const result = await send(worker, "PUT", form);
await send(worker + "/subdomain", "POST", {
  enabled: true,
  previews_enabled: false,
});
console.log("Cuebit deployed", result.deployment_id);
