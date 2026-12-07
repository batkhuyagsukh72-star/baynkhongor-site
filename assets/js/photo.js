// Хонгор Зураг: events, gallery, selfie / bib search, cart, checkout (QPay or bank transfer), Миний зургууд.
import { $, $$, copy, dateMn, deviceToken, esc, fmt, num, overlay, pill, store, toast, after, saveLinks } from "./util.js?v=1796644311";
import { ApiError, cart, fn, media, rpc, sb, settings } from "./api.js?v=1796644311";
import { go, setMeta } from "./main.js?v=1796644311";
import { C } from "./content.js?v=1796644311";
import { track } from "./track.js?v=1796644311";
const trackAdd = (id) => track("AddToCart", { content_ids: [String(id)], content_type: "product", currency: "MNT" });

const ZLOGO = '<svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="14" fill="var(--amber)"/><circle cx="15" cy="15" r="6.5" fill="none" stroke="#2B1B00" stroke-width="2.4"/><path d="M15 1.5v7M28.5 15h-7M15 28.5v-7M1.5 15h7" stroke="#2B1B00" stroke-width="2.4"/></svg>';
const PAGE = 60;

function zhead(on) {
  const n = cart.ids().length;
  return `<div class="zhead"><div class="wrap"><a class="zlogo" href="/zurag">${ZLOGO}${esc(C.nav.photo_btn)}</a><nav aria-label="Хонгор Зураг"><a href="/zurag" class="${on === "zurag" ? "on" : ""}">Эвентүүд</a><a href="/zurag/ugaalga" class="${on === "print" ? "on" : ""}">${esc(C.print.title)}</a><a href="/minii-zurag" class="${on === "my" ? "on" : ""}">Миний зургууд</a><a href="/sags" class="${on === "cart" ? "on" : ""}">Сагс<span class="badge" id="cartBadge"${n ? "" : " hidden"}>${n}</span></a><a href="/studio">Зурагчны самбар</a></nav></div></div>`;
}
document.addEventListener("cart", () => {
  const b = $("#cartBadge"), n = cart.ids().length;
  if (b) { b.textContent = n; b.hidden = !n; }
  const bar = $("#cartbar");
  if (bar) bar.outerHTML = cartBar();
});
function cartBar() {
  const n = cart.ids().length;
  return n ? `<div class="cartbar" id="cartbar"><div class="wrap"><b class="num">${n} сонгосон</b><span style="opacity:.8">3+ зураг авбал хямдарна</span><div class="sp"></div><a class="btn amb sm" href="/sags">Сагс руу →</a></div></div>` : `<div id="cartbar" hidden></div>`;
}

export async function view(p, q) {
  let m;
  if (p === "/zurag") return vEvents(q);
  if (p === "/zurag/ugaalga") return vPrint();
  if ((m = p.match(/^\/zurag\/([a-z0-9-]+)$/))) return vEvent(m[1], q);
  if (p === "/sags") return vCart();
  if (p === "/minii-zurag") return vMy(q);
  return `<div class="wrap"><div class="empty">Хуудас олдсонгүй</div></div>`;
}

/* ───────── events list ───────── */
async function vEvents(q) {
  setMeta("Эвентийн зургууд", "Баянхонгорын эвент, тэмцээн, баярын зургууд. Selfie-гээрээ зургаа олоорой.");
  const cat = q.get("c") ?? "";
  // events_list also returns code-protected events (no cover, is_private) so visitors can find them and type the code
  const all = ((await rpc("events_list", { p_limit: 200 }).catch(() => [])) ?? [])
    .map((e) => ({ ...e, cover: e.preview_key ? { thumb_key: e.thumb_key, preview_key: e.preview_key } : null }));
  const list = (cat ? all.filter((e) => e.category === cat) : all).slice(0, 60);
  const allCats = [...new Set(all.map((c) => c.category))];
  const total = list.reduce((s, e) => s + e.photo_count, 0);
  return zhead("zurag") + `<div class="wrap"><section class="block"><div style="display:grid;gap:10px;margin-bottom:18px"><h1 style="font-size:clamp(32px,4.6vw,50px)">${esc(C.photos.title)}</h1><p style="color:var(--muted);max-width:60ch">${num(total)} зураг, ${list.length} эвент. ${esc(C.photos.intro)}</p></div>
    ${allCats.length > 1 ? `<div class="chips" style="margin-bottom:18px"><a class="chip ${!cat ? "on" : ""}" href="/zurag">Бүгд</a>${allCats.map((c) => `<a class="chip ${cat === c ? "on" : ""}" href="/zurag?c=${encodeURIComponent(c)}">${esc(c)}</a>`).join("")}</div>` : ""}
    ${list.length ? `<div class="evgrid">${list.map(evCard).join("")}</div>` : `<div class="empty"><b style="color:var(--ink)">Эвент удахгүй нэмэгдэнэ</b><span>Зурагчид зургаа оруулмагц энд гарна.</span></div>`}
  </section></div>` + cartBar();
}
const LOCK = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
function evCard(e) {
  if (e.is_private) return `<div class="ev locked"><a class="cv lockcv" href="/zurag/${esc(e.slug)}">${LOCK}<b>Кодтой эвент</b><span>Зохион байгуулагчаас авсан кодоороо нээнэ</span><span class="pill amb">${esc(e.category)}</span></a><div class="bd"><a href="/zurag/${esc(e.slug)}"><h3>${esc(e.name)}</h3></a><span class="meta"><span class="num">${dateMn(e.event_date)}</span>${e.place ? `·<span>${esc(e.place)}</span>` : ""}</span><div class="counts num"><span>${num(e.photo_count)} зураг</span></div><div class="acts"><a class="btn pri sm" href="/zurag/${esc(e.slug)}">Код оруулах</a></div></div></div>`;
  const cv = e.cover ? media(e.cover.preview_key) : "/assets/img/og-default.jpg";
  return `<div class="ev"><a class="cv" href="/zurag/${esc(e.slug)}"><img src="${esc(cv)}" alt="${esc(e.name)}" loading="lazy"><span class="pill amb">${esc(e.category)}</span>${e.is_free ? '<span class="pill free-pill">Үнэгүй</span>' : ""}</a><div class="bd"><a href="/zurag/${esc(e.slug)}"><h3>${esc(e.name)}</h3></a><span class="meta"><span class="num">${dateMn(e.event_date)}</span>${e.place ? `·<span>${esc(e.place)}</span>` : ""}</span><div class="counts num"><span>${num(e.photo_count)} зураг</span>${e.video_count ? `<span style="color:var(--muted)">${num(e.video_count)} видео</span>` : ""}</div><div class="acts"><a class="btn pri sm" href="/zurag/${esc(e.slug)}">Зураг үзэх</a><a class="btn out sm" href="/zurag/${esc(e.slug)}?face=1">Selfie-гээр хайх</a></div></div></div>`;
}

/* ───────── event page ───────── */
const E = { ev: null, code: null, items: [], after: 0, done: false, filter: null, label: "", tab: "face", busy: false };

async function vEvent(slug, q) {
  const code = q.get("code") || store.get("bk-code-" + slug, null);
  const ev = await rpc("event_by_slug", { p_slug: slug, p_code: code });
  if (!ev) {
    const gate = await rpc("event_gate", { p_slug: slug }).catch(() => null);
    if (gate) {
      if (code) store.set("bk-code-" + slug, null);
      setMeta(gate.name, `${dateMn(gate.event_date)} · кодтой эвент`);
      after(() => $("#gateForm")?.addEventListener("submit", (e) => { e.preventDefault(); const c = e.target.code.value.trim(); if (c) go(`/zurag/${slug}?code=${encodeURIComponent(c)}`, { replace: true }); }));
      return zhead("") + `<div class="wrap"><section class="block"><div class="gate panel"><span class="gate-ic">${LOCK}</span><span class="pill amb">${esc(gate.category)}</span><h1>${esc(gate.name)}</h1><p class="meta"><span class="num">${dateMn(gate.event_date)}</span>${gate.place ? ` · ${esc(gate.place)}` : ""} · <span class="num">${num(gate.photo_count)}</span> зураг</p><p>Энэ эвентийн зургийг зөвхөн зохион байгуулагчаас авсан кодоор үзнэ.</p><form id="gateForm" class="gate-f"><div class="field"><label for="code">Эвентийн код</label><input id="code" name="code" class="inp num" autocomplete="off" autocapitalize="characters" spellcheck="false" required ${code ? 'aria-invalid="true" aria-describedby="codeErr"' : ""}></div><button class="btn pri">Нээх</button></form>${code ? '<p class="gate-err" id="codeErr" role="alert">Код буруу байна. Дахин шалгаад оруулна уу.</p>' : ""}<a class="meta" href="/zurag">← Бүх эвент</a></div></section></div>`;
    }
    after(() => $("#codeForm")?.addEventListener("submit", (e) => { e.preventDefault(); const c = e.target.code.value.trim(); if (c) go(`/zurag/${slug}?code=${encodeURIComponent(c)}`, { replace: true }); }));
    return zhead("") + `<div class="wrap"><div class="two"><div class="empty panel"><b style="color:var(--ink)">Эвент олдсонгүй</b><span>Холбоос буруу эсвэл эвент хаагдсан байж болно.</span><a class="btn pri" href="/zurag">Бүх эвент</a></div><form class="panel" id="codeForm"><h2 style="font-size:22px">Хувийн эвент үү?</h2><p class="meta">Зохион байгуулагчаас авсан кодоо оруулна уу.</p><div class="field"><label for="code">Эвентийн код</label><input id="code" name="code" class="inp" autocomplete="off" required></div><button class="btn pri">Нээх</button></form></div></div>`;
  }
  if (code) store.set("bk-code-" + slug, code);
  setMeta(ev.name, `${dateMn(ev.event_date)} · ${ev.place ?? ""} · ${ev.photo_count} зураг`);
  track("ViewContent", { content_name: ev.name, content_category: "event", content_ids: [String(ev.id)] });
  if (E.ev?.id !== ev.id) Object.assign(E, { items: [], after: 0, done: false, filter: null, label: "", tab: "face", ph: null });
  Object.assign(E, { ev, code });
  if (!E.items.length) await loadMore();
  const cfg = await settings();
  after(() => { bindEvent(cfg); if (q.get("face")) $("#search")?.scrollIntoView({ behavior: "smooth", block: "center" }); });
  const cover = ev.cover_key ? media(ev.cover_key) : E.items[0] ? media(E.items[0].preview_key) : "/assets/img/og-default.jpg";
  const ph = (ev.photographers ?? []).length;
  return zhead("") + `<div class="wrap"><div class="ehero"><div class="cv"><img src="${esc(cover)}" alt="${esc(ev.name)}"></div><div class="einfo"><a href="/zurag" class="meta" style="font-weight:700">← Бүх эвент</a><span class="pill amb">${esc(ev.category)}</span><h1>${esc(ev.name)}</h1><span class="meta"><span class="num">${dateMn(ev.event_date)}</span>${ev.place ? `·<span>${esc(ev.place)}</span>` : ""}</span>
    <div class="counts num" style="display:flex;gap:14px;font-weight:800;flex-wrap:wrap"><span>${num(ev.photo_count)} зураг</span>${ev.video_count ? `<span>${num(ev.video_count)} видео</span>` : ""}${ph ? `<span style="color:var(--muted)">Зурагчин: ${esc(ev.photographers.join(", "))}</span>` : ""}</div>
    ${ev.is_free ? `<div class="free-box"><b>Бүх зураг үнэгүй</b><span>${esc(ev.free_note || "Зохион байгуулагч бүх зургийн төлбөрийг төлсөн.")} Зургаа олоод «Татах» дарж бүрэн чанараар нь аваарай.</span></div>` : `<div class="prices"><div class="price"><b class="num">${fmt(ev.price_photo)}</b><span>1 зураг</span></div><div class="price"><b class="num">${fmt(ev.price_photo3)}</b><span>3+ зураг тус бүр</span></div><div class="price"><b class="num">${fmt(ev.price_photo10)}</b><span>10+ зураг тус бүр</span></div></div>
    <p class="meta">${ev.video_count ? `Видео клип: ${fmt(ev.price_video)} · ` : ""}<a href="/zurag/ugaalga" style="color:var(--teal);font-weight:700">А5 угаалгах: ${fmt(ev.price_print_a5 ?? 10000)}</a> (файл дагалдана)${ev.price_print_extra != null && ev.price_print_extra !== ev.price_print_a5 ? ` · нэмэлт хувь ${fmt(ev.price_print_extra)}` : ""}</p>${ev.print_note ? `<p class="print-note">${esc(ev.print_note)}</p>` : ""}`}</div></div>
    <div class="search" id="search">${searchBlock()}</div>
    <div class="toolbar"><div id="resbar">${resultBar()}</div></div>
    <div id="gal">${gallery()}</div>
    <div class="more" id="moreWrap"${E.done || E.filter ? " hidden" : ""}><button class="btn out" id="moreBtn">Цааш үзэх</button></div>
  </div>${cartBar()}<div style="height:70px"></div>`;
}

async function loadMore() {
  if (E.done || E.busy) return;
  E.busy = true;
  try {
    const rows = E.ph
      ? await rpc("event_media_by", { p_event: E.ev.id, p_code: E.code, p_photographer: E.ph, p_after: E.after, p_limit: PAGE })
      : await rpc("event_media", { p_event: E.ev.id, p_code: E.code, p_after: E.after, p_limit: PAGE });
    E.items.push(...rows);
    if (rows.length) E.after = rows.at(-1).id;
    if (rows.length < PAGE) E.done = true;
  } finally { E.busy = false; }
}

function searchBlock() {
  const ev = E.ev;
  const tabs = `<div class="tabs" role="tablist"><button role="tab" aria-selected="${E.tab === "face"}" class="${E.tab === "face" ? "on" : ""}" data-tab="face">Selfie-гээр хайх</button>${ev.has_bibs ? `<button role="tab" aria-selected="${E.tab === "bib"}" class="${E.tab === "bib" ? "on" : ""}" data-tab="bib">Бибийн дугаараар</button>` : ""}</div>`;
  if (E.tab === "bib" && ev.has_bibs) {
    return tabs + `<form class="sf" id="bibForm"><div class="field" style="flex:1;min-width:160px;max-width:260px"><label for="bibq">Бибийн дугаар</label><input id="bibq" class="inp num" inputmode="numeric" pattern="[0-9]*" maxlength="6" placeholder="Жишээ: 1207" required></div><button class="btn pri" style="align-self:flex-end">Хайх</button></form><p class="note">Цээжин дээрх дугаарыг зургаас автоматаар уншсан. Дугаар нь харагдахгүй байгаа зураг олдохгүй байж болно, тэгвэл selfie-гээр хайгаарай.</p>`;
  }
  if (ev.faces_purged) return tabs + `<p class="note">Энэ эвентийн царайн хайлтын хугацаа дууссан (нууцлалын үүднээс 180 хоногийн дараа устгадаг). Зургуудыг доороос гүйлгэж үзнэ үү.</p>`;
  return tabs + `<div class="sf" id="faceRow"><div class="scan" id="scanBox" hidden><img id="selfiePrev" alt="Таны selfie"></div>
      <div style="display:grid;gap:10px;flex:1;min-width:240px">
        <label class="consent"><input type="checkbox" id="consent"><span>${esc(C.photos.consent)} <a href="/nuuts" style="text-decoration:underline">Нууцлал</a></span></label>
        <ul class="stips" aria-label="Selfie авах зөвлөгөө">${[
          ['<path d="M4 15c0-4 3.6-7 8-7s8 3 8 7"/><path d="M2 15h20"/><path d="M5 5l14 14"/>', "Малгай, нарны шил, маскаа авна"],
          ['<circle cx="12" cy="10" r="5"/><path d="M5 21c1-4 4-6 7-6s6 2 7 6"/>', "Нүүрээ урдаас, ойроос"],
          ['<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>', "Гэрэлтэй газар"],
          ['<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>', "Зурагт ганцаараа"],
        ].map(([d, t]) => `<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${d}</svg>${t}</li>`).join("")}</ul>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn amb" id="camBtn" type="button">Камераар selfie авах</button><label class="btn out" for="selfieFile" style="cursor:pointer">Зураг сонгох</label><input type="file" id="selfieFile" accept="image/*" hidden></div>
        <span class="meta" id="faceMsg">Эвентэд малгай, нарны шилтэй байсан ч selfie-ээ нүүр ил, урдаас авбал илүү сайн олно.</span></div></div>`;
}
function phChips() {
  const L = E.ev.photographer_list ?? [];
  if (L.length < 2) return "";
  return `<div class="chips" role="group" aria-label="Зурагчнаар шүүх" style="margin-top:8px"><button class="chip ${E.ph ? "" : "on"}" data-ph="">Бүх зурагчин</button>${L.map((p) => `<button class="chip ${E.ph === p.id ? "on" : ""}" data-ph="${esc(p.id)}">${esc(p.name)} <span class="num" style="opacity:.7">${num(p.n)}</span></button>`).join("")}</div>`;
}
function resultBar() {
  if (!E.filter) {
    const cur = (E.ev.photographer_list ?? []).find((p) => p.id === E.ph);
    return `<span class="meta">${cur ? `${esc(cur.name)}: ${num(cur.n)} файл` : `${num(E.ev.photo_count + E.ev.video_count)} файл`} · шинэ нь сүүлд</span>${phChips()}`;
  }
  return `<div class="result">${esc(E.label)}${E.ev.is_free && E.filter.length ? `<button class="btn amb sm" data-freeall>Олдсон ${E.filter.length > 50 ? "эхний 50" : "бүх"} зургийг татах</button>` : ""}<button class="btn out sm" id="clearF">Бүх зураг харах</button></div>`;
}
function tile(m, i, isMe) {
  const sel = cart.has(m.id);
  return `<div class="tile ${sel ? "sel" : ""}" data-i="${i}" tabindex="0" role="button" aria-label="Зургийг томруулах"><img src="${esc(media(m.thumb_key))}" alt="" loading="lazy" decoding="async">${isMe ? '<span class="me">✓ Та</span>' : ""}${m.kind === "video" ? `<span class="vid"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.5l7 4.5-7 4.5z" fill="#fff"/></svg>${m.duration_s ? Math.round(m.duration_s) + "с" : "Видео"}</span>` : ""}${E.ev?.is_free ? `<button class="add free" data-free="${m.id}">Татах</button>` : `<button class="add" data-add="${m.id}">${sel ? "✓ Сагсанд" : "+ Сагс"}</button>`}</div>`;
}
const shown = () => E.filter ?? E.items;
function gallery() {
  const list = shown();
  if (!list.length) return `<div class="empty"><b style="color:var(--ink)">${E.filter ? "Олдсонгүй" : "Зураг удахгүй нэмэгдэнэ"}</b><span>${E.filter ? "Өөр зураг эсвэл дугаараар дахин оролдоорой." : "Зурагчид зургаа оруулж байна."}</span></div>`;
  return `<div class="grid">${list.map((m, i) => tile(m, i, !!E.filter && E.tab === "face")).join("")}</div>`;
}
function refreshGallery() {
  $("#gal").innerHTML = gallery();
  $("#resbar").innerHTML = resultBar();
  $("#moreWrap").hidden = E.done || !!E.filter;
  $("#clearF")?.addEventListener("click", () => { E.filter = null; refreshGallery(); });
}

function bindEvent(cfg) {
  const root = $("#app");
  root.onclick = async (e) => {
    const t = e.target;
    const phb = t.closest("[data-ph]");
    if (phb) {
      const id = phb.dataset.ph || null;
      if (id === E.ph) return;
      Object.assign(E, { ph: id, items: [], after: 0, done: false });
      $("#gal").innerHTML = '<div class="empty"><span>Ачаалж байна…</span></div>';
      await loadMore(); refreshGallery(); return;
    }
    const tab = t.closest("[data-tab]");
    if (tab) { E.tab = tab.dataset.tab; $("#search").innerHTML = searchBlock(); bindSearch(cfg); return; }
    const fa = t.closest("[data-freeall]");
    if (fa) { freeDownload(E.filter.slice(0, 50).map((m) => m.id), fa); return; }
    const fr = t.closest("[data-free]");
    if (fr) { e.stopPropagation(); freeDownload([+fr.dataset.free], fr); return; }
    const add = t.closest("[data-add]");
    if (add) { e.stopPropagation(); const id = +add.dataset.add; const on = cart.toggle(id); if (on) trackAdd(id); add.textContent = on ? "✓ Сагсанд" : "+ Сагс"; add.closest(".tile").classList.toggle("sel", on); return; }
    const tl = t.closest(".tile[data-i]");
    if (tl) openLb(+tl.dataset.i);
  };
  root.onkeydown = (e) => { const tl = e.target.closest?.(".tile[data-i]"); if (tl && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openLb(+tl.dataset.i); } };
  $("#moreBtn")?.addEventListener("click", async () => { const b = $("#moreBtn"); b.disabled = true; await loadMore(); refreshGallery(); b.disabled = false; });
  const io = new IntersectionObserver(async (en) => { if (en[0].isIntersecting && !E.done && !E.filter) { await loadMore(); refreshGallery(); } }, { rootMargin: "800px" });
  if ($("#moreWrap")) io.observe($("#moreWrap"));
  document.addEventListener("rendered", () => io.disconnect(), { once: true });
  bindSearch(cfg);
}

function bindSearch(cfg) {
  $("#bibForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const bib = $("#bibq").value.replace(/\D/g, "");
    if (!bib) return;
    try {
      const ids = await rpc("search_bib", { p_event: E.ev.id, p_bib: bib });
      E.filter = ids.length ? await rpc("media_by_ids", { p_ids: ids }) : [];
      E.label = `Бибийн дугаар ${bib}: ${E.filter.length} зураг`;
      refreshGallery();
    } catch (err) { toast(err.message); }
  });
  const file = $("#selfieFile");
  if (!file) return;
  const need = () => { if ($("#consent").checked) return true; toast("Эхлээд зөвшөөрлийн нүдийг чагтална уу"); $("#consent").focus(); return false; };
  $("label[for=selfieFile]").addEventListener("click", (e) => { if (!need()) e.preventDefault(); });
  file.addEventListener("change", () => { const f = file.files[0]; file.value = ""; if (f) faceSearch(f, cfg); });
  $("#camBtn").addEventListener("click", () => {
    if (!need()) return;
    const touch = matchMedia("(hover: none)").matches;
    if (touch || !navigator.mediaDevices?.getUserMedia) {
      const i = document.createElement("input");
      i.type = "file"; i.accept = "image/*"; i.capture = "user";
      i.onchange = () => i.files[0] && faceSearch(i.files[0], cfg);
      i.click();
    } else openCamera((blob) => faceSearch(blob, cfg));
  });
}

function openCamera(done) {
  let stream;
  const o = overlay(`<div class="modal cam"><button class="x" data-close aria-label="Хаах">×</button><h2 style="font-size:24px">Selfie авах</h2><div class="camv"><video id="camv" playsinline autoplay muted></video><div class="ring"></div></div><p class="meta">Нүүрээ дугуй дотор байрлуулаад «Зураг авах» дарна уу.</p><div style="display:flex;gap:8px"><button class="btn amb" id="snap" autofocus>Зураг авах</button><button class="btn out" data-close>Болих</button></div></div>`,
    { onClose: () => stream?.getTracks().forEach((t) => t.stop()) });
  navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 } }, audio: false }).then((s) => {
    stream = s; $("#camv", o).srcObject = s;
  }).catch(() => { o.close(); toast("Камер нээгдсэнгүй. «Зураг сонгох»-оор оруулна уу."); });
  $("#snap", o).onclick = () => {
    const v = $("#camv", o);
    if (!v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext("2d"); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(v, 0, 0);
    c.toBlob((b) => { o.close(); done(b); }, "image/jpeg", 0.92);
  };
}

async function downscale(blob, max = 1024) {
  const bmp = await createImageBitmap(blob, { imageOrientation: "from-image" });
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

async function faceSearch(blob, cfg) {
  const msg = $("#faceMsg"), box = $("#scanBox"), prevImg = $("#selfiePrev");
  let canvas;
  try { canvas = await downscale(blob); } catch { return toast("Зургийг уншиж чадсангүй. JPEG эсвэл PNG оруулна уу."); }
  prevImg.src = canvas.toDataURL("image/jpeg", 0.7); box.hidden = false; box.classList.remove("done");
  msg.textContent = "Таны царайг эвентийн зургуудаас хайж байна…";
  try {
    let found;
    if (cfg.face_engine === "browser") {
      const { descriptorOf } = await import("./face.js?v=1796644311");
      const d = await descriptorOf(canvas);
      if (!d) throw new ApiError("no_face", "Зурган дээр царай олдсонгүй. Нүүрээ тод авна уу.");
      const hits = await rpc("match_faces", { p_event: E.ev.id, p_query: Array.from(d), p_threshold: 0.45 });
      found = hits.length ? await rpc("media_by_ids", { p_ids: hits.map((h) => h.media_id) }) : [];
      const order = new Map(hits.map((h, i) => [h.media_id, i]));
      found.sort((a, b) => order.get(a.id) - order.get(b.id));
    } else {
      const image = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
      found = (await fn("face-search", { event_id: E.ev.id, image, access_code: E.code })).media;
    }
    E.filter = found;
    E.label = found.length ? `Таны царайтай ${found.length} зураг олдлоо` : "Таны царайтай зураг олдсонгүй";
    if (found.length) msg.textContent = "Олдсон зургуудаа сагсанд нэмээрэй. Дутуу байвал өөр selfie-ээр дахин хайж эсвэл бүх зургаас хараарай.";
    else msg.innerHTML = `Олдсонгүй. Малгай, нарны шилгүй, урдаас гэрэлтэй газар дахин авч үзээрэй.${E.ev.has_bibs ? " Эсвэл <b>бибийн дугаараар</b> хайгаарай." : ""} Доороос бүх зургийг гүйлгэж ч олж болно.`;
    refreshGallery();
    $("#resbar").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    msg.innerHTML = `<span class="err">${esc(e.message)}</span>`;
  } finally {
    box.classList.add("done");
  }
}

/** Free events: originals straight from storage, no cart. */
async function freeDownload(ids, btn) {
  if (btn) { btn.disabled = true; btn.dataset.t = btn.textContent; btn.textContent = "Бэлтгэж байна…"; }
  try {
    const r = await fn("free-download", { media_ids: ids, code: E.code });
    await saveLinks(`baynkhongor-${E.ev?.slug ?? "zurag"}-${r.links.length}.zip`, r.links.map((l, i) => ({ url: l.url, filename: l.filename ?? `baynkhongor-${i + 1}.jpg` })), btn);
    toast(r.links.length > 1 ? `${r.links.length} зураг нэг zip файлаар татагдлаа` : "Зураг татагдаж байна", 4000);
  } catch (err) { toast(err.message, 4000); }
  finally { if (btn) { btn.disabled = false; btn.textContent = btn.dataset.t; } }
}

/* ───────── lightbox ───────── */
function openLb(i) {
  const list = shown();
  let k = i;
  const html = () => {
    const m = list[k], sel = cart.has(m.id), price = m.kind === "video" ? E.ev.price_video : E.ev.price_photo;
    return `<div class="lb"><button class="x" data-close aria-label="Хаах">×</button>${k > 0 ? '<button class="nav2 p" data-nav="-1" aria-label="Өмнөх">‹</button>' : ""}${k < list.length - 1 ? '<button class="nav2 n" data-nav="1" aria-label="Дараах">›</button>' : ""}
      <div class="frame"><img src="${esc(media(m.preview_key))}" alt="Эвентийн зураг ${k + 1}"></div>
      <div class="bar"><div><b>${esc(E.ev.name)}</b><div style="opacity:.75;font-size:13px">${k + 1} / ${list.length}${m.kind === "video" ? " · Видео клип" : ""}</div><button class="linkbtn" data-remove="${m.id}" style="color:#ccc">Устгуулах хүсэлт</button></div><div class="sp"></div>${E.ev.is_free ? `<span class="num" style="font-weight:800">Үнэгүй</span><button class="btn amb" data-lbfree="${m.id}">Бүрэн чанараар татах</button>` : `<span class="num" style="font-weight:800">${fmt(price)}</span><button class="btn ${sel ? "out" : "amb"}" data-lbadd="${m.id}">${sel ? "Сагснаас хасах" : "Сагсанд нэмэх"}</button>`}${m.kind === "photo" && !E.ev.is_free ? `<button class="btn ${cart.isPrint(m.id) ? "out" : "teal"}" data-lbprint="${m.id}">${cart.isPrint(m.id) ? "Угаалгахгүй" : `А5 угаалгах · ${fmt(E.ev.price_print_a5 ?? 10000)}`}</button>` : ""}</div></div>`;
  };
  const o = overlay(html(), { onClose: () => { document.removeEventListener("keydown", key); refreshGallery(); } });
  const redraw = () => { o.innerHTML = html(); };
  const key = (e) => { if (e.key === "ArrowRight" && k < list.length - 1) { k++; redraw(); } if (e.key === "ArrowLeft" && k > 0) { k--; redraw(); } };
  document.addEventListener("keydown", key);
  o.addEventListener("click", (e) => {
    const n = e.target.closest("[data-nav]"); if (n) { k += +n.dataset.nav; redraw(); return; }
    const fl = e.target.closest("[data-lbfree]"); if (fl) { freeDownload([+fl.dataset.lbfree], fl); return; }
    const a = e.target.closest("[data-lbadd]"); if (a) { const on = cart.toggle(+a.dataset.lbadd); if (on) trackAdd(+a.dataset.lbadd); toast(on ? "Сагсанд нэмэгдлээ" : "Сагснаас хасагдлаа"); redraw(); return; }
    const pr = e.target.closest("[data-lbprint]"); if (pr) { const id = +pr.dataset.lbprint, on = !cart.isPrint(id); cart.setPrint(id, on); toast(on ? `А5 угаалгахаар сагсанд нэмэгдлээ (файл дагалдана). Хэдэн хувь угаалгахаа сагсанд сонгоно.${E.ev?.print_note ? " " + E.ev.print_note : ""}` : "Угаалгах сонголт хасагдлаа", on ? 4500 : undefined); redraw(); return; }
    const r = e.target.closest("[data-remove]"); if (r) { o.close(); removalForm(+r.dataset.remove); }
  });
}

function removalForm(mediaId) {
  const o = overlay(`<form class="modal" id="rmForm"><button class="x" type="button" data-close aria-label="Хаах">×</button><h2 style="font-size:24px">Зураг устгуулах хүсэлт</h2><p class="meta">Зурган дээр өөрийгөө харуулахыг хүсэхгүй бол шалтгаанаа бичнэ үү. 3 ажлын өдөрт шийдвэрлэнэ.</p><div class="field"><label for="rr">Шалтгаан</label><textarea id="rr" class="inp" rows="3" maxlength="1000" required></textarea></div><div class="field"><label for="rc2">Холбоо барих утас / имэйл</label><input id="rc2" class="inp" maxlength="200" required></div><button class="btn pri">Илгээх</button></form>`);
  $("#rmForm", o).addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.from("removal_requests").insert({ media_id: mediaId, event_id: E.ev.id, reason: $("#rr", o).value.trim(), contact: $("#rc2", o).value.trim() });
    if (error) return toast("Илгээж чадсангүй. 9924 3404 руу залгана уу.");
    o.close(); toast("Хүсэлт хүлээн авлаа");
  });
}

/* ───────── cart & checkout ───────── */
async function vCart() {
  setMeta("Сагс");
  const ids = cart.ids();
  if (!ids.length) return zhead("cart") + `<div class="wrap"><div class="empty"><h2 style="color:var(--ink);font-size:30px">Сагс хоосон байна</h2><span>Эвентээс зургаа сонгоод энд нэмнэ.</span><a class="btn pri" href="/zurag">Эвентүүд үзэх</a></div></div>`;
  const printIds = cart.prints();
  const [items, quote, cfg] = await Promise.all([rpc("media_by_ids", { p_ids: ids }), rpc("quote_cart", { p_media: ids, p_print: printIds, p_qty: printIds.map((id) => cart.qty(id)) }), settings()]);
  const gone = ids.filter((id) => !items.some((m) => m.id === id));
  if (gone.length) { gone.forEach((id) => cart.toggle(id)); }
  const qmap = new Map(quote.map((x) => [x.media_id, x]));
  const subtotal = quote.reduce((s, x) => s + x.base_price, 0), total = quote.reduce((s, x) => s + x.unit_price, 0);
  const manual = cfg.manual_payment?.enabled;
  const nPrint = quote.filter((x) => x.print_size).length;
  const nCopies = quote.filter((x) => x.print_size).reduce((a, x) => a + (x.print_qty ?? 1), 0);
  // Seat delivery when every print comes from an event whose organisers bring prints to the seat (events.print_note).
  const printItems = items.filter((m) => qmap.get(m.id)?.print_size);
  const notes = [...new Set(printItems.map((m) => m.print_note).filter(Boolean))];
  const toSeat = nPrint > 0 && printItems.every((m) => m.print_note);
  after(() => bindCart(total, nPrint, toSeat));
  return zhead("cart") + `<div class="wrap"><div class="two"><div class="panel"><h1 style="font-size:32px">Сагс <span class="meta num">${items.length} файл</span></h1>
    ${items.map((m) => `<div class="citem"><div class="th"><img src="${esc(media(m.thumb_key))}" alt=""></div><div style="min-width:0"><b>${esc(m.event_name)}</b><div class="meta">${m.kind === "video" ? "Видео клип" : qmap.get(m.id)?.print_size ? `А5 угаалгах${(qmap.get(m.id)?.print_qty ?? 1) > 1 ? ` × ${qmap.get(m.id).print_qty} хувь` : ""} + файл` : "Файл"} · <span class="num">${fmt(qmap.get(m.id)?.unit_price ?? 0)}</span></div>${m.kind === "photo" ? `<div class="pr-row"><label class="check" style="font-size:13px"><input type="checkbox" data-print="${m.id}" ${qmap.get(m.id)?.print_size ? "checked" : ""}> А5 угаалгах</label>${qmap.get(m.id)?.print_size ? `<div class="qty" role="group" aria-label="Хэдэн хувь угаалгах"><button type="button" data-qty="${m.id}" data-d="-1" aria-label="Нэгээр хасах" ${(qmap.get(m.id)?.print_qty ?? 1) <= 1 ? "disabled" : ""}>−</button><span class="num" aria-live="polite">${qmap.get(m.id)?.print_qty ?? 1}</span><button type="button" data-qty="${m.id}" data-d="1" aria-label="Нэгээр нэмэх" ${(qmap.get(m.id)?.print_qty ?? 1) >= 20 ? "disabled" : ""}>+</button><span class="meta">хувь</span></div>` : ""}</div>` : ""}</div><button class="btn out sm" data-rm="${m.id}">Хасах</button></div>`).join("")}
    ${gone.length ? `<p class="note">${gone.length} файл зарагдахаа больсон тул сагснаас хасагдлаа.</p>` : ""}</div>
    <form class="panel" id="payForm"><h2 style="font-size:24px">Төлбөр</h2>
      <div class="sum"><span>${[items.length - nPrint ? `${items.length - nPrint} файл` : "", nPrint ? `${nPrint} зураг А5 угаалгах${nCopies > nPrint ? ` (${nCopies} хувь)` : ""}` : ""].filter(Boolean).join(" · ")}</span><b class="num">${fmt(subtotal)}</b></div>
      ${subtotal > total ? `<div class="sum" style="color:var(--ok)"><span>Олон зургийн хямдрал</span><b class="num">−${fmt(subtotal - total)}</b></div>` : items.length > nPrint ? `<div class="note">3 ба түүнээс дээш файл авбал нэг бүр нь хямдарна.</div>` : ""}
      <div class="sum tot"><span>Нийт</span><span class="num">${fmt(total)}</span></div>
      ${nPrint && toSeat ? `<fieldset class="paybox" style="border:0;margin:0"><b>Угаалгасан зургийг танд авчирч өгнө</b>
        ${notes.map((n) => `<p class="print-note" style="margin:0">${esc(n)}</p>`).join("")}
        <span class="meta">Файл нь төлбөр төлөгдмөгц «Миний зургууд»-д шууд нээгдэнэ.</span>
        <div class="field"><label for="rname">Таны нэр</label><input id="rname" class="inp" maxlength="80" required autocomplete="name"></div>
        <div class="field"><label for="rseat">Суудал / ширээ, байгууллага (заавал биш)</label><input id="rseat" class="inp" maxlength="120" placeholder="Жишээ: 12-р ширээ, Сангийн хэлтэс"></div></fieldset>`
      : nPrint ? `<fieldset class="paybox" style="border:0;margin:0"><b>Угаалгасан зургаа очиж авна</b>
        <div style="display:grid;gap:2px"><span class="meta">Хаяг, цаг</span><span style="font-weight:700">${esc(C.print.pickup)}</span></div>
        <span class="meta">${esc(C.print.ready_days)} ${esc(C.print.pickup_note)}</span>
        ${notes.length ? `<span class="meta">${notes.map(esc).join(" ")} (зөвхөн тухайн эвентийн зургийг тусад нь захиалбал)</span>` : ""}
        <span class="meta">Файл нь төлбөр төлөгдмөгц «Миний зургууд»-д шууд нээгдэнэ.</span>
        <div class="field"><label for="rname">Авах хүний нэр</label><input id="rname" class="inp" maxlength="80" required autocomplete="name"></div></fieldset>` : ""}
      <div class="field"><label for="phone">Утасны дугаар ${nPrint ? "(заавал)" : "(өөр төхөөрөмжөөс зургаа сэргээхэд хэрэгтэй)"}</label><input id="phone" class="inp num" inputmode="numeric" maxlength="8" pattern="[0-9]{8}" placeholder="8 оронтой" autocomplete="tel"></div>
      <div class="field"><label for="mail">Имэйл (заавал биш)</label><input id="mail" class="inp" type="email" placeholder="name@gmail.com" autocomplete="email"></div>
      <button class="btn amb" data-method="qpay">QPay-ээр төлөх</button>
      ${manual ? `<button class="btn out" type="button" data-method="manual">Банкны шилжүүлгээр төлөх</button>` : ""}
      <p class="meta">${esc(C.photos.checkout_note)}</p></form></div></div>`;
}

function bindCart(total, nPrint, toSeat) {
  $$("[data-rm]").forEach((b) => b.addEventListener("click", () => { cart.toggle(+b.dataset.rm); go("/sags", { replace: true }); }));
  $$("[data-print]").forEach((b) => b.addEventListener("change", () => { cart.setPrint(+b.dataset.print, b.checked); go("/sags", { replace: true }); }));
  $$("[data-qty]").forEach((b) => b.addEventListener("click", () => { const id = +b.dataset.qty; cart.setQty(id, cart.qty(id) + Number(b.dataset.d)); go("/sags", { replace: true }); }));
  let method = "qpay";
  $$("[data-method]").forEach((b) => b.addEventListener("click", () => { method = b.dataset.method; if (b.type === "button") $("#payForm").requestSubmit(); }));
  $("#payForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = $("#phone").value.replace(/\D/g, ""), email = $("#mail").value.trim();
    if (phone && phone.length !== 8) return toast("Утасны дугаар 8 оронтой");
    const extra = {};
    if (nPrint) {
      extra.recipient_name = $("#rname").value.trim();
      if (toSeat) extra.delivery_address = $("#rseat")?.value.trim() || null;
      if (!extra.recipient_name || phone.length !== 8) return toast("Угаалгах зурагт нэр, утас заавал хэрэгтэй");
    }
    const btns = $$("#payForm button"); btns.forEach((b) => (b.disabled = true));
    try {
      const r = await fn("checkout", { media_ids: cart.ids(), print_ids: cart.prints(), print_qty: cart.printQty(), token: deviceToken(), phone: phone || null, email: email || null, method, ...extra });
      track("InitiateCheckout", { value: r.total, currency: "MNT", num_items: r.items });
      payModal(r);
    } catch (err) { toast(err.message, 4000); }
    finally { btns.forEach((b) => (b.disabled = false)); }
  });
}

function payModal(r) {
  const isQ = r.method === "qpay" && r.qpay;
  const touch = matchMedia("(hover: none)").matches;
  const body = isQ
    ? `<div class="qr"><img src="data:image/png;base64,${esc(r.qpay.qr_image)}" alt="QPay QR код"><span class="meta" style="margin-top:8px">Банкны аппаараа QR уншуулна уу</span></div>
       ${(r.qpay.urls ?? []).length ? `<b style="font-size:14px">${touch ? "Банкны аппаар шууд төлөх" : "Утсан дээрээ банкны апп сонгох"}</b><div class="banks">${r.qpay.urls.slice(0, 12).map((u) => `<a class="bank" href="${esc(u.link)}"><img src="${esc(u.logo)}" alt="" width="22" height="22" style="border-radius:6px">${esc(u.description || u.name)}</a>`).join("")}</div>` : ""}`
    : `<div class="paybox"><div class="sum"><span>Банк</span><b>${esc(r.bank.bank)}</b></div><div class="sum"><span>Данс</span><b class="num">${esc(r.bank.account)} <button class="copy" type="button" data-cp="${esc(r.bank.account)}">Хуулах</button></b></div><div class="sum"><span>Хүлээн авагч</span><b>${esc(r.bank.holder)}</b></div><div class="sum"><span>Гүйлгээний утга</span><b class="num">${esc(r.code)} <button class="copy" type="button" data-cp="${esc(r.code)}">Хуулах</button></b></div><div class="sum"><span>Дүн</span><b class="num">${fmt(r.total)}</b></div></div><p class="note">Гүйлгээний утган дээр <b>${esc(r.code)}</b> кодыг заавал бичнэ үү. Админ шалгаж баталгаажуулмагц зураг тань нээгдэнэ.</p>`;
  const o = overlay(`<div class="modal"><button class="x" data-close aria-label="Хаах">×</button><div><span class="eyebrow">${isQ ? "QPay" : "Банкны шилжүүлэг"} · захиалга ${esc(r.code)}</span><h2 style="font-size:30px;margin-top:4px" class="num">${fmt(r.total)}</h2></div>${body}
    <div class="status" id="payStatus"><span class="spin"></span>Төлбөр хүлээж байна…</div><button class="btn pri" id="chk">Төлбөр шалгах</button><a class="btn out" href="/minii-zurag" data-close>Дараа шалгах · Миний зургууд</a></div>`,
    { onClose: () => clearInterval(timer) });
  $$("[data-cp]", o).forEach((b) => b.addEventListener("click", () => copy(b.dataset.cp)));
  const check = async (manualClick) => {
    try {
      const s = await fn("order-status", { order_id: r.order_id, token: deviceToken() });
      if (s.order.status === "paid") {
        clearInterval(timer); cart.clear();
        track("Purchase", { value: r.total, currency: "MNT", num_items: r.items, content_type: "product" }, r.code);
        $("#payStatus", o).innerHTML = '<span class="okm">✓ Төлбөр баталгаажлаа</span>';
        setTimeout(() => { o.close(); go("/minii-zurag"); }, 900);
      } else if (manualClick) toast(isQ ? "Төлбөр хараахан ороогүй байна" : "Админ шалгаж байна. Удахгүй нээгдэнэ.");
    } catch (e) { if (manualClick) toast(e.message); }
  };
  const started = Date.now();
  const timer = setInterval(() => { if (Date.now() - started > 15 * 60_000) clearInterval(timer); else check(false); }, isQ ? 3000 : 15000);
  $("#chk", o).addEventListener("click", () => check(true));
}

const PRINT_MN = { new: "Хүлээн авсан", printing: "Хэвлэж байна", ready: "Бэлэн", delivered: "Хүлээлгэн өгсөн" };

/* ───────── Зураг угаалгах ───────── */
async function vPrint() {
  setMeta(C.print.title, C.print.text);
  const cfg = await settings();
  const price = cfg.default_prices?.print_a5 ?? 10000;
  return zhead("print") + `<div class="wrap"><div class="two"><div style="display:grid;gap:14px;align-content:start"><span class="eyebrow">Хонгор Зураг</span><h1 style="font-size:clamp(32px,4.6vw,50px)">${esc(C.print.title)}</h1><p style="font-size:17px;max-width:56ch">${esc(C.print.text)}</p>
    <div class="prices"><div class="price"><b class="num">${fmt(price)}</b><span>А5 · 15×21 см · файл дагалдана</span></div></div>
    <ol style="display:grid;gap:8px;padding-left:20px"><li>Эвентээс зургаа selfie-гээр эсвэл бибийн дугаараар олно.</li><li>Зургаа томруулаад «А5 угаалгах»-ыг дарна, эсвэл сагсанд «А5 угаалгах»-ыг чагтална.</li><li>Нэр, утсаа бичээд QPay-ээр төлнө.</li><li>Бүрэн чанартай файл нь «Миний зургууд»-д шууд нээгдэнэ.</li><li>${esc(C.print.ready_days)} Угаалгасан зургаа оффисоос очиж авна.</li></ol>
    <a class="btn amb" href="/zurag" style="width:max-content">Эвентүүдээс зураг сонгох</a></div>
    <div class="panel" style="align-content:start"><h2 style="font-size:22px">Очиж авах</h2><div style="display:grid;gap:2px"><span class="meta">Хаяг, цаг</span><span style="font-weight:700">${esc(C.print.pickup)}</span></div><p class="meta">${esc(C.print.pickup_note)}</p><p class="meta">Асуух зүйл: <span class="num">${esc(C.about.phone)}</span></p></div></div></div>` + cartBar();
}

/* ───────── Миний зургууд ───────── */
async function vMy() {
  setMeta("Миний зургууд");
  const rows = await rpc("my_orders", { p_token: deviceToken() }).catch(() => []);
  const orders = new Map();
  for (const r of rows) {
    if (!orders.has(r.order_id)) orders.set(r.order_id, { id: r.order_id, code: r.code, status: r.status, total: r.total, created_at: r.created_at, fulfillment: r.fulfillment, delivery_method: r.delivery_method, items: [] });
    orders.get(r.order_id).items.push({ media_id: r.media_id, thumb_key: r.thumb_key, kind: r.kind, print_size: r.print_size, print_qty: r.print_qty ?? 1 });
  }
  const recovered = store.get("bk-recovered", []);
  const rec = [];
  for (const c of recovered) {
    try { const s = await fn("order-status", c); rec.push({ ...s.order, cred: c, items: s.items.map((i) => ({ media_id: i.media_id, thumb_key: i.media?.thumb_key, kind: i.media?.kind, print_size: i.print_size })) }); } catch { /* expired or wrong */ }
  }
  const list = [...orders.values(), ...rec.filter((r) => !orders.has(r.id))];
  after(() => bindMy(list));
  const orderHtml = (o) => `<div class="panel" style="margin-bottom:16px" data-order="${esc(o.id)}"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><b>Захиалга <span class="num">${esc(o.code)}</span> ${pill(o.status)}</b><span class="meta num">${dateMn(o.created_at, true)} · ${fmt(o.total)}</span></div>
    ${o.fulfillment && o.status === "paid" ? `<div class="note">А5 угаалгах ${o.items.filter((i) => i.print_size).length} зураг${o.items.filter((i) => i.print_size).reduce((a, i) => a + (i.print_qty ?? 1), 0) > o.items.filter((i) => i.print_size).length ? ` (${o.items.filter((i) => i.print_size).reduce((a, i) => a + (i.print_qty ?? 1), 0)} хувь)` : ""} · <b>${esc(PRINT_MN[o.fulfillment] ?? o.fulfillment)}</b>${o.fulfillment === "ready" ? ` · захиалгын кодоо хэлээд оффисоос авна уу: ${esc(C.print.pickup)}` : ""}</div>` : ""}
    ${o.status === "paid" ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn teal sm" data-dlall="${esc(o.id)}">Бүгдийг татах (${o.items.length})</button></div>` : o.status === "pending" ? `<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="meta">Төлбөр хүлээгдэж байна.</span><button class="btn out sm" data-recheck="${esc(o.id)}">Төлбөр шалгах</button></div>` : ""}
    <div class="grid">${o.items.map((it) => `<div class="tile" style="cursor:default"><img src="${esc(media(it.thumb_key))}" alt="" loading="lazy">${it.print_size ? `<span class="me" style="background:var(--teal)">А5${(it.print_qty ?? 1) > 1 ? ` × ${it.print_qty}` : ""}</span>` : ""}${o.status === "paid" ? `<button class="add" style="opacity:1;background:var(--teal)" data-dl="${esc(o.id)}:${it.media_id}">Татах</button>` : ""}</div>`).join("")}</div></div>`;
  return zhead("my") + `<div class="wrap"><section class="block"><h1 style="font-size:clamp(30px,4.4vw,46px);margin-bottom:14px">Миний зургууд</h1>
    ${list.length ? list.map(orderHtml).join("") : `<div class="empty panel" style="margin-bottom:16px"><b style="color:var(--ink)">Энэ төхөөрөмжөөс худалдан авалт хийгээгүй байна</b><span>Зураг авсны дараа энд бүрэн чанараар нь хадгалагдана.</span><a class="btn pri" href="/zurag">Эвентүүд үзэх</a></div>`}
    <form class="panel" id="recForm" style="max-width:460px"><h2 style="font-size:22px">Өөр төхөөрөмжөөс авсан уу?</h2><p class="meta">Захиалгын код болон төлбөр хийхдээ оруулсан утасны дугаараа бичнэ үү.</p><div class="field"><label for="rcode">Захиалгын код</label><input id="rcode" class="inp" placeholder="ХЗ-123456" required></div><div class="field"><label for="rphone">Утасны дугаар</label><input id="rphone" class="inp num" inputmode="numeric" maxlength="8" required></div><button class="btn pri">Сэргээх</button></form>
  </section></div>`;
}

function credFor(list, id) {
  const o = list.find((x) => x.id === id);
  return o?.cred ?? { order_id: id, token: deviceToken() };
}
async function download(cred, mediaId, btn, code) {
  const r = await fn("download", { ...cred, media_id: mediaId });
  await saveLinks(`baynkhongor-${code ?? "zurag"}.zip`, r.links, btn);
  if (r.links.length > 1) toast(`${r.links.length} файл нэг zip файлаар татагдлаа`, 4000);
}
function bindMy(list) {
  $("#app").onclick = async (e) => {
    const d = e.target.closest("[data-dl]");
    const all = e.target.closest("[data-dlall]");
    const re = e.target.closest("[data-recheck]");
    try {
      if (d) { const [id, mid] = d.dataset.dl.split(":"); d.disabled = true; await download(credFor(list, id), +mid); d.disabled = false; }
      if (all) { all.disabled = true; try { await download(credFor(list, all.dataset.dlall), undefined, all, list.find((x) => x.id === all.dataset.dlall)?.code); } catch (err) { toast(err.message, 4000); } all.disabled = false; }
      if (re) { const s = await fn("order-status", credFor(list, re.dataset.recheck)); if (s.order.status === "paid") go("/minii-zurag", { replace: true }); else toast("Төлбөр хараахан баталгаажаагүй"); }
    } catch (err) { toast(err.message, 4000); }
  };
  $("#recForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const cred = { code: $("#rcode").value.trim().toUpperCase(), phone: $("#rphone").value.replace(/\D/g, "") };
    try {
      await fn("order-status", cred);
      const rec = store.get("bk-recovered", []).filter((c) => c.code !== cred.code);
      store.set("bk-recovered", [...rec, cred]);
      go("/minii-zurag", { replace: true });
    } catch (err) { toast(err.message, 4000); }
  });
}
