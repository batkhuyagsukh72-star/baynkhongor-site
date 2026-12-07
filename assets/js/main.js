// Baynkhongor.mn — public site: router, chrome, news views. Photo marketplace, studio and admin load on demand.
import { $, $$, ago, copy, dateMn, esc, monthName, toast, TOPICS, SOUMS, videoEmbed, videoThumb, isVertical, store, after, resetAfter, flushAfter } from "./util.js?v=1796644311";
import { sb, media, rpc, cart } from "./api.js?v=1796644311";
import { C, loadContent, logoSrc, siteImg } from "./content.js?v=1796644311";
import { initTracking, pageView } from "./track.js?v=1796644311";

const app = $("#app");
const NAV = () => [["/", C.nav.home], ["/medee", C.nav.news], ["/video", C.nav.video], ["/zurag", C.nav.photos]];
const ART_COLS = "id, slug, title, lede, cover_url, topic, soum, video_url, featured, breaking, published_at, views";

/* ───────── router ───────── */
let renderSeq = 0;
export function go(path, { replace = false } = {}) {
  if (replace) history.replaceState(null, "", path); else history.pushState(null, "", path);
  render().then(() => window.scrollTo(0, 0));
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute("download")) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || /\.\w{2,5}$/.test(u.pathname)) return;
  if (u.pathname === location.pathname && u.search === location.search && u.hash) return;
  e.preventDefault();
  go(u.pathname + u.search + u.hash);
});
window.addEventListener("popstate", () => render());

function navKey(p) {
  if (p === "/") return "/";
  if (p.startsWith("/medee") || p.startsWith("/news")) return "/medee";
  if (p.startsWith("/video")) return "/video";
  if (/^\/(zurag|sags|minii-zurag|studio)/.test(p)) return "/zurag";
  return "";
}
function chrome(p) {
  const k = navKey(p);
  $("#nav").innerHTML = NAV().map(([h, t]) => `<a href="${h}" class="${h === "/zurag" ? "zur " : ""}${h === k ? "on" : ""}"${h === k ? ' aria-current="page"' : ""}>${esc(t)}</a>`).join("");
  $("#fcats").innerHTML = NAV().map(([h, t]) => `<a href="${h}">${esc(t)}</a>`).join("");
  $(".about-btn")?.classList.toggle("on", p === "/about");
}

export async function render() {
  const seq = ++renderSeq;
  resetAfter();
  const p = decodeURIComponent(location.pathname.replace(/\/+$/, "")) || "/";
  const q = new URLSearchParams(location.search);
  document.body.classList.remove("is-admin");
  chrome(p);
  let m, html;
  try {
    if (p === "/") html = await vHome();
    else if (p === "/medee") html = await vList(q);
    else if (p === "/video") html = await vVideo();
    else if ((m = p.match(/^\/news\/([a-z0-9-]+)$/))) html = await vArticle(m[1]);
    else if (p === "/about") html = vAbout();
    else if (p === "/nuuts") html = vPrivacy();
    else if (/^\/(zurag|sags|minii-zurag)(\/|$)/.test(p)) { const mod = await import("./photo.js?v=1796644311"); html = await mod.view(p, q); }
    else if (p === "/studio" || p.startsWith("/studio/")) { const mod = await import("./studio.js?v=1796644311"); html = await mod.view(p, q); }
    else if (p === "/admin" || p.startsWith("/admin/")) { const mod = await import("./admin.js?v=1796644311"); html = await mod.view(p, q); }
    else html = v404();
  } catch (e) {
    console.error(e);
    html = `<div class="wrap"><div class="empty"><h2 style="color:var(--ink);font-size:28px">Ачаалж чадсангүй</h2><span>${esc(e.message || "Сүлжээний алдаа")}</span><button class="btn pri" onclick="location.reload()">Дахин ачаалах</button></div></div>`;
  }
  if (seq !== renderSeq) return;
  if (typeof html === "string") app.innerHTML = html;
  flushAfter();
  document.dispatchEvent(new CustomEvent("rendered", { detail: { path: p } }));
  pageView(p);
}

export function setMeta(title, desc) {
  document.title = title ? `${title} | ${C.brand.name}` : C.seo.title;
  const d = document.querySelector('meta[name="description"]');
  if (d) d.setAttribute("content", (desc || C.seo.description).slice(0, 200));
}

/* ───────── shared bits ───────── */
const img = (src, alt, extra = "") => `<img src="${esc(src)}" alt="${esc(alt)}" ${extra} decoding="async">`;
const topicTag = (t) => `<span class="tag" style="color:var(--cat-${esc(t)}, var(--teal))">${esc(TOPICS[t] ?? "Мэдээ")}</span>`;
const playIco = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#fff"/><path d="M10 8l6 4-6 4z" fill="#111"/></svg>';
const href = (a) => `/news/${a.slug}`;

let adCache = null;
async function ads() {
  if (adCache) return adCache;
  const { data } = await sb.from("ad_slots").select("*").eq("active", true);
  adCache = Object.fromEntries((data ?? []).map((a) => [a.slot, a]));
  return adCache;
}
function ad(slots, slot, size) {
  const a = slots[slot];
  if (a?.image_url) return `<a class="adreal" href="${esc(a.link_url || "#")}" target="_blank" rel="sponsored noopener" style="display:block;border-radius:var(--r);overflow:hidden">${img(media(a.image_url), "Реклам", 'style="width:100%"')}</a>`;
  return `<a class="ad" href="/about#reklam">${esc(C.about.ad_title)} · ${size} · ${esc(C.about.phone)}</a>`;
}

async function ticker() {
  const since = new Date(Date.now() - 3 * 86400_000).toISOString();
  let { data } = await sb.from("articles").select("slug, title").eq("status", "published").eq("breaking", true).gte("published_at", since).order("published_at", { ascending: false }).limit(8);
  if (!data?.length) ({ data } = await sb.from("articles").select("slug, title").eq("status", "published").order("published_at", { ascending: false }).limit(6));
  if (!data?.length) return;
  const items = data.map((a) => `<a href="${href(a)}">${esc(a.title)}</a>`).join("<span aria-hidden=\"true\">•</span>");
  $("#run").innerHTML = items + '<span aria-hidden="true">•</span>' + items;
  $("#ticker").hidden = false;
}

/* ───────── views ───────── */
async function vHome() {
  setMeta(null);
  const now = new Date(), y = now.getFullYear(), mo = now.getMonth();
  const first = `${y}-${String(mo + 1).padStart(2, "0")}-01`;
  const next = mo === 11 ? `${y + 1}-01-01` : `${y}-${String(mo + 2).padStart(2, "0")}-01`;
  const week = new Date(Date.now() - 7 * 86400_000).toISOString();
  const [{ data: arts }, { data: local }, { data: popular }, { data: evs }, slots] = await Promise.all([
    sb.from("articles").select(ART_COLS).eq("status", "published").order("published_at", { ascending: false }).limit(30),
    sb.from("local_events").select("*").gte("starts_on", first).lt("starts_on", next).order("starts_on").limit(7),
    sb.from("articles").select("slug, title").eq("status", "published").gte("published_at", week).order("views", { ascending: false }).limit(5),
    rpc("events_list", { p_limit: 8 }).then((data) => ({ data: (data ?? []).map((e) => ({ ...e, cover: e.preview_key ? { thumb_key: e.thumb_key, preview_key: e.preview_key } : null })) }), () => ({ data: [] })),
    ads(),
  ]);
  const A = arts ?? [];
  if (!A.length) {
    // Before the first article: a welcome banner and feature tiles, all editable from Админ → Сайтын агуулга.
    const H = C.home, hero = siteImg(C.images.hero), link = (u) => esc(u || "/");
    const tiles = (H.tiles ?? []).filter((t) => t.title);
    return `<div class="wrap"><section class="welcome${hero ? "" : " noimg"}">${hero ? `<img src="${esc(hero)}" alt="" fetchpriority="high" width="1344" height="752">` : ""}<div class="tx">${H.empty_eyebrow ? `<span class="wel-eb">${esc(H.empty_eyebrow)}</span>` : ""}<h1>${esc(H.empty_title)}</h1><p>${esc(H.empty_text)}</p><div style="display:flex;gap:10px;flex-wrap:wrap">${H.hero_btn ? `<a class="btn amb" href="${link(H.hero_btn_url)}">${esc(H.hero_btn)}</a>` : ""}${H.hero_btn2 ? `<a class="btn" style="background:rgba(255,255,255,.16);color:#fff;border:1px solid rgba(255,255,255,.35)" href="${link(H.hero_btn2_url)}">${esc(H.hero_btn2)}</a>` : ""}</div></div></section>
      ${tiles.length ? `<div class="wfeat">${tiles.map((t) => { const im = siteImg(t.image); return `<a href="${link(t.url)}">${im ? `<img src="${esc(im)}" alt="" loading="lazy" width="720" height="484">` : ""}<span>${esc(t.title)}${t.text ? `<small>${esc(t.text)}</small>` : ""}</span></a>`; }).join("")}</div>` : ""}
      <section class="soum"><div class="in"><div><span class="eyebrow">${esc(C.home.soum_eyebrow)}</span><h2 style="margin-top:6px">${esc(C.home.soum_title)}</h2><p style="color:var(--muted);margin-top:8px;max-width:38ch">${esc(C.home.soum_text)}</p></div><div class="soums">${SOUMS.map((s) => `<a href="/medee?s=${encodeURIComponent(s)}">${esc(s)}</a>`).join("")}</div></div></section></div>`;
  }
  const lead = A.find((a) => a.featured) ?? A[0];
  const rest = A.filter((a) => a !== lead);
  const loc = rest.find((a) => a.topic === "oron-nutag") ?? rest[0] ?? lead;
  const strip = rest.filter((a) => a !== loc).slice(0, 4);
  const vids = A.filter((a) => a.video_url).slice(0, 6);
  const today = now.getDate();

  let h = `<div class="wrap"><div class="hero3">
    <a class="hero-main" href="${href(lead)}">${img(media(lead.cover_url), lead.title, 'fetchpriority="high"')}<div class="tx"><div class="kicker"><span class="pill red">${esc(C.home.featured_label)}</span><span class="pill" style="background:rgba(255,255,255,.18);color:#fff">${esc(TOPICS[lead.topic] ?? "Мэдээ")}</span></div><h1>${esc(lead.title)}</h1>${lead.lede ? `<p>${esc(lead.lede)}</p>` : ""}<span class="meta" style="color:rgba(255,255,255,.78)">${ago(lead.published_at)} · Baynkhongor.mn</span></div></a>
    <div class="onair"><a class="scr" href="${href(loc)}">${img(media(loc.cover_url), loc.title)}<span class="live loc">${esc(TOPICS[loc.topic] ?? "Мэдээ")}</span><span class="now">${esc(loc.title)}</span></a>
    <div class="mev"><span class="eb">${esc(C.home.local_eyebrow)} · ${monthName(mo)}</span><h3>${esc(C.home.local_title)}</h3>${
      (local ?? []).length ? local.map((e) => { const d = new Date(e.starts_on).getDate(); return `<a class="ev-i${d < today ? " past" : ""}" href="${esc(e.link_url || "/medee?t=oron-nutag")}"><span class="d"><b class="num">${d}</b><small>${mo + 1} сар</small></span><span style="min-width:0;flex:1"><span class="t">${esc(e.title)}</span><span class="p">${esc([e.place, e.topic].filter(Boolean).join(" · "))}</span></span>${e.image_url ? `<img class="th" src="${esc(media(e.image_url))}" alt="" loading="lazy" width="52" height="40">` : ""}</a>`; }).join("")
      : `<p style="color:var(--band-muted);font-size:14px;padding:8px 0">${esc(C.home.local_empty)}</p>`
    }<a class="all" href="/medee?t=oron-nutag">${esc(C.home.local_link)}</a></div></div></div>`;
  if (strip.length) h += `<div class="strip4">${strip.map((n) => `<a class="mini" href="${href(n)}"><div class="ph">${img(media(n.cover_url), n.title, 'loading="lazy"')}</div>${topicTag(n.topic)}<h3>${esc(n.title)}</h3><span class="meta">${ago(n.published_at)}</span></a>`).join("")}</div>`;
  h += `<section class="soum"><div class="in"><div><span class="eyebrow">${esc(C.home.soum_eyebrow)}</span><h2 style="margin-top:6px">${esc(C.home.soum_title)}</h2><p style="color:var(--muted);margin-top:8px;max-width:38ch">${esc(C.home.soum_text)}</p></div><div class="soums">${SOUMS.map((s) => `<a href="/medee?s=${encodeURIComponent(s)}">${esc(s)}</a>`).join("")}</div></div></section></div>`;
  if (vids.length) h += `<div class="vband" style="margin-top:36px"><div class="wrap"><div class="sec-h"><h2>${esc(C.home.video_title)}</h2><a href="/video">Бүх видео →</a></div><div class="rail">${vids.map((n) => `<a class="vcard" href="${href(n)}"><div class="vthumb">${img(videoThumb(n, media), n.title, 'loading="lazy"')}<span class="play">${playIco}Үзэх</span></div><h3>${esc(n.title)}</h3><span class="meta">${ago(n.published_at)}</span></a>`).join("")}</div></div></div>`;
  const ev = evs ?? [];
  // collage: one cover per event (newest first, at most 4), each opens that event; site images when no event has photos yet
  const shown = ev.filter((e) => e.cover?.preview_key || e.is_private).slice(0, 4);
  const lockSvg = '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  const promo = [C.images.promo1, C.images.promo2, C.images.promo3].map(siteImg).filter(Boolean);
  const collage = shown.length
    ? `<div class="collage n${shown.length}">${shown.map((e, i) => `<a class="p p${i + 1}" href="/zurag/${esc(e.slug)}" title="${esc(e.name)}" aria-label="${esc(e.name)} — ${e.photo_count} зураг">${e.is_private ? `<span class="lockp">${lockSvg}</span>` : img(media(e.cover.preview_key), "", 'loading="lazy"')}<span class="cap"><b>${esc(e.name)}</b><small>${e.is_private ? "кодтой · " : ""}${e.photo_count.toLocaleString("en-US")} зураг${e.is_free ? " · үнэгүй" : ""}</small></span></a>`).join("")}</div>`
    : `<div class="collage n3" aria-hidden="true">${[0, 1, 2].map((i) => `<div class="p p${i + 1}">${img(promo.length ? promo[i % promo.length] : media(""), "")}</div>`).join("")}</div>`;
  h += `<div class="wrap"><section class="block"><div class="zshow"><div><span class="pill" style="background:#1C1200;color:#F2B23A">${esc(C.home.promo_badge)}</span><h2 style="margin-top:14px">${esc(C.home.promo_title)}</h2><p>${esc(C.home.promo_text)}</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:20px">${ev[0] ? `<a class="btn" style="background:#1C1200;color:#fff" href="/zurag/${esc(ev[0].slug)}?face=1">${esc(C.home.promo_btn)}</a>` : ""}<a class="btn" style="background:#fff;color:#1C1200" href="/zurag">${esc(C.home.promo_btn2)}</a></div></div>
    ${collage}</div></section>`;
  const pop = (popular ?? []).length ? popular : A.slice(0, 5);
  h += `<section class="block duo"><div><div class="sec-h"><h2>${esc(C.home.latest_title)}</h2><a href="/medee">Бүгд →</a></div><div class="tl">${A.slice(0, 8).map((n) => `<a href="${href(n)}"><span class="when">${ago(n.published_at)}</span><div style="display:grid;gap:4px">${topicTag(n.topic)}<h3>${esc(n.title)}</h3></div></a>`).join("")}</div></div>
    <div><div class="sec-h"><h2>${esc(C.home.popular_title)}</h2></div><div class="rank">${pop.map((n, i) => `<a href="${href(n)}"><b>${i + 1}</b><h3>${esc(n.title)}</h3></a>`).join("")}</div><div style="margin-top:16px">${ad(slots, "home-side", "300×250")}</div></div></section>`;
  h += `${ad(slots, "home-wide", "970×90")}</div>`;
  return h;
}

function card(n) {
  return `<a class="card" href="${href(n)}"><div class="ph">${img(media(n.cover_url), n.title, 'loading="lazy"')}</div>${topicTag(n.topic)}<h3>${esc(n.title)}</h3>${n.lede ? `<p>${esc(n.lede)}</p>` : ""}<span class="meta">${ago(n.published_at)}${n.soum ? " · " + esc(n.soum) : ""}</span></a>`;
}

async function listQuery(q, before) {
  let r = sb.from("articles").select(ART_COLS).eq("status", "published").order("published_at", { ascending: false }).limit(24);
  if (q.get("t") && TOPICS[q.get("t")]) r = r.eq("topic", q.get("t"));
  if (q.get("s")) r = r.eq("soum", q.get("s"));
  if (q.get("v")) r = r.not("video_url", "is", null);
  if (before) r = r.lt("published_at", before);
  const { data, error } = await r;
  if (error) throw error;
  return data ?? [];
}

async function vList(q) {
  const t = q.get("t"), s = q.get("s");
  setMeta(s ? `${s} сумын мэдээ` : TOPICS[t] ?? "Мэдээ");
  const list = await listQuery(q);
  const chips = [["", "Бүгд"], ...Object.entries(TOPICS)].map(([k, v]) => `<a class="chip ${(t ?? "") === k && !s ? "on" : ""}" href="/medee${k ? "?t=" + k : ""}">${v}</a>`).join("");
  const sel = `<select class="inp" id="soumSel" style="width:auto;padding:6px 10px" aria-label="Сум"><option value="">Бүх сум</option>${SOUMS.map((x) => `<option ${x === s ? "selected" : ""}>${x}</option>`).join("")}</select>`;
  after(() => {
    $("#soumSel")?.addEventListener("change", (e) => go(e.target.value ? `/medee?s=${encodeURIComponent(e.target.value)}` : "/medee"));
    bindMore(q);
  });
  return `<div class="wrap"><section class="block"><div class="sec-h"><h2>${esc(s ? s + " сум" : TOPICS[t] ?? "Мэдээ")}</h2><span class="meta">Мэдээ, сурвалжлага, ярилцлага</span></div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:18px"><div class="chips">${chips}</div>${sel}</div>
    ${list.length ? `<div class="cards" id="cards">${list.map(card).join("")}</div>${list.length === 24 ? `<div class="more"><button class="btn out" id="moreBtn" data-before="${esc(list.at(-1).published_at)}">Цааш үзэх</button></div>` : ""}` : `<div class="empty"><b style="color:var(--ink)">Одоогоор мэдээ алга</b><span>Өөр ангилал сонгоод үзээрэй.</span></div>`}
  </section></div>`;
}
function bindMore(q) {
  const b = $("#moreBtn");
  if (!b) return;
  b.onclick = async () => {
    b.disabled = true; b.textContent = "Ачаалж байна…";
    const more = await listQuery(q, b.dataset.before);
    $("#cards").insertAdjacentHTML("beforeend", more.map(card).join(""));
    if (more.length < 24) b.parentElement.remove();
    else { b.dataset.before = more.at(-1).published_at; b.disabled = false; b.textContent = "Цааш үзэх"; }
  };
}

async function vVideo() {
  setMeta("Видео", "Баянхонгорын видео сурвалжлага");
  const q = new URLSearchParams("v=1");
  const list = await listQuery(q);
  after(() => bindMore(q));
  return `<div class="vband" style="margin-top:0"><div class="wrap"><div class="sec-h"><h2>Видео</h2><span class="meta" style="color:var(--band-muted)">Сурвалжлага, ярилцлага, шууд дамжуулалтын бичлэг</span></div>
    ${list.length ? `<div class="vgrid" id="cards">${list.map((n) => `<a class="vcard" href="${href(n)}"><div class="vthumb">${img(videoThumb(n, media), n.title, 'loading="lazy"')}<span class="play">${playIco}Үзэх</span></div><h3>${esc(n.title)}</h3><span class="meta">${ago(n.published_at)}</span></a>`).join("")}</div>` : `<div class="empty" style="color:var(--band-muted)">Видео удахгүй нэмэгдэнэ.</div>`}
  </div></div>`;
}

async function vArticle(slug) {
  const { data: a } = await sb.from("articles").select("*").eq("slug", slug).maybeSingle();
  if (!a) return v404();
  setMeta(a.title, a.lede || "");
  const seen = store.get("bk-seen", []);
  if (!seen.includes(a.id)) { rpc("increment_view", { p_article: a.id }).catch(() => {}); store.set("bk-seen", [...seen.slice(-200), a.id]); }
  const [{ data: more }, slots] = await Promise.all([
    sb.from("articles").select("slug, title").eq("status", "published").neq("id", a.id).eq("topic", a.topic).order("published_at", { ascending: false }).limit(5),
    ads(),
  ]);
  const body = window.DOMPurify.sanitize(a.body || "", { ADD_ATTR: ["target"], FORBID_TAGS: ["style", "iframe", "form", "input"] });
  const emb = videoEmbed(a.video_url);
  const url = location.origin + "/news/" + a.slug;
  after(() => {
    $("#cpLink")?.addEventListener("click", () => copy(url));
    $$(".art .body a").forEach((x) => { x.target = "_blank"; x.rel = "noopener"; });
  });
  return `<div class="wrap"><div class="art"><article><div class="meta"><a href="/medee?t=${esc(a.topic)}" class="pill">${esc(TOPICS[a.topic] ?? "Мэдээ")}</a>${a.soum ? `<a href="/medee?s=${encodeURIComponent(a.soum)}" class="pill ghost">${esc(a.soum)}</a>` : ""}${a.status !== "published" ? `<span class="pill amb">${esc(a.status)}</span>` : ""}</div>
    <h1>${esc(a.title)}</h1>${a.lede && a.lede.trim().toLowerCase() !== a.title.trim().toLowerCase() ? `<p class="lede">${esc(a.lede)}</p>` : ""}
    <div class="meta" style="margin-top:12px">Baynkhongor.mn · <time datetime="${esc(a.published_at)}">${dateMn(a.published_at, true)}</time> · ${Number(a.views).toLocaleString("en-US")} уншсан</div>
    ${emb ? `<div class="vembed${isVertical(a.video_url) ? " vert" : ""}"><iframe src="${esc(emb)}" title="${esc(a.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" loading="lazy" allowfullscreen></iframe></div>` : a.cover_url ? `<figure>${img(media(a.cover_url), a.cover_caption || a.title)}${a.cover_caption ? `<figcaption>${esc(a.cover_caption)}</figcaption>` : ""}</figure>` : ""}
    <div class="body">${body}</div>
    <div class="share"><a class="btn out sm" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}" target="_blank" rel="noopener">Facebook-т хуваалцах</a><button class="btn out sm" id="cpLink">Холбоос хуулах</button></div></article>
    <aside style="display:grid;gap:16px;align-content:start"><div class="sec-h" style="margin:0"><h2 style="font-size:22px">Энэ төрлийн бусад</h2></div>${(more ?? []).map((m, i) => `<a class="row-story" href="${href(m)}" style="grid-template-columns:28px 1fr"><b style="font-family:var(--f-display);font-size:30px;color:var(--teal);line-height:1">${i + 1}</b><h3>${esc(m.title)}</h3></a>`).join("")}${ad(slots, "article-side", "300×600")}</aside></div></div>`;
}

function vAbout() {
  setMeta("Бидний тухай", "Baynkhongor.mn — Баянхонгор аймгийн цахим мэдээллийн хэрэгсэл");
  after(() => {
    $$("[data-copy]").forEach((b) => b.addEventListener("click", () => copy(b.dataset.copy)));
    $("#tipForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target, msg = f.tip.value.trim();
      if (msg.length < 10) return toast("Дэлгэрэнгүй бичнэ үү");
      const { error } = await sb.from("tips").insert({ message: msg, contact: f.contact.value.trim() || null });
      if (error) return toast("Илгээж чадсангүй. Утсаар холбогдоно уу.");
      f.reset(); toast("Баярлалаа! Таны мэдээ редакцид хүрлээ.");
    });
  });
  const A = C.about, digits = A.phone.replace(/\D/g, "");
  const mapQ = (A.map_query || A.address).trim();
  const mapUrl = `https://maps.google.com/maps?q=${encodeURIComponent(mapQ)}&z=16&hl=mn&output=embed`;
  const team = (A.team ?? []).filter((m) => m.name);
  const paras = A.text.split(/\n{2,}|\n/).filter(Boolean).map((t) => `<p style="font-size:17px;max-width:60ch">${esc(t)}</p>`).join("");
  return `<div class="wrap"><div class="about"><div style="display:grid;gap:16px;align-content:start">${C.images.about === "none" ? "" : C.images.about ? `<img src="${esc(siteImg(C.images.about))}" alt="${esc(C.brand.name)}" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:16px">` : `<img src="${esc(C.brand.logo ? media(C.brand.logo) : "/assets/img/logo-full.webp")}" alt="${esc(C.brand.name)} лого" width="132" height="132" style="width:132px;height:132px;object-fit:contain">`}<span class="eyebrow">${esc(A.eyebrow)}</span><h1 style="font-size:clamp(34px,5vw,54px)">${esc(A.title)}</h1>${paras}
    ${A.facts.length ? `<div class="facts">${A.facts.map((f) => `<div class="kpi"><b>${esc(f.value)}</b><span>${esc(f.label)}</span></div>`).join("")}</div>` : ""}
    ${team.length ? `<h2 style="font-size:26px;margin-top:10px">${esc(A.team_title)}</h2><div class="team">${team.map((m) => `<figure class="member"><img src="${esc(m.photo ? media(m.photo) : "/assets/img/mark.webp")}" alt="${esc(m.name)}" loading="lazy" width="160" height="160"><figcaption><b>${esc(m.name)}</b>${m.role ? `<span>${esc(m.role)}</span>` : ""}</figcaption></figure>`).join("")}</div>` : ""}</div>
    <div style="display:grid;gap:16px;align-content:start"><div class="panel contact"><h2 style="font-size:24px">Холбоо барих</h2><dl><dt>Хаяг</dt><dd>${esc(A.address)}<a class="copy" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQ)}" target="_blank" rel="noopener">Газрын зураг</a></dd><dt>Утас</dt><dd><span class="num">${esc(A.phone)}</span><button class="copy" data-copy="${esc(digits)}">Хуулах</button></dd><dt>Имэйл</dt><dd>${esc(A.email)}<button class="copy" data-copy="${esc(A.email)}">Хуулах</button></dd>${Object.entries(C.social).filter(([, u]) => u).map(([k, u]) => `<dt>${esc({ facebook: "Facebook", youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" }[k] ?? k)}</dt><dd><a href="${esc(u)}" target="_blank" rel="noopener" style="color:var(--teal)">${esc(u.replace(/^https?:\/\/(www\.)?/, ""))}</a></dd>`).join("")}</dl>${mapQ ? `<iframe class="map" title="Байршил: ${esc(mapQ)}" src="${esc(mapUrl)}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>` : ""}</div>
    <div class="panel" id="reklam"><h2 style="font-size:24px">${esc(A.ad_title)}</h2><p style="color:var(--muted)">${esc(A.ad_text)}</p></div>
    <form class="panel" id="tipForm"><h2 style="font-size:24px">${esc(A.tip_title)}</h2><div class="field"><label for="tip">${esc(A.tip_label)}</label><textarea id="tip" name="tip" class="inp" rows="3" maxlength="2000" placeholder="Юу болсон, хаана, хэзээ" required></textarea></div><div class="field"><label for="contact">Холбоо барих (заавал биш)</label><input id="contact" name="contact" class="inp" maxlength="120" placeholder="Утас эсвэл имэйл"></div><button class="btn teal">Илгээх</button></form></div></div></div>`;
}

function vPrivacy() {
  setMeta("Нууцлалын бодлого");
  if (C.privacy_html) return `<div class="wrap"><article class="art" style="grid-template-columns:minmax(0,1fr)"><div><h1>Нууцлалын бодлого</h1><div class="body">${window.DOMPurify.sanitize(C.privacy_html)}</div></div></article></div>`;
  return `<div class="wrap"><article class="art" style="grid-template-columns:minmax(0,1fr)"><div><span class="eyebrow">Хонгор Зураг</span><h1>Нууцлалын бодлого</h1><div class="body">
    <p><b>Царайгаар хайх.</b> Та selfie оруулж хайхад зургийг зөвхөн тухайн эвентийн зургуудаас таны царайтай төстэйг олоход ашиглаад шууд устгадаг. Selfie-г бид хадгалахгүй, бусдад дамжуулахгүй.</p>
    <p><b>Эвентийн зургийн царайн индекс.</b> Зурагчдын оруулсан зурган дээрх царайн тоон загварыг (зураг биш) хайлт хийхэд ашиглана. Эвент болсноос хойш 180 хоногийн дараа автоматаар устгана.</p>
    <p><b>Зураг устгуулах.</b> Зурган дээр өөрийгөө харуулахыг хүсэхгүй бол зургийг томруулж «Устгуулах хүсэлт» дарна уу. Бид 3 ажлын өдөрт шийдвэрлэнэ.</p>
    <p><b>Худалдан авалт.</b> Бүртгэл шаардахгүй. Захиалгыг таны төхөөрөмжид хадгалсан нууц түлхүүр, эсвэл захиалгын код + утасны дугаараар сэргээнэ. Утас, имэйлийг зөвхөн захиалгатай холбоотой асуудлаар ашиглана.</p>
    <p><b>Төлбөр.</b> QPay болон банкны шилжүүлгээр хийгдэнэ. Картын мэдээллийг бид хэзээ ч авахгүй.</p>
    ${C.tracking?.meta_pixel ? `<p><b>Хэмжилт, реклам.</b> Сайтын хандалт, худалдан авалтыг хэмжих, Facebook дээрх зар сурталчилгааг оновчтой болгохын тулд Meta Pixel ашигладаг. Худалдан авалт хийхэд утас, имэйлийг <i>нууцалсан (hash) хэлбэрээр</i> Meta-д дамжуулж болно. Хөтчийнхөө тохиргооноос cookie-г хааж болно.</p>` : ""}
    <p><b>Холбоо барих.</b> 9924 3404 · Baynkhongor.mn@gmail.com</p></div></div></article></div>`;
}

function v404() {
  setMeta("Хуудас олдсонгүй");
  return `<div class="wrap"><div class="empty" style="padding-block:80px"><h1 style="color:var(--ink);font-size:44px">404</h1><span>Хуудас олдсонгүй эсвэл устсан байна.</span><a class="btn pri" href="/">Нүүр хуудас</a></div></div>`;
}

/* ───────── boot ───────── */
const d = new Date();
const WD = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
$("#dl").textContent = `${d.getMonth() + 1}-р сарын ${d.getDate()}, ${WD[d.getDay()]}`;
$("#yr").textContent = d.getFullYear();
document.addEventListener("cart", () => document.dispatchEvent(new CustomEvent("cartchanged", { detail: cart.ids().length })));
loadContent().finally(() => { initTracking(); chrome(location.pathname); ticker().catch(() => {}); render(); });
