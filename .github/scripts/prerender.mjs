// GitHub Pages: write crawlable copies of published articles and public events
// (news/<slug>/index.html, zurag/<slug>/index.html) so Facebook previews show the real title and photo.
// Runs in GitHub Actions every few minutes; reads public data with the anon key from assets/config.js.
import fs from "node:fs";
import path from "node:path";
import sanitizeHtml from "sanitize-html";

const ROOT = process.cwd();
const cfg = fs.readFileSync(path.join(ROOT, "assets/config.js"), "utf8");
const pick = (k) => (cfg.match(new RegExp(`${k}:\\s*"([^"]+)"`)) ?? [])[1];
const SB = pick("SUPABASE_URL"), KEY = pick("SUPABASE_ANON_KEY"), MEDIA = pick("MEDIA_URL"), SITE = pick("SITE_URL") || "https://baynkhongor.mn";
if (!SB || !KEY) throw new Error("config.js: SUPABASE_URL / SUPABASE_ANON_KEY missing");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const abs = (u) => !u ? `${SITE}/assets/img/og-default.jpg` : /^https?:/.test(u) ? u : u.startsWith("/") ? SITE + u : MEDIA + u;
const text = (h) => sanitizeHtml(h ?? "", { allowedTags: [], allowedAttributes: {} }).replace(/\s+/g, " ").trim();
const clean = (h) => sanitizeHtml(h ?? "", {
  allowedTags: ["p", "br", "h2", "h3", "strong", "b", "em", "i", "u", "a", "ul", "ol", "li", "blockquote", "figure", "figcaption", "img", "hr"],
  allowedAttributes: { a: ["href"], img: ["src", "alt"] }, allowedSchemes: ["https", "http", "mailto", "tel"],
});
async function q(table, query) {
  const r = await fetch(`${SB}/rest/v1/${table}?${query}`, { headers: { apikey: KEY, authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error(`${table}: ${r.status} ${await r.text()}`);
  return r.json();
}

const shell = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
function page(m) {
  const head = [
    `<title>${esc(m.title)} | Baynkhongor.mn</title>`,
    `<meta name="description" content="${esc(m.desc)}">`,
    `<link rel="canonical" href="${esc(m.url)}">`,
    `<meta property="og:type" content="${m.type}">`,
    `<meta property="og:site_name" content="Baynkhongor.mn">`,
    `<meta property="og:title" content="${esc(m.title)}">`,
    `<meta property="og:description" content="${esc(m.desc)}">`,
    `<meta property="og:url" content="${esc(m.url)}">`,
    `<meta property="og:image" content="${esc(m.image || `${SITE}/assets/img/og-default.jpg`)}">`,
    `<meta property="og:locale" content="mn_MN">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    m.jsonld ? `<script type="application/ld+json">${JSON.stringify(m.jsonld).replace(/</g, "\\u003c")}</script>` : "",
  ].filter(Boolean).join("\n");
  return shell
    .replace(/<!--BK:HEAD-->[\s\S]*?<!--\/BK:HEAD-->/, `<!--BK:HEAD-->\n${head}\n<!--/BK:HEAD-->`)
    .replace("<!--BK:BODY-->", `<!--BK:BODY--><div id="prerender">${m.body}</div>`);
}
function write(rel, html) {
  const f = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  if (fs.existsSync(f) && fs.readFileSync(f, "utf8") === html) return false;
  fs.writeFileSync(f, html);
  return true;
}

const now = new Date().toISOString();
const [arts, evs] = await Promise.all([
  q("articles", `select=slug,title,lede,body,cover_url,cover_caption,published_at,updated_at&status=eq.published&published_at=lte.${now}&order=published_at.desc&limit=3000`),
  // events_list: published events incl. code-protected ones (those come without a cover)
  fetch(`${SB}/rest/v1/rpc/events_list`, { method: "POST", headers: { apikey: KEY, authorization: `Bearer ${KEY}`, "content-type": "application/json" }, body: JSON.stringify({ p_limit: 300 }) })
    .then((r) => (r.ok ? r.json() : [])).catch(() => []),
]);
let changed = 0;
const keep = { news: new Set(), zurag: new Set() };
for (const a of arts) {
  if (!/^[a-z0-9-]+$/.test(a.slug)) continue;
  keep.news.add(a.slug);
  const url = `${SITE}/news/${a.slug}`;
  const desc = (a.lede && a.lede !== a.title ? a.lede : text(a.body)).slice(0, 200);
  changed += write(`news/${a.slug}/index.html`, page({
    title: a.title, desc, image: abs(a.cover_url), url, type: "article",
    body: `<article><h1>${esc(a.title)}</h1>${a.cover_url ? `<img src="${esc(abs(a.cover_url))}" alt="${esc(a.cover_caption || a.title)}">` : ""}${clean(a.body)}</article>`,
    jsonld: { "@context": "https://schema.org", "@type": "NewsArticle", headline: a.title, datePublished: a.published_at, dateModified: a.updated_at, image: [abs(a.cover_url)], publisher: { "@type": "Organization", name: "Baynkhongor.mn" } },
  }));
}
for (const e of evs) {
  if (!/^[a-z0-9-]+$/.test(e.slug)) continue;
  keep.zurag.add(e.slug);
  const desc = `${e.event_date ?? ""} · ${e.place ?? "Баянхонгор"} · ${e.photo_count ?? 0} зураг. ${e.is_private ? "Кодтой эвент: зохион байгуулагчаас авсан кодоороо нээнэ." : "Өөрийн зургийг царайгаараа хайж олоорой."}`;
  changed += write(`zurag/${e.slug}/index.html`, page({ title: e.name, desc, image: abs(e.preview_key), url: `${SITE}/zurag/${e.slug}`, type: "website", body: `<h1>${esc(e.name)}</h1><p>${esc(desc)}</p>` }));
}
// unpublished / deleted → remove the static copy
for (const dir of ["news", "zurag"]) {
  const d = path.join(ROOT, dir);
  if (!fs.existsSync(d)) continue;
  for (const s of fs.readdirSync(d)) if (!keep[dir].has(s)) { fs.rmSync(path.join(d, s), { recursive: true, force: true }); changed++; }
}
const urls = ["/", "/medee", "/video", "/zurag", "/about"].map((u) => `<url><loc>${SITE}${u}</loc></url>`)
  .concat(arts.map((a) => `<url><loc>${SITE}/news/${a.slug}</loc><lastmod>${String(a.updated_at).slice(0, 10)}</lastmod></url>`))
  .concat(evs.map((e) => `<url><loc>${SITE}/zurag/${e.slug}</loc></url>`));
changed += write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>\n`);
console.log(`articles ${arts.length}, events ${evs.length}, changed ${changed}`);
