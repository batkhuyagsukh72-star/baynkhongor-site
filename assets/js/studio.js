// Зурагчны самбар: e-mail code login, events, bulk upload, own media, revenue report, payout details.
import { $, $$, copy, dateMn, esc, fmt, num, pill, slugify, toast, after, downloadCsv, stamp } from "./util.js?v=1796644311";
import { fn, hasRole, media, rpc, sb, settings, staff } from "./api.js?v=1796644311";
import { go, setMeta } from "./main.js?v=1796644311";
import { prepare, put } from "./imgproc.js?v=1796644311";

const CATS = ["Спорт", "Марафон", "Наадам", "Төгсөлт", "Тоглолт", "Сургууль", "Хурим", "Албан ёсны", "Бусад"];

/* ───────── login (shared with admin) ───────── */
export function loginView(title = "Зурагчны самбар", lead = "Эвент бүрийн мянга мянган зургийг нэг дор оруулна. Систем усан тэмдэг, жижиг хувилбар, царай болон бибийн индексийг автоматаар үүсгэнэ.") {
  after(bindLogin);
  return `<div class="wrap"><div class="two"><div style="display:grid;gap:12px;align-content:start"><span class="eyebrow">Ажилтан, зурагчдад</span><h1 style="font-size:clamp(32px,4.6vw,50px)">${esc(title)}</h1><p style="color:var(--muted);max-width:56ch">${esc(lead)}</p></div>
    <div class="panel" id="loginBox"><h2 style="font-size:24px">Нэвтрэх</h2><form id="emForm" class="form"><div class="field"><label for="em">Имэйл</label><input id="em" class="inp" type="email" autocomplete="email" required placeholder="name@gmail.com"></div><button class="btn pri">Код авах</button><p class="meta">Нууц үг шаардахгүй. Админ таныг бүртгэсэн бол имэйлээр нэвтрэх код (эсвэл холбоос) ирнэ.</p></form>
    <form id="otpForm" class="form" hidden><p class="meta" id="otpTo"></p><div class="field"><label for="otp">Код</label><input id="otp" class="inp num" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></div><button class="btn teal">Нэвтрэх</button><button class="linkbtn" type="button" id="otpBack">Өөр имэйл</button></form></div></div></div>`;
}
function bindLogin() {
  let email = "";
  $("#emForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    email = $("#em").value.trim().toLowerCase();
    const b = e.submitter; b.disabled = true;
    // The e-mail carries a code; until the custom template is set it may carry only a link, which lands back on this page.
    const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: location.origin + location.pathname } });
    b.disabled = false;
    if (error) return toast(/not found|signups not allowed|Signups|Database error|not_invited/i.test(error.message) ? "Энэ имэйл бүртгэлгүй байна. Админд хандана уу." : /rate|seconds/i.test(error.message) ? "Түр хүлээгээд дахин оролдоно уу." : error.message, 5000);
    $("#emForm").hidden = true; $("#otpForm").hidden = false;
    $("#otpTo").textContent = `${email} хаяг руу код илгээлээ. Имэйл дэх кодыг бичих эсвэл холбоос дээр дарна уу. Spam хавтсаа ч шалгаарай.`;
    $("#otp").focus();
  });
  $("#otpForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.auth.verifyOtp({ email, token: $("#otp").value.replace(/\D/g, ""), type: "email" });
    if (error) return toast("Код буруу эсвэл хугацаа дууссан");
    await staff(true);
    go(location.pathname, { replace: true });
  });
  $("#otpBack")?.addEventListener("click", () => { $("#emForm").hidden = false; $("#otpForm").hidden = true; });
}
export async function logout() { await sb.auth.signOut(); await staff(true); go("/studio", { replace: true }); }

/* ───────── router ───────── */
export async function view(p, q) {
  setMeta("Зурагчны самбар");
  const me = await staff();
  if (!me) return loginView();
  if (!hasRole(me, "photographer")) {
    return `<div class="wrap"><div class="empty"><b style="color:var(--ink)">Танд зурагчны эрх алга</b><a class="btn pri" href="/admin">Редакцийн самбар руу</a></div></div>`;
  }
  let m;
  const tab = (m = p.match(/^\/studio\/(e)\/(\d+)$/)) ? "event" : p === "/studio/report" ? "report" : p === "/studio/profile" ? "profile" : "events";
  const head = `<div class="wrap"><section class="block" style="padding-bottom:0"><div class="shead"><div><span class="eyebrow">Зурагчны самбар</span><h1 style="font-size:clamp(28px,4vw,40px)">Сайн байна уу, ${esc(me.display_name)}</h1></div><div style="display:flex;gap:8px;flex-wrap:wrap">${hasRole(me, "editor") || me.roles.includes("admin") ? '<a class="btn out sm" href="/admin">Редакцийн самбар</a>' : ""}<button class="btn out sm" id="logoutBtn">Гарах</button></div></div>
    <nav class="stabs"><a href="/studio" class="${tab === "events" || tab === "event" ? "on" : ""}">Эвентүүд</a><a href="/studio/report" class="${tab === "report" ? "on" : ""}">Орлогын тайлан</a><a href="/studio/profile" class="${tab === "profile" ? "on" : ""}">Миний мэдээлэл</a></nav></section></div>`;
  after(() => $("#logoutBtn")?.addEventListener("click", logout));
  let body;
  if (tab === "event") body = await vManage(me, +m[2]);
  else if (tab === "report") body = await vReport(me);
  else if (tab === "profile") body = vProfile(me);
  else body = await vEvents(me, q);
  return head + `<div class="wrap" style="padding-bottom:40px">${body}</div>`;
}

/* Free event: an organisation paid, so every photo downloads free. Only admins see / set it (DB trigger enforces). */
const freeBlock = (me, ev = {}) => me.roles.includes("admin") ? `<label class="check free-chk"><input type="checkbox" name="is_free" ${ev.is_free ? "checked" : ""}> <span><b>Үнэгүй эвент</b> — байгууллага төлсөн, бүх зургийг хүн бүр үнэгүй татна</span></label>
      <div class="field" ${ev.is_free ? "" : "hidden"}><label>Ивээн тэтгэгч (сайтад харагдана)</label><input name="free_note" class="inp" maxlength="160" placeholder="Зургийг «Хонгор ХХК» ивээн тэтгэв" value="${esc(ev.free_note ?? "")}"></div>` : "";
function bindFree(f) {
  if (!f?.is_free) return;
  const sync = () => { f.free_note.closest(".field").hidden = !f.is_free.checked; f.querySelectorAll("[data-prices]").forEach((p) => (p.hidden = f.is_free.checked)); };
  f.is_free.addEventListener("change", sync); sync();
}
const printNoteField = (ev = {}) => `<div class="field" data-prices><label>Угаалгах зургийн тайлбар (заавал биш)</label><input name="print_note" class="inp" maxlength="200" placeholder="Бэлэн болмогц таны ширээн дээр аваачаад өгнө." value="${esc(ev.print_note ?? "")}"><span class="meta">Бөглөвөл худалдан авагч А5 зургаа очиж авахгүй: суудал, ширээгээ бичээд, та хүргэж өгнө (хурал, ёслол г.м.).</span></div>`;
const freeRow = (f) => f.is_free ? { is_free: f.is_free.checked, free_note: f.is_free.checked ? f.free_note.value.trim() || null : null } : {};

/* ───────── events ───────── */
async function vEvents(me) {
  const { data: all } = await sb.from("events").select("id, slug, name, event_date, place, status, photo_count, video_count, faces_indexed, is_private, is_free, created_by").order("event_date", { ascending: false }).limit(300);
  const { data: asg } = await sb.from("event_photographers").select("event_id").eq("user_id", me.user_id);
  const mineIds = new Set((asg ?? []).map((a) => a.event_id));
  const evs = me.roles.includes("admin") ? all : (all ?? []).filter((e) => e.created_by === me.user_id || mineIds.has(e.id));
  const cfg = await settings();
  const pr = cfg.default_prices ?? { photo: 4000, photo3: 3500, photo10: 3000, video: 5000 };
  after(() => {
    if (location.hash === "#newEvent") { const f = $("#newEv"); f?.scrollIntoView({ block: "start", behavior: "smooth" }); setTimeout(() => $("#ne1")?.focus(), 300); }
    const f = $("#newEv");
    f.name.addEventListener("input", () => { if (!f.slug.dataset.touched) f.slug.value = slugify(f.name.value) + "-" + new Date().getFullYear(); });
    f.slug.addEventListener("input", () => (f.slug.dataset.touched = 1));
    f.is_private.addEventListener("change", () => (f.access_code.closest(".field").hidden = !f.is_private.checked));
    bindFree(f);
    f.addEventListener("submit", async (e) => {
      e.preventDefault();
      const row = {
        name: f.name.value.trim(), slug: f.slug.value.trim(), category: f.category.value, event_date: f.event_date.value, place: f.place.value.trim() || null,
        has_bibs: f.has_bibs.checked, is_private: f.is_private.checked, access_code: f.is_private.checked ? f.access_code.value.trim() || null : null,
        price_photo: +f.price_photo.value, price_photo3: +f.price_photo3.value, price_photo10: +f.price_photo10.value, price_video: +f.price_video.value,
        price_print_a5: +f.price_print_a5.value, price_print_extra: f.price_print_extra.value === "" ? null : +f.price_print_extra.value, created_by: me.user_id, status: me.roles.includes("admin") ? "published" : "pending", print_note: f.print_note.value.trim() || null, ...freeRow(f),
      };
      if (!/^[a-z0-9-]{3,80}$/.test(row.slug)) return toast("Холбоосын нэр зөвхөн латин жижиг үсэг, тоо, зураастай байна");
      const { data, error } = await sb.from("events").insert(row).select("id").single();
      if (error) return toast(error.code === "23505" ? "Ийм холбоостой эвент байна" : error.message, 4000);
      toast(row.status === "pending" ? "Эвент үүслээ. Админ баталмагц нийтэд харагдана." : "Эвент үүслээ");
      if (row.status === "published") fn("publish-page", { kind: "event", id: data.id }).catch(() => {});
      go(`/studio/e/${data.id}`);
    });
  });
  return `<div class="two" style="padding-top:0"><div class="panel"><h2 style="font-size:24px">Миний эвентүүд</h2>${(evs ?? []).length ? `<div class="tbl-wrap" style="border:0"><table><thead><tr><th>Эвент</th><th>Огноо</th><th class="r">Зураг</th><th class="r">Царай</th><th>Төлөв</th></tr></thead><tbody class="num">${evs.map((e) => `<tr><td><a href="/studio/e/${e.id}" style="font-weight:800;color:var(--teal)">${esc(e.name)}</a>${e.is_private ? ' <span class="pill ghost">кодтой</span>' : ""}${e.is_free ? ' <span class="pill free-pill">үнэгүй</span>' : ""}</td><td>${dateMn(e.event_date)}</td><td class="r">${num(e.photo_count + e.video_count)}</td><td class="r">${num(e.faces_indexed)}</td><td>${pill(e.status)}</td></tr>`).join("")}</tbody></table></div>` : `<p class="meta">Одоогоор эвент алга. Баруун талаас шинээр үүсгэнэ үү.</p>`}</div>
    <form class="panel form" id="newEv"><h2 style="font-size:24px">Шинэ эвент</h2>
      <div class="field"><label for="ne1">Нэр</label><input id="ne1" name="name" class="inp" required maxlength="120" placeholder="Хонгорын гүйлт 2026"></div>
      <div class="field"><label for="ne2">Холбоос</label><input id="ne2" name="slug" class="inp" required maxlength="80" pattern="[a-z0-9-]{3,80}" placeholder="khongoriin-guilt-2026"><span class="meta">baynkhongor.mn/zurag/<b>холбоос</b></span></div>
      <div class="row"><div class="field"><label for="ne3">Төрөл</label><select id="ne3" name="category" class="inp">${CATS.map((c) => `<option>${c}</option>`).join("")}</select></div><div class="field"><label for="ne4">Огноо</label><input id="ne4" name="event_date" type="date" class="inp" required></div></div>
      <div class="field"><label for="ne5">Газар</label><input id="ne5" name="place" class="inp" maxlength="120" placeholder="Аймгийн цэнгэлдэх"></div>
      <label class="check"><input type="checkbox" name="has_bibs"> Бибийн дугаартай (марафон, гүйлт)</label>
      <label class="check"><input type="checkbox" name="is_private"> Кодтой эвент (сайт дээр харагдана, зургийг код мэдэх хүн үзнэ)</label>
      <div class="field" hidden><label for="ne6">Нэвтрэх код</label><input id="ne6" name="access_code" class="inp" maxlength="30"></div>
      ${freeBlock(me)}
      <div class="row" data-prices><div class="field"><label>1 зураг ₮</label><input name="price_photo" type="number" min="0" step="100" class="inp num" value="${pr.photo}"></div><div class="field"><label>3+ зураг ₮</label><input name="price_photo3" type="number" min="0" step="100" class="inp num" value="${pr.photo3}"></div><div class="field"><label>10+ зураг ₮</label><input name="price_photo10" type="number" min="0" step="100" class="inp num" value="${pr.photo10}"></div><div class="field"><label>Видео ₮</label><input name="price_video" type="number" min="0" step="100" class="inp num" value="${pr.video}"></div><div class="field"><label>А5 угаалгах ₮</label><input name="price_print_a5" type="number" min="0" step="500" class="inp num" value="${pr.print_a5 ?? 10000}"></div><div class="field"><label>Нэмэлт хувь ₮</label><input name="price_print_extra" type="number" min="0" step="500" class="inp num" placeholder="А5-тай адил" title="Нэг зургийг 2 ба түүнээс олон хувь угаалгахад нэмэлт хувь бүрийн үнэ. Хоосон бол А5-ын үнээр."></div></div>
      ${printNoteField()}
      <button class="btn pri">Эвент үүсгэх</button></form></div>`;
}

/* ───────── manage one event: upload + media ───────── */
let Q = null; // upload queue state survives re-render of the same event
async function vManage(me, id) {
  const { data: ev } = await sb.from("events").select("*").eq("id", id).maybeSingle();
  if (!ev) return `<div class="empty">Эвент олдсонгүй эсвэл танд эрх алга.</div>`;
  const { data: items } = await sb.from("media").select("id, kind, thumb_key, state, face_count, bibs, error, photographer_id").eq("event_id", id).order("id", { ascending: false }).limit(300);
  const mine = (items ?? []).filter((m) => m.photographer_id === me.user_id || me.roles.includes("admin"));
  const cfg = await settings();
  after(() => bindManage(me, ev, cfg));
  return `<p style="margin-bottom:12px"><a href="/studio" class="meta" style="font-weight:700">← Миний эвентүүд</a></p>
    <div class="shead" style="margin-bottom:16px"><div><h2 style="font-size:32px">${esc(ev.name)}</h2><span class="meta">${dateMn(ev.event_date)} · ${esc(ev.place ?? "")} · ${pill(ev.status)} ${ev.status === "published" ? `· <a href="/zurag/${esc(ev.slug)}" style="color:var(--teal);font-weight:700">Нийтийн хуудас →</a>` : ""}</span></div>
    <div class="kpis num" style="grid-template-columns:repeat(3,minmax(0,1fr));min-width:min(100%,420px)"><div class="kpi"><b>${num(ev.photo_count)}</b><span>зураг</span></div><div class="kpi"><b>${num(ev.video_count)}</b><span>видео</span></div><div class="kpi"><b>${num(ev.faces_indexed)}</b><span>царай</span></div></div></div>
    ${visBar(me, ev)}
    ${editForm(me, ev)}
    <div class="panel"><h3 style="font-size:22px">Зураг, видео оруулах</h3>
      <label class="drop" id="drop" for="up"><b style="font-size:16px">Зургаа энд чирж оруулах эсвэл дарж сонгох</b><span style="font-size:13px">JPEG/PNG зураг, MP4/MOV видео · олон файл зэрэг · интернэт тасарвал дахин оруулахад үргэлжилнэ</span></label>
      <input id="up" type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime" multiple hidden>
      <div class="note">Усан тэмдэг, жижиг хувилбарыг таны компьютер дээр бэлтгэнэ. Эх файл хувийн сан руу шууд очих бөгөөд зөвхөн худалдан авсан хүнд нээгдэнэ. Царайн хайлт: ${cfg.face_engine === "browser" ? "браузерын (үнэгүй) хөдөлгүүр" : "AWS Rekognition"}.</div>
      <div id="qsum" class="status" hidden></div><div id="uplist"></div></div>
    <div class="panel" style="margin-top:18px"><div class="shead"><h3 style="font-size:22px">Оруулсан файлууд <span class="meta num">${num(mine.length)}${mine.length === 300 ? "+" : ""}</span></h3><button class="btn out sm" id="retryFailed"${mine.some((m) => m.state === "failed") ? "" : " hidden"}>Алдаатайг дахин боловсруулах</button></div>
      <div class="mgrid" id="mgrid">${mine.map(mcell).join("") || '<p class="meta">Одоогоор файл алга.</p>'}</div></div>`;
}
/** Where the event stands on the public site, with the one-click actions to change it. */
function visBar(me, ev) {
  const admin = me.roles.includes("admin");
  const canEdit = admin || (ev.created_by === me.user_id && ev.status === "pending");
  const url = `/zurag/${ev.slug}${ev.is_private && ev.access_code ? `?code=${encodeURIComponent(ev.access_code)}` : ""}`;
  const [cls, title, text] = ev.status === "pending" ? ["wait", "Админы баталгааг хүлээж байна", "Зургаа одоо оруулж болно. Админ «Нийтлэх» дармагц сайт дээр гарна."]
    : ev.status === "hidden" ? ["off", "Сайтаас нуусан", "Энэ эвент сайт дээр харагдахгүй байна."]
    : ev.is_private ? ["priv", "Кодтой эвент — сайт дээр харагдана, зургийг код мэдэх хүн үзнэ", `Эвентийн жагсаалтад «Кодтой» гэж гарна, нээхэд код асууна${ev.access_code ? ` (код: ${esc(ev.access_code)})` : ""}. Кодтой холбоосоор орсон хүн шууд үзнэ. Бүх хүнд нээх бол «Нийтэд нээх» дарна.`]
    : ["on", "Сайт дээр нийтлэгдсэн", "Бүх хүн эвентийн жагсаалтаас олж, зургаа хайж чадна. Шинээр оруулсан зураг боловсруулагдмагц шууд гарна."];
  const acts = [
    ev.status === "published" ? `<a class="btn out sm" href="${esc(url)}" target="_blank" rel="noopener">Сайт дээр харах</a>` : "",
    ev.status === "published" && ev.is_private ? `<button type="button" class="btn out sm" data-vis="copy" data-url="${esc(url)}">Холбоос хуулах</button>` : "",
    ev.is_private ? `<button type="button" class="btn teal sm" data-vis="public">Нийтэд нээх</button>` : "",
    admin && ev.status !== "published" ? `<button type="button" class="btn pri sm" data-vis="publish">Сайтад нийтлэх</button>` : "",
    admin && ev.status === "published" ? `<button type="button" class="btn out sm" data-vis="hide">Сайтаас нуух</button>` : "",
    canEdit ? `<button type="button" class="btn out sm" data-vis="code">${ev.is_private && ev.access_code ? "Код солих" : "Кодтой болгох"}</button>` : "",
  ].join("");
  // 6 characters without look-alikes (0/O, 1/I): hard to guess, easy to read out at a table
  const code = ev.access_code || Array.from(crypto.getRandomValues(new Uint32Array(6)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");
  const codeForm = canEdit ? `<form class="vis-code" id="visCode" hidden><div class="field"><label for="visC">Эвентийн код</label><input id="visC" name="c" class="inp num" maxlength="30" required value="${esc(code)}"></div><button class="btn pri sm">${admin && ev.status !== "published" ? "Кодтой нийтлэх" : "Хадгалах"}</button><button type="button" class="btn out sm" data-vis="cancel">Болих</button><span class="meta">Эвент сайтын жагсаалтад «Кодтой» гэж харагдаж, нээхэд энэ кодыг асууна. Хадгалмагц кодтой холбоос хуулагдана.</span></form>` : "";
  return `<div class="vis-bar ${cls}" id="visBar"><span class="vis-dot" aria-hidden="true"></span><div class="vis-tx"><b>${title}${ev.is_free ? ' <span class="pill free-pill">үнэгүй эвент</span>' : ""}</b><span>${text}${ev.is_free ? ` Зургууд үнэгүй татагдана${ev.free_note ? ` («${esc(ev.free_note)}»)` : ""}.` : ""}</span></div><div class="vis-acts">${acts}</div>${codeForm}</div>`;
}
const mcell = (m) => `<div class="mcell ${m.state === "hidden" ? "hid" : ""}" data-mid="${m.id}" data-tk="${esc(m.thumb_key ?? "")}">${m.thumb_key && m.thumb_key !== "pending" && m.state !== "uploading" ? `<img src="${esc(media(m.thumb_key))}" alt="" loading="lazy">` : ""}<div class="mbar"><span>${m.state === "ready" ? (m.face_count ? m.face_count + " царай" : "") + (m.bibs?.length ? " #" + m.bibs[0] : "") : pill(m.state)}</span>${m.state === "ready" || m.state === "hidden" ? `<span style="display:flex;gap:3px">${m.state === "ready" ? `<button data-cover="${m.id}" title="Эвентийн нүүр зураг болгох">Нүүр</button>` : ""}<button data-hide="${m.id}" data-st="${m.state}">${m.state === "hidden" ? "Харуулах" : "Нуух"}</button></span>` : ""}</div></div>`;

function bindManage(me, ev, cfg) {
  const input = $("#up"), drop = $("#drop");
  $("#visBar")?.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-vis]"); if (!b) return;
    const act = b.dataset.vis;
    if (act === "copy") return copy(location.origin + b.dataset.url);
    if (act === "code" || act === "cancel") { const fm = $("#visCode"); fm.hidden = act === "cancel"; if (!fm.hidden) { fm.c.focus(); fm.c.select(); } return; }
    const patch = { public: { is_private: false, access_code: null }, publish: { status: "published" }, hide: { status: "hidden" } }[act];
    b.disabled = true;
    const { error } = await sb.from("events").update(patch).eq("id", ev.id);
    if (error) { b.disabled = false; return toast(error.message, 4000); }
    fn("publish-page", { kind: "event", id: ev.id }).catch(() => {});
    toast({ public: "Эвент бүх хүнд нээгдлээ", publish: "Сайтад нийтэллээ", hide: "Сайтаас нууллаа" }[act]);
    go(location.pathname, { replace: true });
  });
  $("#visCode")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const c = e.target.c.value.trim(); if (!c) return;
    const patch = { is_private: true, access_code: c, ...(me.roles.includes("admin") && ev.status !== "published" ? { status: "published" } : {}) };
    const btn = e.target.querySelector(".btn.pri"); btn.disabled = true;
    const { error } = await sb.from("events").update(patch).eq("id", ev.id);
    if (error) { btn.disabled = false; return toast(error.message, 4000); }
    fn("publish-page", { kind: "event", id: ev.id }).catch(() => {});
    const link = `${location.origin}/zurag/${ev.slug}?code=${encodeURIComponent(c)}`;
    try { await navigator.clipboard.writeText(link); toast(`Код «${c}» тавигдлаа. Кодтой холбоос хуулагдлаа`, 4000); } catch { toast(`Код «${c}» тавигдлаа. Холбоос: ${link}`, 8000); }
    go(location.pathname, { replace: true });
  });
  input.addEventListener("change", () => { enqueue([...input.files], ev, cfg); input.value = ""; });
  ["dragenter", "dragover"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.style.borderStyle = "solid"; }));
  ["dragleave", "drop"].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.style.borderStyle = "dashed"; }));
  drop.addEventListener("drop", (e) => enqueue([...e.dataTransfer.files], ev, cfg));
  $("#mgrid").addEventListener("click", async (e) => {
    const cv = e.target.closest("[data-cover]");
    if (cv) {
      const { error } = await sb.from("events").update({ cover_media_id: +cv.dataset.cover }).eq("id", ev.id);
      if (error) return toast("Нийтлэгдсэн эвентийн нүүр зургийг админ сольно");
      if (ev.status === "published") fn("publish-page", { kind: "event", id: ev.id }).catch(() => {});
      return toast("Нүүр зураг солигдлоо");
    }
    const b = e.target.closest("[data-hide]"); if (!b) return;
    const next = b.dataset.st === "hidden" ? "ready" : "hidden";
    const { error } = await sb.from("media").update({ state: next }).eq("id", +b.dataset.hide);
    if (error) return toast(error.message);
    const cell = b.closest(".mcell");
    cell.outerHTML = mcell({ id: +b.dataset.hide, state: next, thumb_key: cell.dataset.tk });
  });
  $("#retryFailed")?.addEventListener("click", async () => {
    const { data } = await sb.from("media").select("id").eq("event_id", ev.id).eq("state", "failed").limit(25);
    if (!data?.length) return;
    try { const r = await fn("process-photo", { media_ids: data.map((d) => d.id) }); toast(`${r.results.filter((x) => x.ok).length} файл бэлэн боллоо`); go(location.pathname, { replace: true }); }
    catch (err) { toast(err.message); }
  });
  bindFree($("#evEdit"));
  $("#evEdit")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const row = {
      name: f.name.value.trim(), category: f.category.value, event_date: f.event_date.value, place: f.place.value.trim() || null,
      has_bibs: f.has_bibs.checked, is_private: f.is_private.checked, access_code: f.is_private.checked ? f.access_code.value.trim() || null : null,
      price_photo: +f.price_photo.value, price_photo3: +f.price_photo3.value, price_photo10: +f.price_photo10.value, price_video: +f.price_video.value,
      price_print_a5: +f.price_print_a5.value, price_print_extra: f.price_print_extra.value === "" ? null : +f.price_print_extra.value, print_note: f.print_note.value.trim() || null, ...freeRow(f),
    };
    const { error } = await sb.from("events").update(row).eq("id", ev.id);
    if (error) return toast(error.message, 4000);
    if (ev.status === "published") fn("publish-page", { kind: "event", id: ev.id }).catch(() => {});
    toast("Хадгаллаа"); go(location.pathname, { replace: true });
  });
  $("#evDel")?.addEventListener("click", async (e) => {
    const b = e.currentTarget;
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "Бүх зургийн хамт устгах уу? Дахин дар"; return; }
    await sb.from("events").update({ status: "hidden" }).eq("id", ev.id);
    fn("publish-page", { kind: "event", id: ev.id }).catch(() => {});
    const { error } = await sb.from("events").delete().eq("id", ev.id);
    if (error) { toast("Зарагдсан зурагтай тул эвентийг устгаагүй, нуулаа."); return go(location.pathname, { replace: true }); }
    toast("Устгалаа"); go("/studio", { replace: true });
  });
  if (Q?.eventId === ev.id) renderQueue();
}

function editForm(me, ev) {
  const can = me.roles.includes("admin") || (ev.created_by === me.user_id && ev.status === "pending");
  if (!can) return "";
  const cats = CATS.includes(ev.category) ? CATS : [ev.category, ...CATS];
  return `<details class="panel" style="margin-bottom:18px"><summary style="font-weight:800;font-size:17px;cursor:pointer">Эвентийн мэдээлэл, үнэ засах</summary><form class="form" id="evEdit" style="margin-top:12px">
    <div class="row"><div class="field"><label>Нэр</label><input name="name" class="inp" required maxlength="120" value="${esc(ev.name)}"></div><div class="field"><label>Төрөл</label><select name="category" class="inp">${cats.map((c) => `<option ${c === ev.category ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></div></div>
    <div class="row"><div class="field"><label>Огноо</label><input name="event_date" type="date" class="inp" required value="${esc(ev.event_date)}"></div><div class="field"><label>Газар</label><input name="place" class="inp" maxlength="120" value="${esc(ev.place ?? "")}"></div></div>
    <label class="check"><input type="checkbox" name="has_bibs" ${ev.has_bibs ? "checked" : ""}> Бибийн дугаартай</label>
    <div class="row"><label class="check"><input type="checkbox" name="is_private" ${ev.is_private ? "checked" : ""}> Кодтой эвент</label><div class="field"><label>Нэвтрэх код</label><input name="access_code" class="inp" maxlength="30" value="${esc(ev.access_code ?? "")}"></div></div>
    ${freeBlock(me, ev)}
    <div class="row" data-prices><div class="field"><label>1 зураг ₮</label><input name="price_photo" type="number" min="0" step="100" class="inp num" value="${ev.price_photo}"></div><div class="field"><label>3+ зураг ₮</label><input name="price_photo3" type="number" min="0" step="100" class="inp num" value="${ev.price_photo3}"></div><div class="field"><label>10+ зураг ₮</label><input name="price_photo10" type="number" min="0" step="100" class="inp num" value="${ev.price_photo10}"></div><div class="field"><label>Видео ₮</label><input name="price_video" type="number" min="0" step="100" class="inp num" value="${ev.price_video}"></div><div class="field"><label>А5 угаалгах ₮</label><input name="price_print_a5" type="number" min="0" step="500" class="inp num" value="${ev.price_print_a5 ?? 10000}"></div><div class="field"><label>Нэмэлт хувь ₮</label><input name="price_print_extra" type="number" min="0" step="500" class="inp num" placeholder="А5-тай адил" value="${ev.price_print_extra ?? ""}" title="Нэг зургийг 2 ба түүнээс олон хувь угаалгахад нэмэлт хувь бүрийн үнэ. Хоосон бол А5-ын үнээр."></div></div>
    ${printNoteField(ev)}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri">Хадгалах</button>${me.roles.includes("admin") ? '<button type="button" class="btn out" id="evDel" style="color:var(--danger)">Эвентийг устгах</button>' : ""}</div>
    <p class="meta">Холбоос (${esc(ev.slug)}) хуваалцсан линкүүд эвдрэхгүйн тулд өөрчлөгдөхгүй.</p></form></details>`;
}

function enqueue(files, ev, cfg) {
  files = files.filter((f) => /^(image|video)\//.test(f.type) || /\.(jpe?g|png|webp|mp4|mov|m4v)$/i.test(f.name));
  if (!files.length) return toast("Зураг эсвэл видео сонгоно уу");
  if (!Q || Q.eventId !== ev.id || Q.finished) Q = { eventId: ev.id, ev, cfg, rows: [], running: false, finished: false };
  for (const f of files) Q.rows.push({ f, st: "Хүлээгдэж байна", p: 0, cls: "" });
  renderQueue();
  if (!Q.running) runQueue();
}
function renderQueue() {
  const done = Q.rows.filter((r) => r.cls === "ok" || r.cls === "dup").length, bad = Q.rows.filter((r) => r.cls === "bad").length;
  const s = $("#qsum");
  if (s) { s.hidden = false; s.innerHTML = `${Q.running ? '<span class="spin"></span>' : ""}<span>${done} / ${Q.rows.length} бэлэн${bad ? ` · <span class="err">${bad} алдаа</span>` : ""}</span>`; }
  const l = $("#uplist");
  if (!l) return;
  const rows = Q.rows.slice(-200);
  l.innerHTML = rows.map((r) => `<div class="uprow"><span class="t" aria-hidden="true"></span><div style="min-width:0"><div class="nm">${esc(r.f.name)}</div><div class="bar2"><i style="width:${Math.round(r.p * 100)}%"></i></div></div><span class="st ${r.cls === "ok" || r.cls === "dup" ? "ok" : r.cls === "bad" ? "err" : ""}">${esc(r.st)}</span></div>`).join("");
}
const tick = (() => { let t = 0; return () => { if (!t) t = requestAnimationFrame(() => { t = 0; renderQueue(); }); }; })();

async function runQueue() {
  Q.running = true;
  const guard = (e) => { e.preventDefault(); e.returnValue = ""; };
  addEventListener("beforeunload", guard);
  let lock = null;
  try { lock = await navigator.wakeLock?.request("screen"); } catch { /* optional */ }
  const engine = Q.cfg.face_engine === "browser" ? "browser" : "aws";
  let face = null;
  try { face = await import("./face.js?v=1796644311"); } catch { /* precheck optional */ }
  try {
    while (true) {
      const batch = Q.rows.filter((r) => r.st === "Хүлээгдэж байна").slice(0, 6);
      if (!batch.length) break;
      // 1. prepare (2 at a time to keep memory low)
      for (let i = 0; i < batch.length; i += 2) {
        await Promise.all(batch.slice(i, i + 2).map(async (r) => {
          r.st = "Бэлтгэж байна"; r.p = 0.05; tick();
          try {
            r.prep = await prepare(r.f);
            if (r.prep.workCanvas && face) {
              if (engine === "browser") { r.faces = await face.allFaces(r.prep.workCanvas); r.prep.has_face = r.faces.length > 0; }
              else r.prep.has_face = await face.hasFace(r.prep.workCanvas).catch(() => undefined);
            }
            r.prep.workCanvas = null; r.p = 0.15;
          } catch (e) { r.st = e.message.length < 80 ? e.message : "Уншиж чадсангүй"; r.cls = "bad"; }
          tick();
        }));
      }
      const ok = batch.filter((r) => r.prep && r.cls !== "bad");
      if (!ok.length) continue;
      // 2. presigned URLs
      let urls;
      try {
        urls = await fn("upload-url", { event_id: Q.eventId, items: ok.map((r) => ({ sha256: r.prep.sha256, kind: r.prep.kind, ext: r.prep.ext, bytes: r.prep.bytes, width: r.prep.width, height: r.prep.height, duration_s: r.prep.duration_s, taken_at: r.prep.taken_at, has_face: r.prep.has_face })) });
      } catch (e) { ok.forEach((r) => { r.st = e.message; r.cls = "bad"; }); tick(); if (e.status === 401) break; continue; }
      const bySha = new Map(urls.items.map((u) => [u.sha256, u]));
      // 3. PUT files (3 files in parallel)
      const toProcess = [];
      for (let i = 0; i < ok.length; i += 3) {
        await Promise.all(ok.slice(i, i + 3).map(async (r) => {
          const u = bySha.get(r.prep.sha256);
          if (!u) { r.st = "Алдаа"; r.cls = "bad"; return; }
          r.mediaId = u.media_id;
          if (u.duplicate) { r.st = "Өмнө орсон"; r.cls = "dup"; r.p = 1; r.prep = null; tick(); return; }
          r.st = "Хуулж байна";
          try {
            const total = r.prep.bytes + r.prep.preview.size + r.prep.thumb.size + (r.prep.work?.size ?? 0);
            let sent = 0;
            const prog = (size) => (f) => { r.p = 0.15 + 0.75 * ((sent + f * size) / total); tick(); };
            const jobs = [[u.put.preview, r.prep.preview, "image/jpeg"], [u.put.thumb, r.prep.thumb, "image/jpeg"]];
            if (u.put.work && r.prep.work) jobs.push([u.put.work, r.prep.work, "image/jpeg"]);
            for (const [url, blob, type] of jobs) { await put(url, blob, type, prog(blob.size)); sent += blob.size; }
            await retry(() => put(u.put.original, r.f, r.f.type || "application/octet-stream", prog(r.f.size)), 3);
            r.st = "Индексжүүлж байна"; r.p = 0.92; toProcess.push(r);
          } catch { r.st = "Хуулж чадсангүй"; r.cls = "bad"; }
          r.prep = { faces: r.faces }; tick();
        }));
      }
      // 4. index faces / bibs
      if (toProcess.length) {
        try {
          const faces = engine === "browser" ? Object.fromEntries(toProcess.map((r) => [r.mediaId, r.faces ?? []])) : undefined;
          const res = await fn("process-photo", { media_ids: toProcess.map((r) => r.mediaId), faces });
          const map = new Map(res.results.map((x) => [x.id, x]));
          for (const r of toProcess) {
            const x = map.get(r.mediaId);
            if (x?.ok) { r.st = `Бэлэн${x.faces ? " · " + x.faces + " царай" : ""}${x.bibs?.length ? " · #" + x.bibs.join(",") : ""}`; r.cls = "ok"; r.p = 1; }
            else { r.st = "Индекс алдаа"; r.cls = "bad"; }
          }
        } catch (e) { toProcess.forEach((r) => { r.st = e.message; r.cls = "bad"; }); }
        tick();
      }
    }
  } finally {
    Q.running = false; Q.finished = true;
    removeEventListener("beforeunload", guard);
    lock?.release?.();
    renderQueue();
    const n = Q.rows.filter((r) => r.cls === "ok").length;
    if (n) {
      const live = Q.ev.status === "published";
      toast(live ? `${n} зураг сайт дээр гарлаа` : `${n} файл бэлэн боллоо. Эвент нийтлэгдмэгц сайт дээр гарна.`, 4000);
      if (location.pathname === `/studio/e/${Q.eventId}`) setTimeout(() => go(location.pathname, { replace: true }), 1200);
    }
  }
}
async function retry(f, n) { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i >= n - 1) throw e; await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } } }

/* ───────── report ───────── */
async function vReport(me) {
  const to = new Date(), from = new Date(to.getFullYear(), to.getMonth() - 5, 1);
  const iso = (d) => d.toISOString().slice(0, 10);
  const [bal, sales, { data: pays }] = await Promise.all([
    rpc("photographer_balance", {}),
    rpc("photographer_sales", { p_from: iso(from), p_to: iso(to) }),
    sb.from("payouts").select("*").eq("photographer_id", me.user_id).order("paid_at", { ascending: false }).limit(24),
  ]);
  const b = bal[0] ?? { earned: 0, paid_out: 0, balance: 0, sold_items: 0 };
  const months = [];
  for (let i = 0; i < 6; i++) { const d = new Date(from.getFullYear(), from.getMonth() + i, 1); months.push(iso(d).slice(0, 7)); }
  const byMonth = Object.fromEntries(months.map((m) => [m, { items: 0, cut: 0 }]));
  for (const s of sales) { const k = String(s.month).slice(0, 7); if (byMonth[k]) { byMonth[k].items += s.items; byMonth[k].cut += s.cut; } }
  const max = Math.max(1, ...Object.values(byMonth).map((x) => x.cut));
  const thisMonth = byMonth[months.at(-1)];
  after(() => $("#repXls")?.addEventListener("click", () => downloadCsv(`orlogo-${stamp()}.csv`, ["Сар", "Эвент", "Зарагдсан", "Борлуулалт ₮", "Таны орлого ₮"],
    sales.map((s) => [String(s.month).slice(0, 7), s.event_name, s.items, s.gross, s.cut]))));
  return `<div class="kpis num"><div class="kpi"><b>${num(thisMonth.items)}</b><span>Энэ сард зарагдсан</span></div><div class="kpi"><b>${fmt(thisMonth.cut)}</b><span>Энэ сарын таны орлого</span></div><div class="kpi"><b>${fmt(b.balance)}</b><span>Танд олгох үлдэгдэл</span></div><div class="kpi"><b>${fmt(b.paid_out)}</b><span>Нийт олгосон</span></div></div>
    <div class="two"><div class="panel"><h3 style="font-size:22px">Сүүлийн 6 сар</h3><div class="bars">${months.map((m) => `<div class="b"><span>${m.slice(5)}-р сар</span><i style="width:${(byMonth[m].cut / max) * 100}%;${m === months.at(-1) ? "background:var(--amber)" : ""}"></i><span>${fmt(byMonth[m].cut)}</span></div>`).join("")}</div><p class="meta">Таны хувь: ${me.share_pct}% · нийт ${num(b.sold_items)} файл зарагдсан.</p></div>
    <div class="panel"><h3 style="font-size:22px">Олголтууд</h3>${(pays ?? []).length ? pays.map((p) => `<div class="sum"><span>${dateMn(p.paid_at)}${p.note ? " · " + esc(p.note) : ""}</span><b class="num">${fmt(p.amount)}</b></div>`).join("") : '<p class="meta">Одоогоор олголт хийгдээгүй.</p>'}<p class="note">Данс: ${esc(me.payout_details || "оруулаагүй — «Миний мэдээлэл» хэсэгт нэмнэ үү")}</p></div></div>
    <div class="tbl-wrap" style="margin-top:18px"><table><thead><tr><th>Сар</th><th>Эвент</th><th class="r">Зарагдсан</th><th class="r">Борлуулалт</th><th class="r">Таны орлого <button type="button" class="btn out sm" id="repXls" style="margin-left:6px">Excel</button></th></tr></thead><tbody class="num">${sales.length ? sales.map((s) => `<tr><td>${String(s.month).slice(0, 7)}</td><td><b>${esc(s.event_name)}</b></td><td class="r">${num(s.items)}</td><td class="r">${fmt(s.gross)}</td><td class="r">${fmt(s.cut)}</td></tr>`).join("") : '<tr><td colspan="5" class="meta">Энэ хугацаанд борлуулалт алга.</td></tr>'}</tbody></table></div>`;
}

/* ───────── profile ───────── */
function vProfile(me) {
  after(() => $("#profForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { error } = await sb.from("staff").update({ display_name: e.target.dn.value.trim(), payout_details: e.target.pd.value.trim() || null }).eq("user_id", me.user_id);
    if (error) return toast(error.message);
    await staff(true); toast("Хадгаллаа");
  }));
  return `<form class="panel form" id="profForm" style="max-width:520px"><h3 style="font-size:22px">Миний мэдээлэл</h3><div class="field"><label for="dn">Нэр (эвентийн хуудсанд харагдана)</label><input id="dn" name="dn" class="inp" value="${esc(me.display_name)}" required maxlength="80"></div><div class="field"><label for="pd">Орлого хүлээн авах данс</label><input id="pd" name="pd" class="inp" value="${esc(me.payout_details ?? "")}" placeholder="Хаан банк 5000 1234 56 · Нэр" maxlength="200"></div><p class="meta">Имэйл: ${esc(me.email)} · Хувь: ${me.share_pct}%</p><button class="btn pri">Хадгалах</button></form>`;
}
