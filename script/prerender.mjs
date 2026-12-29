import { prompts } from "../src/catalog.js";
import { guides } from "../src/guides.js";
import { mkdirSync } from "node:fs";
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
await build({
  entryPoints: ["src/Site.jsx"],
  bundle: true,
  packages: "external",
  platform: "node",
  format: "esm",
  loader: { ".css": "empty" },
  outfile: "build/site.mjs",
});
const { Resource, Cover, Guide, Directory, Downloads } =
  await import("../build/site.mjs");
const base = "https://getcuebit.com";
const shell = readFileSync("dist/index.html", "utf8");
writeFileSync(
  "dist/library.html",
  shell.replace(
    "<title>",
    '<meta name="robots" content="noindex,nofollow"><title>',
  ),
);
mkdirSync("dist/prompts", { recursive: true });
const pages = [
  ...[...prompts, ...guides].map((p) => [
    p.path,
    Resource,
    p.title + (p.share ? " – AI Prompt" : "") + " | Cuebit",
    p.description,
    p,
  ]),
  [
    "/",
    Cover,
    "Cuebit – Private AI Prompt Storage for Mac and Browser",
    "Get Cuebit to save, search and reuse AI prompts in one private library on the web, Mac, Chrome and Comet. Try the interactive demo without signing in.",
  ],
  [
    "/prompt-library",
    Guide,
    "How to Build a Prompt Library – 3 AI Prompt Templates | Cuebit",
    "Learn how to save, organize and test reusable prompts. Copy templates for meeting notes, comparing sources and editing drafts.",
  ],
  [
    "/downloads",
    Downloads,
    "Download and Pair Cuebit for Mac, Chrome and Comet",
    "Set up the menu bar app and browser extension with your Google account. Pair each device to sync your prompt library.",
  ],
  [
    "/community",
    Directory,
    "Community AI Prompts | Cuebit",
    "Browse publicly shared prompts by category. Members can rate prompts and publish examples from their libraries.",
  ],
  [
    "/privacy",
    null,
    "Cuebit Privacy Policy",
    "How Cuebit handles private prompts, account data, local suggestions, sharing and deletion.",
  ],
];
for (const [path, component, title, description, page] of pages) {
  const url = base + path;
  const file = "dist/" + (path === "/" ? "index" : path.slice(1)) + ".html";
  const markup = component
    ? shell.replace(
        '<div id="root"></div>',
        () =>
          '<div id="root">' +
          renderToString(createElement(component, { page })) +
          "</div>",
      )
    : readFileSync(file, "utf8");
  const schema = {
    "@context": "https://schema.org",
    "@type": path === "/" ? "SoftwareApplication" : "WebPage",
    name: path === "/" ? "Cuebit" : title,
    description,
    url,
    ...(page?.share
      ? {
          mainEntity: {
            "@type": "CreativeWork",
            name: page.title,
            text: page.body,
            genre: page.category,
            author: {
              "@type": "Organization",
              name: "Cuebit",
              url: base + "/",
            },
          },
        }
      : {}),
    image: base + "/preview.jpg",
    ...(path === "/"
      ? {
          applicationCategory: "ProductivityApplication",
          operatingSystem: "macOS, Web, Chrome, Comet",
          alternateName: "Get Cuebit",
          sameAs: [
            "https://github.com/JCarterJohnson/PromptDock",
            "https://www.producthunt.com/products/cuebit",
          ],
          publisher: {
            "@type": "Organization",
            name: "Cuebit",
            url: base + "/",
            logo: base + "/cuebit-logo.png",
          },
        }
      : {}),
  };
  const website = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Cuebit",
    alternateName: ["Get Cuebit", "GetCuebit", "getcuebit.com"],
    url: base + "/",
  };
  writeFileSync(
    file,
    markup.replace(
      /<title>.*?<\/title>/,
      `<title>${title}</title>
<link rel="canonical" href="${url}">
<meta name="description" content="${description}">
<meta property="og:site_name" content="Cuebit">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="${base}/preview.jpg">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(path === "/" ? [website, schema] : schema)}</script>`,
    ),
  );
}
writeFileSync(
  "dist/sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(([path]) => "<url><loc>" + base + path + "</loc></url>").join("\n")}
</urlset>`,
);
