// Редакцийн самбар: dashboard, articles editor, monthly local events, photo events, orders, staff & payouts,
// removal requests & tips, settings & ad slots. Every write is also enforced by RLS on the server.
import { $, $$, dateMn, esc, fmt, num, pill, slugify, toast, TOPICS, SOUMS, after, downloadCsv, stamp, STATUS_MN } from "./util.js";
import { fn, hasRole, media, rpc, sb, staff } from "./api.js";
import { go, setMeta } from "./main.js";
import { loginView, logout } from "./studio.js";
import { put } from "./imgproc.js";
import { C, DEFAULT, setContent, applyChrome, logoSrc } from "./content.js";

const I = {
  dash: '<rect x="3" y="3" width="7" height="8" rx="1.6"/><rect x="14" y="3" width="7" height="5" rx="1.6"/><rect x="14" y="12" width="7" height="9" rx="1.6"/><rect x="3" y="15" width="7" height="6" rx="1.6"/>',
  news: '<path d="M4 5h12v14H6.5A2.5 2.5 0 0 1 4 16.5z"/><path d="M16 9h4v7.5a2.5 2.5 0 0 1-2.5 2.5"/><path d="M7.5 9h5M7.5 12.5h5M7.5 16h3"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2.2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  site: '<rect x="3" y="4" width="18" height="16" rx="2.2"/><path d="M3 9h18M9 9v11"/>',
  camera: '<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20V19H4z"/><circle cx="12" cy="13.5" r="3.4"/>',
  receipt: '<path d="M6 3h12v18l-3-1.8-3 1.8-3-1.8L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  users: '<circle cx="9" cy="8" r="3.4"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M15.5 4.8a3.4 3.4 0 0 1 0 6.4M17.8 14a6 6 0 0 1 3.4 6"/>',
  inbox: '<path d="M3 13.5L6 5h12l3 8.5V19H3z"/><path d="M3 13.5h5l1.4 2.2h5.2l1.4-2.2h5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  ext: '<path d="M14 4h6v6M20 4l-8.5 8.5"/><path d="M19 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4 18.5v-12A1.5 1.5 0 0 1 5.5 5H10"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  out: '<path d="M14.5 4H19v16h-4.5"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2.2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  wallet: '<path d="M3 7.5h15.5A2.5 2.5 0 0 1 21 10v7.5a2.5 2.5 0 0 1-2.5 2.5H3z"/><path d="M3 7.5L15 4v3.5"/><circle cx="16.5" cy="13.8" r="1.1"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  arrow: '<path d="M9 6l6 6-6 6"/>',
};
const ic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;

// [slug, label, role, icon, admin_stats key for the badge, page subtitle]
const GROUPS = [
  ["", [["", "Хяналт", "admin", "dash", null, "Өнөөдрийн байдал, хийх зүйлс"]]],
  ["Агуулга", [
    ["medee", "Мэдээ", "journalist", "news", "articles_review", "Нийтлэл бичих, хянах, нийтлэх"],
    ["arga-hemjee", "Сарын арга хэмжээ", "editor", "cal", null, "Нүүр хуудасны орон нутгийн хуваарь"],
    ["agulga", "Сайтын агуулга", "admin", "site", null, "Лого, текст, холбоо барих, ангилал"],
  ]],
  ["Хонгор Зураг", [
    ["eventuud", "Эвент зураг", "admin", "camera", "events_pending", "Эвент үүсгэх, батлах, үнэ"],
    ["zahialga", "Захиалга", "admin", "receipt", "pending_manual", "Төлбөр шалгах, баталгаажуулах"],
    ["ugaalga", "Угаалгах", "admin", "print", "prints_open", "А5 хэвлэлт, оффисоос олгох"],
  ]],
  ["Баг ба хүсэлт", [
    ["ajiltan", "Ажилтан, зурагчин", "admin", "users", null, "Эрх, хувь, зурагчдын олголт"],
    ["husel", "Хүсэлт, мэдээ ирүүлэлт", "editor", "inbox", "removal_new", "Зураг устгуулах хүсэлт, уншигчийн мэдээ"],
  ]],
  ["", [["tohirgoo", "Тохиргоо", "admin", "gear", null, "Үнэ, төлбөр, реклам, царай хайлт"]]],
];
const TABS = GROUPS.flatMap(([, items]) => items);
const ROLE_MN = { admin: "Админ", editor: "Редактор", journalist: "Сэтгүүлч", photographer: "Зурагчин" };

export async function view(p, q) {
  setMeta("Редакцийн самбар");
  const me = await staff();
  if (!me) return loginView("Редакцийн самбар", "Мэдээ нийтлэх, эвент батлах, захиалга шалгах, тохиргоо хийх хэсэг.");
  const allowed = TABS.filter(([, , r]) => hasRole(me, r));
  if (!allowed.length) return `<div class="wrap"><div class="empty"><b style="color:var(--ink)">Танд редакцийн эрх алга</b><a class="btn pri" href="/studio">Зурагчны самбар</a></div></div>`;
  const [, tab = "", sub] = p.split("/").slice(1);
  const cur = allowed.find(([k]) => k === tab) ? tab : allowed[0][0];
  if (cur !== tab) { go("/admin" + (allowed[0][0] ? "/" + allowed[0][0] : ""), { replace: true }); return ""; }
  const stats = hasRole(me, "admin") ? await rpc("admin_stats", {}).catch(() => ({})) : {};
  const V = { "": vDash, medee: sub ? vEditor : vArticles, "arga-hemjee": vLocal, eventuud: vEvents, zahialga: vOrders, ajiltan: vStaff, husel: vRequests, tohirgoo: vSettings, agulga: vContent, ugaalga: vPrints };
  const body = await V[cur](me, q, sub, stats);
  const [, label, , , , hint] = TABS.find(([k]) => k === cur);
  const title = cur === "medee" && sub ? (sub === "new" ? "Шинэ мэдээ" : "Мэдээ засах") : label;
  setMeta(`${title} · Самбар`);
  document.body.classList.add("is-admin");
  after(() => {
    $("#logoutBtn")?.addEventListener("click", logout);
    const shell = $(".adm");
    const close = () => shell.classList.remove("open");
    $("#admMenu")?.addEventListener("click", () => shell.classList.add("open"));
    $("#admClose")?.addEventListener("click", close);
    $(".adm-scrim")?.addEventListener("click", close);
    $$(".adm-nav a").forEach((a) => a.addEventListener("click", close));
  });
  const nav = GROUPS.map(([g, items]) => {
    const vis = items.filter(([k]) => allowed.some(([a]) => a === k));
    if (!vis.length) return "";
    return `<div class="adm-grp">${g ? `<span>${g}</span>` : ""}${vis.map(([k, t, , icon, badge]) => {
      const n = badge ? Number(stats[badge] ?? 0) : 0;
      return `<a href="/admin${k ? "/" + k : ""}" class="${k === cur ? "on" : ""}"${k === cur ? ' aria-current="page"' : ""}>${ic(icon)}<span>${t}</span>${n > 0 ? `<em class="badge num" aria-label="${n} хүлээгдэж буй">${n > 99 ? "99+" : n}</em>` : ""}</a>`;
    }).join("")}</div>`;
  }).join("");
  const pending = TABS.filter(([k]) => allowed.some(([a]) => a === k)).reduce((n, t) => n + (t[4] ? Number(stats[t[4]] ?? 0) : 0), 0);
  const initials = (me.display_name || me.email).trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const acts = cur === "medee" && !sub && hasRole(me, "journalist") ? `<a class="btn pri sm" href="/admin/medee/new">${ic("plus")}<span class="lbl">Шинэ мэдээ</span></a>` : "";
  return `<div class="adm">
    <aside class="adm-side" id="admSide" aria-label="Самбарын цэс">
      <div class="adm-brand"><img src="${esc(logoSrc())}" alt="" width="36" height="36"><div><b>${esc(C.brand.name)}</b><small>Редакцийн самбар</small></div><button class="adm-x" id="admClose" aria-label="Цэс хаах">${ic("close")}</button></div>
      <nav class="adm-nav">${nav}</nav>
      <div class="adm-user">
        <div class="adm-me"><span class="adm-av" aria-hidden="true">${esc(initials)}</span><div><b>${esc(me.display_name)}</b><small>${esc(me.roles.map((r) => ROLE_MN[r] ?? r).join(" · "))}</small></div></div>
        <div class="adm-ulinks">${hasRole(me, "photographer") ? `<a href="/studio">${ic("camera")}Зурагчин</a>` : ""}<a href="/" target="_blank" rel="noopener">${ic("ext")}Сайт</a><button id="logoutBtn" type="button">${ic("out")}Гарах</button></div>
      </div>
    </aside>
    <div class="adm-scrim"></div>
    <div class="adm-main">
      <header class="adm-top"><button class="adm-menu" id="admMenu" type="button" aria-label="Цэс нээх${pending ? ` (${pending} хүлээгдэж буй)` : ""}" aria-controls="admSide">${ic("menu")}${pending ? '<i class="dot"></i>' : ""}</button>
        <div style="min-width:0"><h1>${esc(title)}</h1><p>${esc(hint)}</p></div>
        <div class="acts">${acts}<a class="btn out sm" href="/" target="_blank" rel="noopener">${ic("ext")}<span class="lbl">Сайт үзэх</span></a></div></header>
      <div class="adm-body">${body}</div>
    </div></div>`;
}
const rerender = () => go(location.pathname + location.search, { replace: true });

/* ───────── dashboard ───────── */
const WEEKDAY = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function salesChart(rows, days = 14) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const buckets = Array.from({ length: days }, (_, i) => { const d = new Date(today); d.setDate(d.getDate() - (days - 1 - i)); return { d, k: dayKey(d), v: 0, n: 0 }; });
  const byKey = new Map(buckets.map((b) => [b.k, b]));
  for (const r of rows) { const b = byKey.get(dayKey(new Date(r.paid_at))); if (b) { b.v += Number(r.total) || 0; b.n++; } }
  const total = buckets.reduce((s, b) => s + b.v, 0), count = buckets.reduce((s, b) => s + b.n, 0);
  const max = Math.max(...buckets.map((b) => b.v), 1);
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const W = 700, H = 230, L = 52, B = 26, T = 10, bw = (W - L) / days;
  const y = (v) => T + (H - T - B) * (1 - v / nice);
  const grid = [0, 0.5, 1].map((f) => `<line class="gl" x1="${L}" x2="${W}" y1="${y(nice * f)}" y2="${y(nice * f)}"/><text class="tl yl" x="${L - 8}" y="${y(nice * f) + 4}" text-anchor="end">${nice * f >= 1e6 ? (nice * f / 1e6).toLocaleString("mn-MN", { maximumFractionDigits: 1 }) + "сая" : nice * f >= 1e3 ? Math.round(nice * f / 1e3) + "мян" : nice * f}</text>`).join("");
  const bars = buckets.map((b, i) => {
    const h = Math.max(b.v ? 3 : 0, (H - T - B) * (b.v / nice)), x = L + i * bw + bw * 0.18;
    const label = i % 2 === (days - 1) % 2 ? `<text class="tl" x="${x + bw * 0.32}" y="${H - 8}" text-anchor="middle">${b.d.getMonth() + 1}/${b.d.getDate()}</text>` : "";
    return `<g><rect class="${i === days - 1 ? "bar now" : "bar"}" x="${x}" y="${H - B - h}" width="${bw * 0.64}" height="${h}" rx="3"><title>${b.d.getMonth() + 1}-р сарын ${b.d.getDate()}: ${fmt(b.v)} · ${b.n} захиалга</title></rect>${label}</g>`;
  }).join("");
  return { total, count, svg: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Сүүлийн ${days} хоногийн борлуулалт: нийт ${fmt(total)}">${grid}${bars}</svg>` };
}

async function vDash(me, q, sub, s = {}) {
  const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 13);
  const [{ data: paid }, { data: recent }] = await Promise.all([
    sb.from("orders").select("paid_at, total").eq("status", "paid").gte("paid_at", since.toISOString()).limit(5000),
    sb.from("orders").select("id, code, status, total, pay_method, created_at, phone, order_items(count)").order("created_at", { ascending: false }).limit(6),
  ]);
  const ch = salesChart(paid ?? []);
  const now = new Date(), h = now.getHours();
  const hello = h < 12 ? "Өглөөний мэнд" : h < 18 ? "Өдрийн мэнд" : "Оройн мэнд";
  const kpi = (icon, tone, v, t, href) => `<a class="adm-kpi" href="${href}"><i class="${tone}">${ic(icon)}</i><b class="num">${v}</b><span>${t}</span></a>`;
  const todo = [
    [s.pending_manual, "Шилжүүлэг шалгах", "Банкаар төлсөн захиалгыг баталгаажуулна", "/admin/zahialga?s=pending", "receipt"],
    [s.prints_open, "Угаалгах зураг", "Хэвлэж, олгох захиалга", "/admin/ugaalga", "print"],
    [s.events_pending, "Эвент батлах", "Зурагчдын үүсгэсэн эвент", "/admin/eventuud", "camera"],
    [s.articles_review, "Мэдээ хянах", "Сэтгүүлчдийн илгээсэн нийтлэл", "/admin/medee?s=review", "news"],
    [s.removal_new, "Устгах хүсэлт", "Зургаа устгуулахыг хүссэн хүн", "/admin/husel", "inbox"],
  ].filter(([n]) => Number(n) > 0);
  return `<div class="adm-hello"><div><span class="eyebrow">${WEEKDAY[now.getDay()]}, ${now.getMonth() + 1}-р сарын ${now.getDate()}</span><h2>${hello}, ${esc(me.display_name.split(" ")[0])}</h2></div>
      <div class="acts">${hasRole(me, "journalist") ? `<a class="btn out sm" href="/admin/medee/new">${ic("plus")}Мэдээ</a>` : ""}<a class="btn out sm" href="/admin/eventuud">${ic("plus")}Эвент</a><a class="btn out sm" href="/admin/agulga">${ic("site")}Агуулга засах</a></div></div>
    <div class="adm-kpis">${kpi("money", "", fmt(s.revenue_today ?? 0), "Өнөөдрийн борлуулалт", "/admin/zahialga")}${kpi("trend", "", fmt(s.revenue_month ?? 0), "Энэ сарын борлуулалт", "/admin/zahialga")}${kpi("receipt", "amb", num(s.orders_month ?? 0), "Энэ сарын захиалга", "/admin/zahialga")}${kpi("wallet", "amb", fmt(s.owed_to_photographers ?? 0), "Зурагчдад олгох үлдэгдэл", "/admin/ajiltan")}</div>
    <div class="adm-grid">
      <section class="adm-card adm-chart"><div class="hd"><h3>Сүүлийн 14 хоног</h3><span class="meta num">${fmt(ch.total)} · ${num(ch.count)} захиалга</span></div>${ch.count ? ch.svg : `<div class="adm-empty">${ch.svg}<p>Энэ хугацаанд төлөгдсөн захиалга алга. Эхний эвентийн зургийг байршуулмагц энд харагдана.</p></div>`}</section>
      <section class="adm-card adm-todo"><div class="hd"><h3>Анхаарах зүйлс</h3>${todo.length ? `<span class="meta">${todo.length} төрөл</span>` : ""}</div>
        ${todo.length ? todo.map(([n, t, d, href, icon]) => `<a href="${href}"><span class="n num">${num(n)}</span><span class="tx"><b>${t}</b><small>${d}</small></span>${ic("arrow")}</a>`).join("") : `<div class="adm-ok">${ic("check")}<div><b>Бүгд цэгцтэй</b><small>Хүлээгдэж буй ажил алга.</small></div></div>`}
      </section>
    </div>
    <div class="adm-grid">
      <section class="adm-card"><div class="hd"><h3>Сүүлийн захиалгууд</h3><a class="meta" href="/admin/zahialga" style="color:var(--teal);font-weight:700">Бүгдийг харах</a></div>
        <div class="adm-list">${(recent ?? []).map((o) => `<a href="/admin/zahialga?q=${encodeURIComponent(o.code)}"><span class="num code">${esc(o.code)}</span><span class="meta">${dateMn(o.created_at, true)} · ${o.order_items?.[0]?.count ?? 0} файл · ${o.pay_method === "qpay" ? "QPay" : "Шилжүүлэг"}</span>${pill(o.status)}<b class="num">${fmt(o.total)}</b></a>`).join("") || '<p class="meta">Захиалга алга</p>'}</div></section>
      <section class="adm-card"><div class="hd"><h3>Сайтын үзүүлэлт</h3></div>
        <div class="adm-mini">${[[num(s.photos ?? 0), "Нийт зураг"], [num(s.faces ?? 0), "Индексжсэн царай"], [num(s.events_published ?? 0), "Нийтлэгдсэн эвент"], [num(s.articles_published ?? 0), "Нийтлэгдсэн мэдээ"]].map(([v, t]) => `<div><b class="num">${v}</b><span>${t}</span></div>`).join("")}</div></section>
    </div>`;
}

/* ───────── articles ───────── */
async function vArticles(me, q) {
  const st = q.get("s") ?? "";
  let r = sb.from("articles").select("id, slug, title, topic, status, published_at, updated_at, views, author:author_id(display_name), featured, breaking").order("updated_at", { ascending: false }).limit(100);
  if (st) r = r.eq("status", st);
  if (q.get("q")) r = r.ilike("title", `%${q.get("q")}%`);
  const { data } = await r;
  after(() => $("#artSearch")?.addEventListener("submit", (e) => { e.preventDefault(); const v = e.target.q.value.trim(); go(`/admin/medee?${new URLSearchParams({ ...(st ? { s: st } : {}), ...(v ? { q: v } : {}) })}`); }));
  return `<div class="shead" style="margin-bottom:14px"><div class="chips">${[["", "Бүгд"], ["draft", "Ноорог"], ["review", "Хянагдаж буй"], ["published", "Нийтлэгдсэн"], ["archived", "Архив"]].map(([k, t]) => `<a class="chip ${st === k ? "on" : ""}" href="/admin/medee${k ? "?s=" + k : ""}">${t}</a>`).join("")}</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><form id="artSearch" style="display:flex;gap:6px"><input name="q" class="inp" placeholder="Гарчгаар хайх" value="${esc(q.get("q") ?? "")}" style="width:200px"><button class="btn out sm">Хайх</button></form></div></div>
    <div class="tbl-wrap"><table><thead><tr><th>Гарчиг</th><th>Ангилал</th><th>Төлөв</th><th>Огноо</th><th class="r">Уншсан</th></tr></thead><tbody>${(data ?? []).map((a) => `<tr><td><a href="/admin/medee/${a.id}" style="font-weight:800;color:var(--teal)">${esc(a.title)}</a>${a.featured ? ' <span class="pill red">Онцлох</span>' : ""}${a.breaking ? ' <span class="pill">Шуурхай</span>' : ""}<div class="meta">${esc(a.author?.display_name ?? "")}</div></td><td>${esc(TOPICS[a.topic] ?? a.topic)}</td><td>${pill(a.status)}</td><td class="num">${dateMn(a.published_at ?? a.updated_at, true)}</td><td class="r num">${num(a.views)}</td></tr>`).join("") || '<tr><td colspan="5" class="meta">Мэдээ алга</td></tr>'}</tbody></table></div>`;
}

async function resizeToBlob(file, max = 1600, png = false) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, png ? "image/png" : "image/jpeg", 0.85));
}
export async function uploadAsset(file, max = 1600, png = false) {
  const blob = file.type === "image/gif" ? file : await resizeToBlob(file, max, png);
  const ext = file.type === "image/gif" ? "gif" : png ? "png" : "jpg";
  const r = await fn("upload-url", { asset: { ext, bytes: blob.size } });
  await put(r.put, blob, { gif: "image/gif", png: "image/png", jpg: "image/jpeg" }[ext]);
  return r.key;
}

const CLEAN = { ALLOWED_TAGS: ["p", "br", "h2", "h3", "strong", "b", "em", "i", "u", "a", "ul", "ol", "li", "blockquote", "figure", "figcaption", "img", "hr"], ALLOWED_ATTR: ["href", "src", "alt", "width", "height"] };
async function vEditor(me, q, id) {
  const isNew = id === "new";
  let a = { title: "", slug: "", lede: "", body: "", topic: "medee", soum: "", video_url: "", cover_url: "", cover_caption: "", featured: false, breaking: false, status: "draft", published_at: null };
  if (!isNew) {
    const { data } = await sb.from("articles").select("*").eq("id", +id).maybeSingle();
    if (!data) return `<div class="empty">Мэдээ олдсонгүй</div>`;
    a = data;
  }
  const editor = hasRole(me, "editor");
  const local = (d) => { if (!d) return ""; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
  after(() => bindEditor(me, a, isNew, editor));
  const statuses = editor ? ["draft", "review", "published", "archived"] : ["draft", "review"];
  return `<p style="margin-bottom:12px"><a href="/admin/medee" class="meta" style="font-weight:700">← Бүх мэдээ</a></p>
  <form id="artForm" class="two" style="padding-top:0;grid-template-columns:minmax(0,1fr) 320px">
    <div class="panel form">
      <div class="field"><label for="t">Гарчиг</label><input id="t" name="title" class="inp" required maxlength="220" value="${esc(a.title)}" style="font-size:20px;font-weight:700"></div>
      <div class="field"><label for="l">Товч (lede) — нүүр хуудас, Facebook-т харагдана</label><textarea id="l" name="lede" class="inp" rows="2" maxlength="400">${esc(a.lede ?? "")}</textarea></div>
      <div><div class="ed-tools" role="toolbar" aria-label="Текст засах">${[["bold", "B"], ["italic", "I"], ["h2", "H2"], ["h3", "H3"], ["blockquote", "❝"], ["insertUnorderedList", "• Жагсаалт"], ["insertOrderedList", "1. Жагсаалт"], ["link", "Холбоос"], ["img", "Зураг"], ["removeFormat", "Цэвэрлэх"]].map(([c, t]) => `<button type="button" data-cmd="${c}" title="${t}">${t}</button>`).join("")}</div>
      <div class="editor" id="ed" contenteditable="true" aria-label="Мэдээний бие">${window.DOMPurify.sanitize(a.body || "<p></p>", CLEAN)}</div><input type="file" id="edImg" accept="image/*" hidden></div>
    </div>
    <div style="display:grid;gap:14px;align-content:start">
      <div class="panel form"><div class="field"><label for="st">Төлөв</label><select id="st" name="status" class="inp">${statuses.map((s) => `<option value="${s}" ${a.status === s ? "selected" : ""}>${esc({ draft: "Ноорог", review: "Хянуулах", published: "Нийтлэх", archived: "Архивлах" }[s])}</option>`).join("")}</select></div>
        ${editor ? `<div class="field"><label for="pa">Нийтлэх огноо (хоосон = одоо)</label><input id="pa" name="published_at" type="datetime-local" class="inp" value="${local(a.published_at)}"></div>
        <label class="check"><input type="checkbox" name="featured" ${a.featured ? "checked" : ""}> Нүүрний онцлох</label><label class="check"><input type="checkbox" name="breaking" ${a.breaking ? "checked" : ""}> Шуурхай мэдээ (гүйдэг мөр)</label>` : `<p class="meta">Нийтлэхийг редактор шийднэ. «Хянуулах» сонгож хадгална уу.</p>`}
        <button class="btn pri">Хадгалах</button><span class="meta" id="saveMsg"></span>${!isNew && editor ? '<button type="button" class="btn out sm" id="artDel" style="color:var(--danger)">Мэдээг устгах</button>' : ""}${!isNew && a.status === "published" ? `<a class="btn out sm" href="/news/${esc(a.slug)}" target="_blank">Сайт дээр үзэх</a>` : ""}</div>
      <div class="panel form"><div class="field"><label for="tp">Ангилал</label><select id="tp" name="topic" class="inp">${Object.entries(TOPICS).map(([k, v]) => `<option value="${k}" ${a.topic === k ? "selected" : ""}>${v}</option>`).join("")}</select></div>
        <div class="field"><label for="sm">Сум</label><select id="sm" name="soum" class="inp"><option value="">—</option>${SOUMS.map((s) => `<option ${a.soum === s ? "selected" : ""}>${s}</option>`).join("")}</select></div>
        <div class="field"><label for="sl">Холбоос (slug)</label><input id="sl" name="slug" class="inp" pattern="[a-z0-9-]{3,120}" value="${esc(a.slug)}" placeholder="Гарчгаас автоматаар"></div>
        <div class="field"><label for="vu">Видео холбоос (YouTube / Facebook)</label><input id="vu" name="video_url" class="inp" type="url" value="${esc(a.video_url ?? "")}" placeholder="https://youtu.be/…"></div></div>
      <div class="panel cover-pick"><b>Нүүр зураг</b><img id="cvPrev" src="${a.cover_url ? esc(media(a.cover_url)) : "/assets/img/og-default.jpg"}" alt=""><input type="hidden" name="cover_url" value="${esc(a.cover_url ?? "")}"><label class="btn out sm" for="cvFile" style="cursor:pointer;width:max-content">Зураг сонгох</label><input id="cvFile" type="file" accept="image/*" hidden><div class="field"><label for="cc">Зургийн тайлбар</label><input id="cc" name="cover_caption" class="inp" maxlength="200" value="${esc(a.cover_caption ?? "")}"></div></div>
    </div></form>`;
}

function bindEditor(me, a, isNew, editor) {
  const f = $("#artForm"), ed = $("#ed");
  f.title.addEventListener("input", () => { if (isNew && !f.slug.dataset.touched) f.slug.value = slugify(f.title.value); });
  $("#artDel")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "Устгах уу? Дахин дар"; return; }
    await sb.from("articles").update({ status: "archived" }).eq("id", a.id);
    await fn("publish-page", { kind: "article", id: a.id }).catch(() => {});
    const { error } = await sb.from("articles").delete().eq("id", a.id);
    if (error) return toast(error.message);
    toast("Устгалаа"); go("/admin/medee", { replace: true });
  });
  f.slug.addEventListener("input", () => (f.slug.dataset.touched = 1));
  ed.addEventListener("paste", (e) => {
    const html = e.clipboardData.getData("text/html"), text = e.clipboardData.getData("text/plain");
    e.preventDefault();
    const clean = html ? window.DOMPurify.sanitize(html, CLEAN) : esc(text).split(/\n{2,}/).map((p) => `<p>${p.replace(/\n/g, "<br>")}</p>`).join("");
    document.execCommand("insertHTML", false, clean);
  });
  $$(".ed-tools button").forEach((b) => b.addEventListener("click", () => {
    ed.focus();
    const c = b.dataset.cmd;
    if (c === "h2" || c === "h3" || c === "blockquote") document.execCommand("formatBlock", false, c);
    else if (c === "link") { const u = window.prompt?.("Холбоос (https://…)"); if (u && /^https?:\/\//.test(u)) document.execCommand("createLink", false, u); }
    else if (c === "img") $("#edImg").click();
    else document.execCommand(c);
  }));
  $("#edImg").addEventListener("change", async (e) => {
    const file = e.target.files[0]; e.target.value = ""; if (!file) return;
    toast("Зураг хуулж байна…");
    try { const key = await uploadAsset(file); ed.focus(); document.execCommand("insertHTML", false, `<figure><img src="${esc(media(key))}" alt=""><figcaption>Тайлбар</figcaption></figure><p></p>`); }
    catch (err) { toast(err.message); }
  });
  $("#cvFile").addEventListener("change", async (e) => {
    const file = e.target.files[0]; e.target.value = ""; if (!file) return;
    toast("Зураг хуулж байна…");
    try { const key = await uploadAsset(file); f.cover_url.value = key; $("#cvPrev").src = media(key); toast("Нүүр зураг солигдлоо"); }
    catch (err) { toast(err.message); }
  });
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.submitter; btn.disabled = true;
    const status = f.status.value;
    const row = {
      title: f.title.value.trim(), lede: f.lede.value.trim() || null, body: window.DOMPurify.sanitize(ed.innerHTML, CLEAN),
      topic: f.topic.value, soum: f.soum.value || null, slug: f.slug.value.trim() || slugify(f.title.value),
      video_url: f.video_url.value.trim() || null, cover_url: f.cover_url.value || null, cover_caption: f.cover_caption.value.trim() || null, status,
    };
    if (editor) {
      row.featured = f.featured.checked; row.breaking = f.breaking.checked;
      row.published_at = f.published_at.value ? new Date(f.published_at.value).toISOString() : status === "published" ? (a.published_at && a.status === "published" ? a.published_at : new Date().toISOString()) : a.published_at;
    }
    if (isNew) row.author_id = me.user_id;
    const q = isNew ? sb.from("articles").insert(row).select("id, slug").single() : sb.from("articles").update(row).eq("id", a.id).select("id, slug").single();
    const { data, error } = await q;
    btn.disabled = false;
    if (error) return toast(error.code === "23505" ? "Ийм холбоос (slug) өөр мэдээнд байна" : error.message, 5000);
    if (editor && (status === "published" || a.status === "published")) {
      fn("publish-page", { kind: "article", id: data.id }).catch((err) => toast("Хуудас бэлтгэж чадсангүй: " + err.message, 5000));
    }
    if (row.featured) await sb.from("articles").update({ featured: false }).neq("id", data.id).eq("featured", true);
    toast("Хадгаллаа");
    if (isNew) go(`/admin/medee/${data.id}`, { replace: true });
    else $("#saveMsg").textContent = "Хадгалсан " + new Date().toLocaleTimeString("mn-MN", { hour: "2-digit", minute: "2-digit" });
  });
}

/* ───────── monthly local events ───────── */
async function vLocal() {
  const from = new Date(); from.setDate(1); from.setMonth(from.getMonth() - 1);
  const { data } = await sb.from("local_events").select("*").gte("starts_on", from.toISOString().slice(0, 10)).order("starts_on").limit(100);
  after(() => {
    $("#leForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      const row = { title: f.title.value.trim(), starts_on: f.starts_on.value, place: f.place.value.trim() || null, topic: f.topic.value.trim() || null, link_url: f.link_url.value.trim() || null };
      const { error } = f.eid.value ? await sb.from("local_events").update(row).eq("id", +f.eid.value) : await sb.from("local_events").insert(row);
      if (error) return toast(error.message);
      rerender();
    });
    $$("[data-del]").forEach((b) => b.addEventListener("click", async () => { await sb.from("local_events").delete().eq("id", +b.dataset.del); rerender(); }));
    $$("[data-edit]").forEach((b) => b.addEventListener("click", () => {
      const ev = (data ?? []).find((x) => x.id === +b.dataset.edit), f = $("#leForm");
      f.eid.value = ev.id; f.title.value = ev.title; f.starts_on.value = ev.starts_on; f.place.value = ev.place ?? ""; f.topic.value = ev.topic ?? ""; f.link_url.value = ev.link_url ?? "";
      $("#leTitle").textContent = "Засах"; $("#leBtn").textContent = "Хадгалах"; f.title.focus();
    }));
  });
  return `<div class="two" style="padding-top:0"><div class="panel"><h3 style="font-size:22px">Нүүрний «Энэ сарын онцлох ажил, арга хэмжээ»</h3><p class="meta">Тухайн сарын арга хэмжээ нүүр хуудсанд автоматаар гарна. Өнгөрсөн өдрүүд бүдгэрнэ.</p>
    <div class="tbl-wrap" style="border:0"><table><thead><tr><th>Өдөр</th><th>Арга хэмжээ</th><th>Газар</th><th></th></tr></thead><tbody>${(data ?? []).map((e) => `<tr><td class="num">${dateMn(e.starts_on)}</td><td><b>${esc(e.title)}</b><div class="meta">${esc(e.topic ?? "")}${e.link_url ? " · холбоостой" : ""}</div></td><td>${esc(e.place ?? "")}</td><td style="white-space:nowrap"><button class="btn out sm" data-edit="${e.id}">Засах</button> <button class="btn out sm" data-del="${e.id}">Устгах</button></td></tr>`).join("") || '<tr><td colspan="4" class="meta">Алга</td></tr>'}</tbody></table></div></div>
    <form class="panel form" id="leForm"><input type="hidden" name="eid"><h3 style="font-size:22px" id="leTitle">Нэмэх</h3><div class="field"><label>Арга хэмжээ</label><input name="title" class="inp" required maxlength="160"></div><div class="field"><label>Өдөр</label><input name="starts_on" type="date" class="inp" required></div><div class="field"><label>Газар</label><input name="place" class="inp" maxlength="120"></div><div class="field"><label>Төрөл</label><input name="topic" class="inp" maxlength="40" placeholder="Спорт, Нийгэм…"></div><div class="field"><label>Холбоос (мэдээ эсвэл эвент)</label><input name="link_url" class="inp" placeholder="/news/… эсвэл /zurag/…"></div><button class="btn pri" id="leBtn">Нэмэх</button></form></div>`;
}

/* ───────── photo events ───────── */
async function vEvents() {
  const [{ data: evs }, { data: phs }, { data: asg }] = await Promise.all([
    sb.from("events").select("id, slug, name, event_date, status, photo_count, video_count, faces_indexed, is_private, created_by, creator:created_by(display_name)").order("created_at", { ascending: false }).limit(200),
    sb.from("staff").select("user_id, display_name, roles").eq("active", true),
    sb.from("event_photographers").select("event_id, user_id"),
  ]);
  const photographers = (phs ?? []).filter((s) => s.roles.includes("photographer"));
  const names = Object.fromEntries((phs ?? []).map((s) => [s.user_id, s.display_name]));
  after(() => {
    $("#app").onclick = async (e) => {
      const b = e.target.closest("[data-ev]"); if (!b) return;
      const id = +b.dataset.ev, act = b.dataset.act;
      if (act === "publish" || act === "hide") {
        const { error } = await sb.from("events").update({ status: act === "publish" ? "published" : "hidden" }).eq("id", id);
        if (error) return toast(error.message);
        fn("publish-page", { kind: "event", id }).catch(() => {});
        toast(act === "publish" ? "Нийтэллээ" : "Нууллаа"); rerender();
      }
      if (act === "assign") {
        const uid = $(`#as-${id}`).value; if (!uid) return;
        const { error } = await sb.from("event_photographers").insert({ event_id: id, user_id: uid });
        if (error && error.code !== "23505") return toast(error.message);
        rerender();
      }
      if (act === "unassign") { await sb.from("event_photographers").delete().eq("event_id", id).eq("user_id", b.dataset.uid); rerender(); }
    };
  });
  return `<div class="tbl-wrap"><table><thead><tr><th>Эвент</th><th>Огноо</th><th class="r">Файл</th><th class="r">Царай</th><th>Төлөв</th><th>Зурагчид</th><th></th></tr></thead><tbody>${(evs ?? []).map((e) => {
    const a = (asg ?? []).filter((x) => x.event_id === e.id);
    return `<tr><td><a href="/studio/e/${e.id}" style="font-weight:800;color:var(--teal)">${esc(e.name)}</a>${e.is_private ? ' <span class="pill ghost">хувийн</span>' : ""}<div class="meta">${esc(e.creator?.display_name ?? "")}</div></td><td class="num">${dateMn(e.event_date)}</td><td class="r num">${num(e.photo_count + e.video_count)}</td><td class="r num">${num(e.faces_indexed)}</td><td>${pill(e.status)}</td>
      <td style="min-width:200px">${a.map((x) => `<span class="chip" style="display:inline-flex;gap:4px;margin:2px">${esc(names[x.user_id] ?? "?")}<button class="linkbtn" data-ev="${e.id}" data-act="unassign" data-uid="${x.user_id}" aria-label="Хасах">×</button></span>`).join("")}<div style="display:flex;gap:4px;margin-top:4px"><select class="inp" id="as-${e.id}" style="padding:4px 6px;font-size:13px"><option value="">+ зурагчин</option>${photographers.filter((p) => p.user_id !== e.created_by && !a.some((x) => x.user_id === p.user_id)).map((p) => `<option value="${p.user_id}">${esc(p.display_name)}</option>`).join("")}</select><button class="btn out sm" data-ev="${e.id}" data-act="assign">Нэмэх</button></div></td>
      <td style="white-space:nowrap">${e.status !== "published" ? `<button class="btn teal sm" data-ev="${e.id}" data-act="publish">Нийтлэх</button>` : `<button class="btn out sm" data-ev="${e.id}" data-act="hide">Нуух</button> <a class="btn out sm" href="/zurag/${esc(e.slug)}">Үзэх</a>`}</td></tr>`;
  }).join("") || '<tr><td colspan="7" class="meta">Эвент алга</td></tr>'}</tbody></table></div>`;
}

/* ───────── orders ───────── */
async function vOrders(me, q) {
  const st = q.get("s") ?? "", term = (q.get("q") ?? "").trim();
  let r = sb.from("orders").select("id, code, status, total, subtotal, pay_method, phone, email, created_at, paid_at, order_items(count)").order("created_at", { ascending: false }).limit(150);
  if (st) r = r.eq("status", st);
  if (term) r = /^\d{8}$/.test(term) ? r.eq("phone", term) : r.ilike("code", `%${term.replace(/^HZ/i, "ХЗ")}%`);
  const { data } = await r;
  after(() => {
    $("#ordSearch").addEventListener("submit", (e) => { e.preventDefault(); go(`/admin/zahialga?${new URLSearchParams({ ...(st ? { s: st } : {}), q: e.target.q.value.trim() })}`); });
    $("#ordXls").addEventListener("click", async (e) => {
      const b = e.currentTarget, mon = $("#ordMonth").value; b.disabled = true;
      try {
        let x = sb.from("orders").select("code, status, total, subtotal, discount, pay_method, phone, email, created_at, paid_at, recipient_name, fulfillment, order_items(count)").order("created_at").limit(5000);
        if (st) x = x.eq("status", st);
        if (mon) { const [y, m] = mon.split("-").map(Number); x = x.gte("created_at", new Date(y, m - 1, 1).toISOString()).lt("created_at", new Date(y, m, 1).toISOString()); }
        const { data: rows, error } = await x;
        if (error) throw error;
        downloadCsv(`zahialga-${mon || stamp()}.csv`, ["Код", "Үүссэн", "Төлсөн", "Төлбөр", "Төлөв", "Файл", "Үндсэн үнэ", "Хөнгөлөлт", "Дүн", "Утас", "Имэйл", "Угаалгах: авах хүн", "Угаалгах: төлөв"],
          rows.map((o) => [o.code, dateMn(o.created_at, true), o.paid_at ? dateMn(o.paid_at, true) : "", o.pay_method === "qpay" ? "QPay" : "Шилжүүлэг", STATUS_MN[o.status] ?? o.status, o.order_items?.[0]?.count ?? 0, o.subtotal, o.discount, o.total, o.phone, o.email,
            o.recipient_name, o.fulfillment ? (FUL.find(([k]) => k === o.fulfillment)?.[1] ?? o.fulfillment) : ""]));
        toast(`${rows.length} захиалга татлаа`);
      } catch (err) { toast(err.message); }
      b.disabled = false;
    });
    $$("[data-approve]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "Дансанд орсон уу? Дахин дар"; return; }
      try { await rpc("approve_order", { p_order: b.dataset.approve }); toast("Баталгаажлаа. Худалдан авагч зургаа татаж чадна."); rerender(); } catch (err) { toast(err.message); }
    }));
    $$("[data-cancel]").forEach((b) => b.addEventListener("click", async () => {
      if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "Цуцлах уу?"; return; }
      await rpc("cancel_order", { p_order: b.dataset.cancel }); rerender();
    }));
  });
  return `<div class="shead" style="margin-bottom:14px"><div class="chips">${[["", "Бүгд"], ["pending", "Хүлээгдэж буй"], ["paid", "Төлөгдсөн"], ["expired", "Хугацаа дууссан"], ["cancelled", "Цуцалсан"]].map(([k, t]) => `<a class="chip ${st === k ? "on" : ""}" href="/admin/zahialga${k ? "?s=" + k : ""}">${t}</a>`).join("")}</div>
    <div style="display:flex;gap:6px;flex-wrap:wrap"><form id="ordSearch" style="display:flex;gap:6px"><input name="q" class="inp" placeholder="Код эсвэл утас" value="${esc(term)}" style="width:200px"><button class="btn out sm">Хайх</button></form>
    <label class="meta" style="display:flex;align-items:center;gap:6px;font-weight:700">Сар<input type="month" id="ordMonth" class="inp" style="width:auto" title="Хоосон бол бүх захиалга"></label><button type="button" class="btn teal sm" id="ordXls">Excel татах</button></div></div>
    <p class="note" style="margin-bottom:12px">Банкны шилжүүлгийг дансны хуулгаас <b>гүйлгээний утга = захиалгын код</b>, дүн таарч байгааг шалгаад «Батлах» дарна уу. QPay төлбөр автоматаар баталгаажна.</p>
    <div class="tbl-wrap"><table><thead><tr><th>Код</th><th>Огноо</th><th>Төлбөр</th><th class="r">Файл</th><th class="r">Дүн</th><th>Холбоо</th><th>Төлөв</th><th></th></tr></thead><tbody class="num">${(data ?? []).map((o) => `<tr><td><b>${esc(o.code)}</b></td><td>${dateMn(o.created_at, true)}</td><td>${o.pay_method === "qpay" ? "QPay" : "Шилжүүлэг"}</td><td class="r">${o.order_items?.[0]?.count ?? ""}</td><td class="r"><b>${fmt(o.total)}</b></td><td>${esc(o.phone ?? "")}${o.email ? `<div class="meta">${esc(o.email)}</div>` : ""}</td><td>${pill(o.status)}</td><td style="white-space:nowrap">${o.pay_method === "manual" && (o.status === "pending" || o.status === "expired") ? `<button class="btn teal sm" data-approve="${o.id}">Батлах</button> ` : ""}${o.status === "pending" ? `<button class="btn out sm" data-cancel="${o.id}">Цуцлах</button>` : ""}</td></tr>`).join("") || '<tr><td colspan="8" class="meta">Захиалга алга</td></tr>'}</tbody></table></div>`;
}

/* ───────── staff & payouts ───────── */
async function vStaff() {
  const [{ data: list }, bal, { data: inv }] = await Promise.all([
    sb.from("staff").select("*").order("created_at"),
    rpc("photographer_balance", {}),
    sb.from("staff_invites").select("*"),
  ]);
  const B = Object.fromEntries(bal.map((b) => [b.user_id, b]));
  const ROLES = [["admin", "Админ"], ["editor", "Редактор"], ["journalist", "Сэтгүүлч"], ["photographer", "Зурагчин"]];
  after(() => {
    $("#balXls").addEventListener("click", () => downloadCsv(`zuragchdyn-orlogo-${stamp()}.csv`, ["Нэр", "Имэйл", "Хувь %", "Зарагдсан файл", "Орлого", "Олгосон", "Үлдэгдэл", "Данс"],
      (list ?? []).filter((s) => s.roles.includes("photographer")).map((s) => { const b = B[s.user_id] ?? {}; return [s.display_name, s.email, s.share_pct, b.sold_items ?? 0, b.earned ?? 0, b.paid_out ?? 0, b.balance ?? 0, s.payout_details]; })));
    $("#salesXls").addEventListener("click", async (e) => {
      const b = e.currentTarget; b.disabled = true;
      try {
        const to = new Date(), from = new Date(to.getFullYear() - 1, to.getMonth(), 1), iso = (d) => d.toISOString().slice(0, 10);
        const rows = await rpc("photographer_sales", { p_from: iso(from), p_to: iso(to) });
        downloadCsv(`borluulalt-eventeer-${stamp()}.csv`, ["Сар", "Эвент", "Зарагдсан", "Борлуулалт ₮", "Зурагчдын хувь ₮", "Сайтад үлдэх ₮"],
          rows.map((r) => [String(r.month).slice(0, 7), r.event_name, r.items, r.gross, r.cut, r.gross - r.cut]));
      } catch (err) { toast(err.message); }
      b.disabled = false;
    });
    $("#invForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      const roles = $$("input[name=r]:checked", f).map((x) => x.value);
      try { await fn("staff-invite", { email: f.email.value, display_name: f.dn.value, roles, share_pct: +f.share.value }); toast("Нэмэгдлээ. Тэр хүн имэйлээрээ код аваад нэвтэрнэ."); rerender(); }
      catch (err) { toast(err.message, 5000); }
    });
    $$("form[data-staff]").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const roles = $$("input[name=r]:checked", f).map((x) => x.value);
      if (!roles.length) return toast("Дор хаяж нэг эрх сонгоно уу");
      const { error } = await sb.from("staff").update({ roles, share_pct: +f.share.value, active: f.active.checked }).eq("user_id", f.dataset.staff);
      toast(error ? error.message : "Хадгаллаа");
    }));
    $$("form[data-pay]").forEach((f) => f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const amount = +f.amount.value;
      if (!(amount > 0)) return;
      const { error } = await sb.from("payouts").insert({ photographer_id: f.dataset.pay, amount, note: f.note.value.trim() || null });
      if (error) return toast(error.message);
      toast("Олголт бүртгэгдлээ"); rerender();
    }));
  });
  return `<div class="shead" style="margin-bottom:12px"><span class="meta">Зурагчдын орлого, олголт</span><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn teal sm" id="balXls">Орлого, үлдэгдэл · Excel</button><button type="button" class="btn out sm" id="salesXls">Эвентээр борлуулалт (12 сар) · Excel</button></div></div>
  <div class="two" style="padding-top:0"><div style="display:grid;gap:14px">${(list ?? []).map((s) => {
    const b = B[s.user_id];
    return `<div class="panel"><form class="form" data-staff="${s.user_id}"><div class="shead"><div><b style="font-size:17px">${esc(s.display_name)}</b> ${s.active ? "" : pill("hidden")}<div class="meta">${esc(s.email)}${s.payout_details ? " · " + esc(s.payout_details) : ""}</div></div>${b && s.roles.includes("photographer") ? `<div class="meta num">Орлого ${fmt(b.earned)} · олгосон ${fmt(b.paid_out)} · <b style="color:var(--ink)">үлдэгдэл ${fmt(b.balance)}</b></div>` : ""}</div>
      <div style="display:flex;gap:12px;flex-wrap:wrap">${ROLES.map(([k, t]) => `<label class="check"><input type="checkbox" name="r" value="${k}" ${s.roles.includes(k) ? "checked" : ""}> ${t}</label>`).join("")}</div>
      <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><label class="check">Зурагчны хувь <input name="share" type="number" min="0" max="100" class="inp num" style="width:80px" value="${s.share_pct}">%</label><label class="check"><input type="checkbox" name="active" ${s.active ? "checked" : ""}> Идэвхтэй</label><button class="btn out sm">Хадгалах</button></div></form>
      ${s.roles.includes("photographer") ? `<form class="form" data-pay="${s.user_id}" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px"><div style="display:flex;gap:8px;flex-wrap:wrap"><input name="amount" type="number" min="1" class="inp num" style="width:140px" placeholder="Дүн ₮" value="${b?.balance > 0 ? b.balance : ""}"><input name="note" class="inp" style="flex:1;min-width:140px" placeholder="Тэмдэглэл (11-р сар)"><button class="btn teal sm">Олголт бүртгэх</button></div></form>` : ""}</div>`;
  }).join("")}${(inv ?? []).length ? `<div class="panel"><b>Нэвтрээгүй урилга</b>${inv.map((i) => `<div class="meta">${esc(i.email)} · ${esc(i.display_name)}</div>`).join("")}</div>` : ""}</div>
    <form class="panel form" id="invForm"><h3 style="font-size:22px">Ажилтан, зурагчин нэмэх</h3><div class="field"><label>Имэйл</label><input name="email" type="email" class="inp" required></div><div class="field"><label>Нэр</label><input name="dn" class="inp" required maxlength="80"></div>
      <div style="display:grid;gap:6px">${ROLES.map(([k, t]) => `<label class="check"><input type="checkbox" name="r" value="${k}" ${k === "photographer" ? "checked" : ""}> ${t}</label>`).join("")}</div>
      <label class="check">Зурагчны хувь <input name="share" type="number" min="0" max="100" class="inp num" style="width:80px" value="70">%</label><button class="btn pri">Нэмэх</button><p class="meta">Олон нийт бүртгүүлэх боломжгүй. Зөвхөн энд нэмсэн имэйл нэвтэрнэ.</p></form></div>`;
}

/* ───────── removal requests & tips ───────── */
async function vRequests(me) {
  const admin = hasRole(me, "admin");
  const [{ data: rr }, { data: tips }] = await Promise.all([
    admin ? sb.from("removal_requests").select("*, media:media_id(thumb_key, preview_key, state), event:event_id(name, slug)").order("created_at", { ascending: false }).limit(100) : Promise.resolve({ data: [] }),
    sb.from("tips").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  after(() => {
    $$("[data-rr]").forEach((b) => b.addEventListener("click", async () => {
      const id = +b.dataset.rr, act = b.dataset.act, mid = +b.dataset.mid;
      if (act === "hide" && mid) await sb.from("media").update({ state: "hidden" }).eq("id", mid);
      await sb.from("removal_requests").update({ status: act === "hide" ? "done" : "rejected", handled_by: me.user_id, handled_at: new Date().toISOString() }).eq("id", id);
      rerender();
    }));
    $$("[data-tip]").forEach((b) => b.addEventListener("click", async () => { await sb.from("tips").update({ status: "done" }).eq("id", +b.dataset.tip); rerender(); }));
  });
  return `${admin ? `<h3 style="font-size:22px;margin-bottom:10px">Зураг устгуулах хүсэлт</h3><div style="display:grid;gap:10px;margin-bottom:26px">${(rr ?? []).map((r) => `<div class="panel" style="grid-template-columns:120px 1fr;display:grid;gap:14px;align-items:start">${r.media ? `<a href="${esc(media(r.media.preview_key))}" target="_blank"><img src="${esc(media(r.media.thumb_key))}" alt="" style="border-radius:8px"></a>` : "<span></span>"}<div style="display:grid;gap:6px"><div>${pill(r.status)} <b>${esc(r.event?.name ?? "")}</b> <span class="meta">${dateMn(r.created_at, true)}</span></div><p>${esc(r.reason)}</p><span class="meta">Холбоо: ${esc(r.contact ?? "")}</span>${r.status === "new" ? `<div style="display:flex;gap:8px"><button class="btn teal sm" data-rr="${r.id}" data-mid="${r.media_id ?? ""}" data-act="hide">Зургийг нуух</button><button class="btn out sm" data-rr="${r.id}" data-act="reject">Татгалзах</button></div>` : ""}</div></div>`).join("") || '<p class="meta">Хүсэлт алга</p>'}</div>` : ""}
    <h3 style="font-size:22px;margin-bottom:10px">Уншигчдын ирүүлсэн мэдээ</h3><div style="display:grid;gap:10px">${(tips ?? []).map((t) => `<div class="panel"><div>${pill(t.status)} <span class="meta">${dateMn(t.created_at, true)} · ${esc(t.contact ?? "холбоо үлдээгээгүй")}</span></div><p style="white-space:pre-wrap">${esc(t.message)}</p>${t.status === "new" ? `<button class="btn out sm" data-tip="${t.id}" style="width:max-content">Уншсан</button>` : ""}</div>`).join("") || '<p class="meta">Алга</p>'}</div>`;
}

/* ───────── settings & ads ───────── */
async function vSettings() {
  const [{ data: rows }, { data: slots }] = await Promise.all([sb.from("settings").select("*"), sb.from("ad_slots").select("*").order("slot")]);
  const S = Object.fromEntries((rows ?? []).map((r) => [r.key, r.value]));
  const mp = S.manual_payment ?? {}, pr = S.default_prices ?? {};
  const SLOT = { "home-side": "Нүүр · баруун тал 300×250", "home-wide": "Нүүр · доод өргөн 970×90", "article-side": "Мэдээ · баруун тал 300×600" };
  after(() => {
    $("#setForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      if (f.mp_on.checked && !(f.mp_bank.value.trim() && f.mp_acc.value.trim() && f.mp_holder.value.trim())) return toast("Банкны шилжүүлгийг асаахын өмнө банк, данс, хүлээн авагчийг бөглөнө үү", 4000);
      const up = [
        { key: "manual_payment", value: { enabled: f.mp_on.checked, bank: f.mp_bank.value.trim(), account: f.mp_acc.value.trim(), holder: f.mp_holder.value.trim() } },
        { key: "face_engine", value: f.engine.value },
        { key: "face_match_threshold", value: +f.thr.value },
        { key: "face_retention_days", value: +f.ret.value },
        { key: "default_prices", value: { photo: +f.p1.value, photo3: +f.p3.value, photo10: +f.p10.value, video: +f.pv.value, print_a5: +f.pa5.value } },
      ].map((r) => ({ ...r, updated_at: new Date().toISOString() }));
      const { error } = await sb.from("settings").upsert(up);
      toast(error ? error.message : "Тохиргоо хадгалагдлаа");
    });
    $("#qpayCheck")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget, out = $("#qpayResult");
      btn.disabled = true; out.className = "meta"; out.textContent = "Шалгаж байна…";
      try {
        const r = await fn("qpay-check", {});
        const MSG = { config: "QPay-ийн нууц утга (client ID, secret, invoice code) Supabase-д оруулаагүй байна.", auth: "QPay нэвтрэлт амжилтгүй: client ID эсвэл secret буруу, эсвэл тест/жинхэнэ орчин зөрсөн.", invoice: "Нэвтэрсэн ч нэхэмжлэх үүсгэж чадсангүй: invoice code-оо шалгана уу." };
        out.textContent = r.ok ? "✓ QPay холбогдсон. Худалдан авагчид QPay-ээр төлнө." : MSG[r.step] ?? "Алдаа гарлаа.";
        out.style.color = r.ok ? "var(--ok)" : "var(--live)";
      } catch (err) { out.textContent = err.message; out.style.color = "var(--live)"; }
      btn.disabled = false;
    });
    $$("form[data-slot]").forEach((f) => {
      f.img.addEventListener("change", async () => {
        const file = f.img.files[0]; if (!file) return;
        try { const key = await uploadAsset(file, 1940); f.image_url.value = key; const im = f.querySelector("img"); im.src = media(key); im.hidden = false; f.querySelector(".adm-noimg").hidden = true; toast("Зураг солигдлоо. «Хадгалах» дарна уу."); } catch (err) { toast(err.message); }
      });
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const { error } = await sb.from("ad_slots").update({ image_url: f.image_url.value || null, link_url: f.link_url.value.trim() || null, active: f.active.checked, updated_at: new Date().toISOString() }).eq("slot", f.dataset.slot);
        toast(error ? error.message : "Хадгаллаа");
      });
    });
  });
  return `<div class="two" style="padding-top:0"><form class="panel form" id="setForm"><h3 style="font-size:22px">Төлбөр</h3>
      <div class="qpay-box"><div><b>QPay</b><span class="meta">Нууц утгууд Supabase-д хадгалагдана. Холболтыг эндээс шалгана (10₮-ийн тест нэхэмжлэх үүсгээд шууд цуцална).</span></div><button type="button" class="btn teal sm" id="qpayCheck">QPay шалгах</button><span id="qpayResult" class="meta" role="status"></span></div>
      <label class="check"><input type="checkbox" name="mp_on" ${mp.enabled ? "checked" : ""}> Банкны шилжүүлгээр төлөх боломжтой (QPay-гүй үед заавал)</label>
      <div class="row"><div class="field"><label>Банк</label><input name="mp_bank" class="inp" value="${esc(mp.bank ?? "")}" placeholder="Хаан банк"></div><div class="field"><label>Данс</label><input name="mp_acc" class="inp num" value="${esc(mp.account ?? "")}"></div></div>
      <div class="field"><label>Хүлээн авагчийн нэр</label><input name="mp_holder" class="inp" value="${esc(mp.holder ?? "")}"></div>
      <h3 style="font-size:22px;margin-top:8px">Анхдагч үнэ (шинэ эвентэд)</h3><div class="row"><div class="field"><label>1 зураг</label><input name="p1" type="number" class="inp num" value="${pr.photo ?? 4000}"></div><div class="field"><label>3+</label><input name="p3" type="number" class="inp num" value="${pr.photo3 ?? 3500}"></div><div class="field"><label>10+</label><input name="p10" type="number" class="inp num" value="${pr.photo10 ?? 3000}"></div><div class="field"><label>Видео</label><input name="pv" type="number" class="inp num" value="${pr.video ?? 5000}"></div><div class="field"><label>А5 угаалгах</label><input name="pa5" type="number" class="inp num" value="${pr.print_a5 ?? 10000}"></div></div>
      <h3 style="font-size:22px;margin-top:8px">Царай таних</h3>
      <label class="check"><input type="radio" name="engine" value="aws" ${S.face_engine !== "browser" ? "checked" : ""}> AWS Rekognition — хамгийн оновчтой, бибийн дугаар уншина (сард ~150к₮ орчим)</label>
      <label class="check"><input type="radio" name="engine" value="browser" ${S.face_engine === "browser" ? "checked" : ""}> Браузерын хөдөлгүүр — үнэгүй, жижиг/холын царайд сул, бибгүй</label>
      <div class="row"><div class="field"><label>Таарцын босго (AWS, %)</label><input name="thr" type="number" min="70" max="99" class="inp num" value="${S.face_match_threshold ?? 90}"></div><div class="field"><label>Царайн индекс хадгалах хоног</label><input name="ret" type="number" min="30" max="730" class="inp num" value="${S.face_retention_days ?? 180}"></div></div>
      <p class="note">Хөдөлгүүр солиход өмнө оруулсан зургийн индекс шилжихгүй. Улирлын эхэнд шийдэх нь зөв.</p>
      <button class="btn pri">Хадгалах</button></form>
    <div style="display:grid;gap:14px;align-content:start"><h3 style="font-size:22px">Реклам байршил</h3>${(slots ?? []).map((s) => `<form class="panel form" data-slot="${esc(s.slot)}"><b>${esc(SLOT[s.slot] ?? s.slot)}</b><img src="${s.image_url ? esc(media(s.image_url)) : ""}" alt="" style="border-radius:8px;width:100%;max-height:140px;object-fit:cover" ${s.image_url ? "" : "hidden"}><div class="adm-noimg" ${s.image_url ? "hidden" : ""}>Баннер оруулаагүй</div><input type="hidden" name="image_url" value="${esc(s.image_url ?? "")}"><label class="btn out sm" style="cursor:pointer;width:max-content">Баннер зураг сонгох<input type="file" name="img" accept="image/*" hidden></label><div class="field"><label>Холбоос</label><input name="link_url" class="inp" value="${esc(s.link_url ?? "")}" placeholder="https://…"></div><label class="check"><input type="checkbox" name="active" ${s.active ? "checked" : ""}> Идэвхтэй</label><button class="btn out sm">Хадгалах</button></form>`).join("")}</div></div>`;
}

/* ───────── site content (everything a visitor reads that is not an article) ───────── */
const FORM = [
  ["Ерөнхий", [["brand.name", "Сайтын нэр"], ["brand.tagline", "Уриа (логоны доор)"], ["brand.logo", "Лого (тунгалаг PNG сайн)", "image"], ["seo.title", "Хөтчийн таб, Google-ийн гарчиг"], ["seo.description", "Google-ийн тайлбар", "textarea"]]],
  ["Цэс, толгой хэсэг", [["nav.home", "Цэс 1"], ["nav.news", "Цэс 2"], ["nav.video", "Цэс 3"], ["nav.photos", "Цэс 4"], ["nav.photo_btn", "Шар товч"], ["nav.about_btn", "«Бидний тухай» товч"], ["ticker_label", "Гүйдэг мөрийн шошго"]]],
  ["Нүүр хуудас", [["home.featured_label", "Онцлох мэдээний шошго"], ["home.local_eyebrow", "Сарын арга хэмжээ · жижиг гарчиг"], ["home.local_title", "Сарын арга хэмжээ · гарчиг"], ["home.local_empty", "Арга хэмжээ байхгүй үеийн бичиг"], ["home.local_link", "Доод холбоосын бичиг"],
    ["home.soum_eyebrow", "Сумын хэсэг · жижиг гарчиг"], ["home.soum_title", "Сумын хэсэг · гарчиг"], ["home.soum_text", "Сумын хэсэг · тайлбар", "textarea"], ["home.video_title", "Видео хэсгийн гарчиг"],
    ["home.promo_badge", "Хонгор Зураг · шошго"], ["home.promo_title", "Хонгор Зураг · гарчиг"], ["home.promo_text", "Хонгор Зураг · тайлбар", "textarea"], ["home.promo_btn", "Хонгор Зураг · товч 1"], ["home.promo_btn2", "Хонгор Зураг · товч 2"],
    ["home.latest_title", "«Сүүлийн мэдээ» гарчиг"], ["home.popular_title", "«Их уншсан» гарчиг"]]],
  ["Бидний тухай, холбоо барих", [["about.eyebrow", "Жижиг гарчиг"], ["about.title", "Гарчиг"], ["about.text", "Танилцуулга (мөр бүр догол мөр)", "textarea"], ["about.facts", "Тоон баримтууд", "facts"], ["about.address", "Хаяг"], ["about.map_query", "Газрын зураг: Google Maps-д хайх нэр эсвэл координат (жишээ: 46.1946,100.7181)"], ["about.phone", "Утас"], ["about.email", "Имэйл"],
    ["about.team_title", "Багийн хэсгийн гарчиг"], ["about.team", "Баг (хоосон бол харагдахгүй)", "team"],
    ["about.ad_title", "Рекламын хэсгийн гарчиг"], ["about.ad_text", "Рекламын тайлбар", "textarea"], ["about.tip_title", "«Мэдээ ирүүлэх» гарчиг"], ["about.tip_label", "«Мэдээ ирүүлэх» асуулт"]]],
  ["Хэмжилт (Meta Pixel)", [["tracking.meta_pixel", "Meta Pixel ID — Events Manager-ээс (зөвхөн тоо). Хоосон бол ачаалагдахгүй"]]],
  ["Сошиал холбоос", [["social.facebook", "Facebook"], ["social.youtube", "YouTube"], ["social.instagram", "Instagram"], ["social.tiktok", "TikTok"]]],
  ["Хөл хэсэг", [["footer.text", "Тайлбар"], ["footer.address", "Хаяг, утас"], ["footer.copyright", "© дараах нэр"]]],
  ["Зураг угаалгах", [["print.title", "Цэс, хуудасны нэр"], ["print.text", "Тайлбар", "textarea"], ["print.pickup", "Очиж авах хаяг, цаг"], ["print.pickup_note", "Очиж авах тайлбар (хүргэлтгүй гэдгийг)", "textarea"], ["print.ready_days", "Бэлэн болох хугацаа"]]],
  ["Хонгор Зураг", [["photos.title", "Эвентийн жагсаалтын гарчиг"], ["photos.intro", "Тайлбар"], ["photos.consent", "Selfie-ийн зөвшөөрлийн бичиг", "textarea"], ["photos.checkout_note", "Төлбөрийн доорх бичиг", "textarea"]]],
  ["Мэдээний ангилал", [["topics", "Ангилал (нэрийг нь сольж, шинээр нэмж болно)", "topics"]]],
  ["Сумууд", [["soums", "Сумын жагсаалт (мөр бүрт нэг сум)", "lines"]]],
  ["Нууцлалын бодлого", [["privacy_html", "Текст (хоосон бол үндсэн текст харагдана)", "rich"]]],
];
const getPath = (o, p) => p.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
function setPath(o, p, v) { const ks = p.split("."); let x = o; ks.slice(0, -1).forEach((k) => (x = x[k] ??= {})); x[ks.at(-1)] = v; }

function fieldHtml([path, label, type]) {
  const v = getPath(C, path), def = getPath(DEFAULT, path), id = "c-" + path.replace(/\W/g, "-");
  if (type === "image") return `<div class="field"><label>${label}</label><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><img id="${id}-img" src="${esc(v ? media(v) : "/assets/img/mark.webp")}" alt="" style="width:64px;height:64px;object-fit:contain;border-radius:10px;background:var(--sunk)"><input type="hidden" data-path="${path}" value="${esc(v ?? "")}"><label class="btn out sm" style="cursor:pointer">Солих<input type="file" accept="image/png,image/webp,image/jpeg,image/svg+xml" data-logo="${path}" hidden></label><button type="button" class="linkbtn" data-clear="${path}">Анхныхаар</button></div></div>`;
  if (type === "facts") return `<div class="field"><label>${label}</label><div id="facts" style="display:grid;gap:6px">${(v ?? []).map(factRow).join("")}</div><button type="button" class="btn out sm" id="addFact" style="width:max-content">+ Нэмэх</button></div>`;
  if (type === "team") return `<div class="field"><label>${label}</label><div id="team" style="display:grid;gap:8px">${(v ?? []).map(teamRow).join("")}</div><button type="button" class="btn out sm" id="addMember" style="width:max-content">+ Хүн нэмэх</button></div>`;
  if (type === "topics") return `<div class="field"><label>${label}</label><div id="topics" style="display:grid;gap:6px">${(v ?? []).map(([k, n]) => topicRow(k, n)).join("")}</div><button type="button" class="btn out sm" id="addTopic" style="width:max-content">+ Ангилал нэмэх</button><span class="meta">Устгасан ангиллын хуучин мэдээ «Мэдээ» гэж харагдана.</span></div>`;
  if (type === "lines") return `<div class="field"><label for="${id}">${label}</label><textarea id="${id}" class="inp" rows="8" data-path="${path}" data-type="lines">${esc((v ?? []).join("\n"))}</textarea></div>`;
  if (type === "rich") return `<div class="field"><label>${label}</label><div class="ed-tools">${[["bold", "B"], ["h2", "H2"], ["insertUnorderedList", "• Жагсаалт"]].map(([c, t]) => `<button type="button" data-rcmd="${c}">${t}</button>`).join("")}</div><div class="editor" contenteditable="true" data-path="${path}" data-type="rich" style="min-height:180px">${window.DOMPurify.sanitize(v || "")}</div></div>`;
  const ph = def && def !== v ? ` placeholder="${esc(def)}"` : "";
  return type === "textarea"
    ? `<div class="field"><label for="${id}">${label}</label><textarea id="${id}" class="inp" rows="3" data-path="${path}"${ph}>${esc(v ?? "")}</textarea></div>`
    : `<div class="field"><label for="${id}">${label}</label><input id="${id}" class="inp" data-path="${path}" value="${esc(v ?? "")}"${ph}></div>`;
}
const factRow = (f = { value: "", label: "" }) => `<div class="frow" style="display:grid;grid-template-columns:110px 1fr auto;gap:6px"><input class="inp" data-f="value" value="${esc(f.value)}" placeholder="31K+"><input class="inp" data-f="label" value="${esc(f.label)}" placeholder="Facebook дагагч"><button type="button" class="btn out sm" data-rm-row>✕</button></div>`;
const teamRow = (m = { name: "", role: "", photo: "" }) => `<div class="mrow" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center"><img src="${esc(m.photo ? media(m.photo) : "/assets/img/mark.webp")}" alt="" style="width:52px;height:52px;object-fit:cover;border-radius:10px;background:var(--sunk)"><input type="hidden" data-m="photo" value="${esc(m.photo ?? "")}"><input class="inp" data-m="name" value="${esc(m.name)}" placeholder="Нэр" maxlength="80" style="flex:1;min-width:130px"><input class="inp" data-m="role" value="${esc(m.role ?? "")}" placeholder="Албан тушаал" maxlength="80" style="flex:1;min-width:130px"><label class="btn out sm" style="cursor:pointer">Зураг<input type="file" accept="image/*" data-mphoto hidden></label><button type="button" class="btn out sm" data-mup aria-label="Дээш">↑</button><button type="button" class="btn out sm" data-rm-row aria-label="Устгах">✕</button></div>`;
const topicRow = (k = "", n = "") => `<div class="trow" style="display:grid;grid-template-columns:140px 1fr auto auto auto;gap:6px;align-items:center"><input class="inp" data-t="key" value="${esc(k)}" ${k ? "readonly" : ""} placeholder="latin-key" pattern="[a-z0-9-]{2,40}" title="Латин жижиг үсэг, тоо, зураас"><input class="inp" data-t="label" value="${esc(n)}" placeholder="Ангиллын нэр"><button type="button" class="btn out sm" data-up aria-label="Дээш">↑</button><button type="button" class="btn out sm" data-down aria-label="Доош">↓</button><button type="button" class="btn out sm" data-rm-row aria-label="Устгах">✕</button></div>`;

async function vContent(me) {
  const [{ data: row }, { data: hist }] = await Promise.all([
    sb.from("settings").select("value, updated_at").eq("key", "site").maybeSingle(),
    sb.from("settings_history").select("id, value, changed_at").eq("key", "site").order("changed_at", { ascending: false }).limit(20),
  ]);
  setContent(row?.value ?? {});
  after(() => bindContent(hist ?? []));
  return `<div class="shead" style="margin-bottom:14px"><p class="meta" style="max-width:70ch">Сайт дээрх мэдээнээс бусад бүх бичиг, лого, цэс, холбоо барих мэдээлэл, ангилал, сумын жагсаалтыг эндээс сольно. Хоосон үлдээсэн талбарт анхны бичиг харагдана. Хадгалах бүрт өмнөх хувилбар хадгалагдаж, нэг товчоор сэргээгдэнэ.</p><a class="btn out sm" href="/" target="_blank">Сайтыг шинэ цонхонд үзэх</a></div>
    <form id="contentForm" class="two" style="padding-top:0;grid-template-columns:minmax(0,1fr) 300px">
      <div style="display:grid;gap:12px">${FORM.map(([title, fields], i) => `<details class="panel" ${i === 0 ? "open" : ""}><summary style="font-weight:800;font-size:17px;cursor:pointer">${title}</summary><div class="form" style="margin-top:12px">${fields.map(fieldHtml).join("")}</div></details>`).join("")}</div>
      <div style="display:grid;gap:12px;align-content:start;position:sticky;top:12px">
        <div class="panel form"><button class="btn pri">Хадгалах</button><span class="meta" id="cMsg">${row?.updated_at ? "Сүүлд хадгалсан: " + dateMn(row.updated_at, true) : "Одоогоор анхны бичгүүд харагдаж байна"}</span></div>
        <div class="panel"><b>Өмнөх хувилбарууд</b>${hist?.length ? hist.map((h) => `<div class="sum" style="align-items:center"><span class="num">${dateMn(h.changed_at, true)}</span><button type="button" class="btn out sm" data-restore="${h.id}">Сэргээх</button></div>`).join("") : '<p class="meta">Хадгалсны дараа энд гарна.</p>'}<button type="button" class="linkbtn" id="cReset" style="margin-top:8px">Бүгдийг анхны байдалд оруулах</button></div>
      </div></form>`;
}

function collect() {
  const out = {};
  $$("[data-path]").forEach((el) => {
    const p = el.dataset.path;
    if (el.dataset.type === "lines") setPath(out, p, el.value.split("\n").map((x) => x.trim()).filter(Boolean));
    else if (el.dataset.type === "rich") { const h = window.DOMPurify.sanitize(el.innerHTML).trim(); setPath(out, p, h === "<br>" ? "" : h); }
    else setPath(out, p, el.value.trim());
  });
  setPath(out, "about.facts", $$("#facts .frow").map((r) => ({ value: r.querySelector("[data-f=value]").value.trim(), label: r.querySelector("[data-f=label]").value.trim() })).filter((f) => f.value || f.label));
  setPath(out, "about.team", $$("#team .mrow").map((r) => ({ name: r.querySelector("[data-m=name]").value.trim(), role: r.querySelector("[data-m=role]").value.trim(), photo: r.querySelector("[data-m=photo]").value })).filter((m) => m.name));
  const topics = $$("#topics .trow").map((r) => [r.querySelector("[data-t=key]").value.trim() || slugify(r.querySelector("[data-t=label]").value), r.querySelector("[data-t=label]").value.trim()]).filter(([k, n]) => k && n);
  setPath(out, "topics", topics);
  return out;
}

async function saveContent(value, msg = "Хадгаллаа") {
  const bad = (value.topics ?? []).find(([k]) => !/^[a-z0-9-]{2,40}$/.test(k));
  if (bad) { toast(`Ангиллын түлхүүр «${bad[0]}» буруу: латин жижиг үсэг, тоо, зураас`); return false; }
  const { error } = await sb.from("settings").upsert({ key: "site", value, is_public: true });
  if (error) { toast(error.message); return false; }
  setContent(value); applyChrome(); toast(msg);
  return true;
}

function bindContent(hist) {
  const form = $("#contentForm");
  form.addEventListener("submit", async (e) => { e.preventDefault(); if (await saveContent(collect())) rerender(); });
  form.addEventListener("click", (e) => {
    const t = e.target;
    if (t.closest("[data-rm-row]")) t.closest(".frow, .trow, .mrow").remove();
    if (t.closest("[data-mup]")) { const r = t.closest(".mrow"); r.previousElementSibling?.before(r); }
    if (t.id === "addMember") $("#team").insertAdjacentHTML("beforeend", teamRow());
    if (t.closest("[data-up]")) { const r = t.closest(".trow"); r.previousElementSibling?.before(r); }
    if (t.closest("[data-down]")) { const r = t.closest(".trow"); r.nextElementSibling?.after(r); }
    if (t.id === "addFact") $("#facts").insertAdjacentHTML("beforeend", factRow());
    if (t.id === "addTopic") $("#topics").insertAdjacentHTML("beforeend", topicRow());
    const rc = t.closest("[data-rcmd]");
    if (rc) { const ed = rc.parentElement.nextElementSibling; ed.focus(); rc.dataset.rcmd === "h2" ? document.execCommand("formatBlock", false, "h2") : document.execCommand(rc.dataset.rcmd); }
    const cl = t.closest("[data-clear]");
    if (cl) { const p = cl.dataset.clear; form.querySelector(`[data-path="${p}"]`).value = ""; $(`#c-${p.replace(/\W/g, "-")}-img`).src = "/assets/img/mark.webp"; }
    const rs = t.closest("[data-restore]");
    if (rs) {
      if (rs.dataset.confirm !== "1") { rs.dataset.confirm = "1"; rs.textContent = "Итгэлтэй юу?"; return; }
      const h = hist.find((x) => x.id === +rs.dataset.restore);
      saveContent(h.value, "Хувилбар сэргээгдлээ").then((ok) => ok && rerender());
    }
    if (t.id === "cReset") {
      if (t.dataset.confirm !== "1") { t.dataset.confirm = "1"; t.textContent = "Бүх өөрчлөлт арилна. Дахин дарж баталгаажуул"; return; }
      saveContent({}, "Анхны байдалд орлоо").then((ok) => ok && rerender());
    }
  });
  form.addEventListener("change", async (e) => {
    const inp = e.target.closest("[data-mphoto]"); if (!inp) return;
    const file = inp.files[0]; inp.value = ""; if (!file) return;
    const row = inp.closest(".mrow"); toast("Зураг хуулж байна…");
    try { const key = await uploadAsset(file, 600); row.querySelector("[data-m=photo]").value = key; row.querySelector("img").src = media(key); toast("Зураг солигдлоо. «Хадгалах» дарна уу."); }
    catch (err) { toast(err.message); }
  });
  $$("[data-logo]").forEach((inp) => inp.addEventListener("change", async () => {
    const file = inp.files[0]; inp.value = ""; if (!file) return;
    toast("Лого хуулж байна…");
    try {
      const key = await uploadAsset(file, 512, true);
      const p = inp.dataset.logo;
      form.querySelector(`[data-path="${p}"]`).value = key;
      $(`#c-${p.replace(/\W/g, "-")}-img`).src = media(key);
      toast("Лого солигдлоо. «Хадгалах» дарна уу.");
    } catch (err) { toast(err.message); }
  }));
}

/* ───────── A5 print orders ───────── */
const FUL = [["new", "Хүлээн авсан"], ["printing", "Хэвлэж байна"], ["ready", "Бэлэн"], ["delivered", "Хүлээлгэн өгсөн"]];
async function vPrints(me, q) {
  const f = q.get("f") ?? "open";
  let r = sb.from("orders").select("id, code, status, total, phone, recipient_name, fulfillment, fulfillment_note, paid_at, created_at, order_items(media_id, print_size, media:media_id(thumb_key, preview_key))")
    .not("fulfillment", "is", null).eq("status", "paid").order("paid_at", { ascending: true }).limit(200);
  if (f === "open") r = r.in("fulfillment", ["new", "printing", "ready"]);
  else if (f !== "all") r = r.eq("fulfillment", f);
  const { data } = await r;
  after(() => {
    $$("[data-ful]").forEach((sel) => sel.addEventListener("change", async () => {
      const { error } = await sb.from("orders").update({ fulfillment: sel.value }).eq("id", sel.dataset.ful);
      toast(error ? error.message : "Төлөв солигдлоо");
    }));
    $$("[data-note]").forEach((inp) => inp.addEventListener("change", async () => {
      await sb.from("orders").update({ fulfillment_note: inp.value.trim() || null }).eq("id", inp.dataset.note);
      toast("Тэмдэглэл хадгалагдлаа");
    }));
    $("#prXls")?.addEventListener("click", () => downloadCsv(`ugaalga-${f}-${stamp()}.csv`, ["Код", "Авах хүн", "Утас", "А5 тоо", "Зургийн дугаар", "Төлөв", "Тэмдэглэл", "Төлсөн"],
      (data ?? []).map((o) => { const pr = (o.order_items ?? []).filter((i) => i.print_size); return [o.code, o.recipient_name, o.phone, pr.length, pr.map((p) => p.media_id).join(" "), FUL.find(([k]) => k === o.fulfillment)?.[1] ?? o.fulfillment, o.fulfillment_note, dateMn(o.paid_at, true)]; })));
    $$("[data-printdl]").forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true;
      try {
        const res = await fn("download", { order_id: b.dataset.printdl });
        const want = new Set(JSON.parse(b.dataset.ids));
        const links = res.links.filter((l) => want.has(l.media_id));
        links.forEach((l, i) => setTimeout(() => { const a = document.createElement("a"); a.href = l.url; document.body.appendChild(a); a.click(); a.remove(); }, i * 900));
        toast(`${links.length} эх файл татаж байна`);
      } catch (err) { toast(err.message); }
      b.disabled = false;
    }));
  });
  const chips = [["open", "Хийгдэх"], ...FUL, ["all", "Бүгд"]].map(([k, t]) => `<a class="chip ${f === k ? "on" : ""}" href="/admin/ugaalga?f=${k}">${t}</a>`).join("");
  return `<div class="shead" style="margin-bottom:14px"><div class="chips">${chips}</div><div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="meta">Төлөгдсөн захиалгууд, эхэнд ирсэн нь дээрээ</span><button type="button" class="btn teal sm" id="prXls">Excel татах</button></div></div>
    <p class="note" style="margin-bottom:12px">Хүргэлт байхгүй. Эх файлыг татаж А5-аар хэвлээд <b>«Бэлэн»</b> болгож, худалдан авагч руу утсаар мэдэгдэнэ. Захиалгын кодыг нь шалгаж өгөөд <b>«Хүлээлгэн өгсөн»</b> болгоно.</p>
    <div style="display:grid;gap:12px">${(data ?? []).map((o) => {
      const prints = (o.order_items ?? []).filter((i) => i.print_size);
      return `<div class="panel"><div class="shead"><div><b class="num">${esc(o.code)}</b> · ${esc(o.recipient_name ?? "")} · <span class="num">${esc(o.phone ?? "")}</span><div class="meta">Оффисоос очиж авна · төлсөн ${dateMn(o.paid_at, true)}</div></div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><select class="inp" data-ful="${o.id}" style="width:auto">${FUL.map(([k, t]) => `<option value="${k}" ${o.fulfillment === k ? "selected" : ""}>${t}</option>`).join("")}</select><button class="btn teal sm" data-printdl="${o.id}" data-ids="${esc(JSON.stringify(prints.map((p) => p.media_id)))}">Эх файл татах (${prints.length})</button></div></div>
        <div class="mgrid">${prints.map((p) => `<div class="mcell"><a href="${esc(media(p.media?.preview_key))}" target="_blank"><img src="${esc(media(p.media?.thumb_key))}" alt=""></a><div class="mbar"><span>А5 · #${p.media_id}</span></div></div>`).join("")}</div>
        <input class="inp" data-note="${o.id}" value="${esc(o.fulfillment_note ?? "")}" placeholder="Тэмдэглэл (жишээ: 12/02 өгнө)"></div>`;
    }).join("") || '<p class="meta">Угаалгах захиалга алга.</p>'}</div>`;
}
