// Админ → «Сайтын агуулга»: every image and text a visitor sees (except articles), organised by page.
// Sections on the left, one Save in the top bar, unsaved-changes guard, image picker + library, version history.
import { $, $$, esc, toast, slugify, dateMn, after, overlay, copy } from "./util.js?v=1796542059";
import { fn, media, sb } from "./api.js?v=1796542059";
import { go } from "./main.js?v=1796542059";
import { C, DEFAULT, setContent, applyChrome } from "./content.js?v=1796542059";
import { uploadAsset } from "./admin.js?v=1796542059";

/* ───────── what can be edited ───────── */
const SITE_IMGS = [
  ["/assets/img/home/hero.webp", "Баянхонгор · баннер"], ["/assets/img/home/zurag.webp", "Гүйлтийн эвент"], ["/assets/img/home/video.webp", "Сурвалжлага"],
  ["/assets/img/home/oron-nutag.webp", "Орон нутаг"], ["/assets/img/og-default.jpg", "Хуваалцах зураг"], ["/assets/img/logo-full.webp", "Бүтэн лого"], ["/assets/img/mark.webp", "Лого тэмдэг"],
];
// single image settings: [title, hint, default preview, upload max px, png, may be "none", object-fit contain]
const SLOT = {
  "brand.logo": ["Лого", "Толгой, хөл, самбарт харагдана. Тунгалаг дэвсгэртэй PNG, дөрвөлжин (512×512).", "/assets/img/mark.webp", 512, true, false, true],
  "images.hero": ["Угтах том баннер", "Анхны мэдээ нийтлэгдэх хүртэл нүүр хуудсанд. Хэвтээ зураг, 1600×900 орчим.", DEFAULT.images.hero, 1920, false, true],
  "images.promo1": ["Хонгор Зураг · коллаж 1", "Нүүрний «Хонгор Зураг» хэсэгт эвентийн зураг орох хүртэл харагдана.", DEFAULT.images.promo1, 1200],
  "images.promo2": ["Хонгор Зураг · коллаж 2", "Мөн адил. Босоо эсвэл дөрвөлжин зураг тохиромжтой.", DEFAULT.images.promo2, 1200],
  "images.promo3": ["Хонгор Зураг · коллаж 3", "Мөн адил.", DEFAULT.images.promo3, 1200],
  "images.about": ["«Бидний тухай» зураг", "Редакц, багийн зураг. Сонгоогүй бол лого харагдана.", "/assets/img/logo-full.webp", 1600, false, true],
  "images.fallback": ["Зураггүй мэдээний орлох зураг", "Нүүр зураг оруулаагүй мэдээ, эвентэд энэ зураг харагдана.", DEFAULT.images.fallback, 1600],
};
// repeating lists: path, max rows, add label, optional image field [field, label, max px, round], text fields [field, placeholder, maxlength]
const LISTS = {
  tiles: { p: "home.tiles", max: 6, add: "Карт нэмэх", img: ["image", "Картын зураг", 1200], fields: [["title", "Гарчиг", 60], ["text", "Тайлбар", 120], ["url", "Холбоос: /zurag эсвэл https://…", 300]], keep: (r) => r.title },
  facts: { p: "about.facts", max: 6, add: "Тоо нэмэх", fields: [["value", "31K+", 12], ["label", "Facebook дагагч", 60]], keep: (r) => r.value || r.label },
  team: { p: "about.team", max: 30, add: "Хүн нэмэх", img: ["photo", "Зураг", 600, true], fields: [["name", "Нэр", 80], ["role", "Албан тушаал", 80]], keep: (r) => r.name },
  topics: { p: "topics", max: 20, add: "Ангилал нэмэх", fields: [["key", "latin-key", 40], ["label", "Ангиллын нэр", 40]], keep: (r) => r.key && r.label },
};

const f = (p, label, o = {}) => ({ p, label, ...o });
const row = (...items) => ({ row: items });
const slots = (...ps) => ({ slots: ps });
const list = (key) => ({ list: key });
const note = (html) => ({ note: html });

const SVG = {
  img: '<rect x="3" y="4" width="18" height="16" rx="2.4"/><circle cx="9" cy="9.5" r="1.8"/><path d="M21 16l-5.5-5.5L5 20"/>',
  home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
  menu: '<rect x="3" y="4" width="18" height="16" rx="2.4"/><path d="M3 9h18M7 6.5h.01M10 6.5h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4z"/>',
  camera: '<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20V19H4z"/><circle cx="12" cy="13.5" r="3.4"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  folder: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H10l2 2.5h7.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const ico = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG[k]}</svg>`;

// [id, nav label, icon, title, description, "see on site" link, groups: [title, hint, fields]]
const SECTIONS = [
  ["zurag", "Зургууд", "img", "Сайтын зургууд", "Сайт дээрх бүх зураг нэг дор. Зураг дээр дарж солино, «Анхныхаар» дарвал үндсэн зураг буцаж гарна.", "/", null],
  ["nuur", "Нүүр хуудас", "home", "Нүүр хуудас", "Нүүр хуудасны гарчиг, товч, картууд.", "/", [
    ["Угтах баннер", "Анхны мэдээ нийтлэгдэх хүртэл нүүрний дээд хэсэгт харагдана. Мэдээ орсны дараа онцлох мэдээ энд гарна.", [slots("images.hero"), f("home.empty_eyebrow", "Жижиг шошго"), f("home.empty_title", "Гарчиг"), f("home.empty_text", "Тайлбар", { type: "textarea" }),
      row(f("home.hero_btn", "Шар товчны бичиг"), f("home.hero_btn_url", "Шар товчны холбоос")), row(f("home.hero_btn2", "2-р товчны бичиг"), f("home.hero_btn2_url", "2-р товчны холбоос"))]],
    ["Баннерын доорх картууд", "Зураг, гарчиг, тайлбар, холбоос. Дарааллыг ↑ ↓-ээр сольно. Бүгдийг устгавал хэсэг нуугдана.", [list("tiles")]],
    ["Онцлох мэдээ, сарын арга хэмжээ", "Мэдээ нийтлэгдсэний дараах нүүрний дээд хэсэг. Арга хэмжээг «Сарын арга хэмжээ» цэснээс нэмнэ.", [f("home.featured_label", "Онцлох мэдээний шошго"), row(f("home.local_eyebrow", "Жижиг гарчиг"), f("home.local_link", "Доод холбоосын бичиг")), f("home.local_title", "Гарчиг"), f("home.local_empty", "Арга хэмжээ байхгүй үеийн бичиг")]],
    ["20 сумын хэсэг", "Сумын жагсаалтыг «Ангилал, сум» хэсгээс засна.", [f("home.soum_eyebrow", "Жижиг гарчиг"), f("home.soum_title", "Гарчиг"), f("home.soum_text", "Тайлбар", { type: "textarea" })]],
    ["Хонгор Зураг сурталчилгаа", "Нүүрний шар хэсэг. Эвентийн зураг орох хүртэл доорх 3 зураг харагдана.", [f("home.promo_badge", "Шошго"), f("home.promo_title", "Гарчиг"), f("home.promo_text", "Тайлбар", { type: "textarea" }), row(f("home.promo_btn", "Товч 1"), f("home.promo_btn2", "Товч 2")), slots("images.promo1", "images.promo2", "images.promo3")]],
    ["Бусад гарчиг", "", [row(f("home.video_title", "Видео хэсэг"), f("home.latest_title", "«Сүүлийн мэдээ»"), f("home.popular_title", "«Их уншсан»"))]],
  ]],
  ["tolgoi", "Толгой, цэс", "menu", "Толгой хэсэг ба цэс", "Бүх хуудасны дээд хэсэгт харагдах лого, нэр, цэс.", "/", [
    ["Брэнд", "Нэрийг өөрчилбөл логоны хажуугийн бичиг солигдоно.", [slots("brand.logo"), row(f("brand.name", "Сайтын нэр"), f("brand.tagline", "Уриа (логоны доор)"))]],
    ["Цэс", "Цэсний холбоос өөрчлөгдөхгүй, зөвхөн бичиг нь солигдоно.", [row(f("nav.home", "Цэс 1 · Нүүр"), f("nav.news", "Цэс 2 · Мэдээ")), row(f("nav.video", "Цэс 3 · Видео"), f("nav.photos", "Цэс 4 · Эвент зураг")), row(f("nav.photo_btn", "Шар товч"), f("nav.about_btn", "«Бидний тухай» товч")), f("ticker_label", "Гүйдэг мөрийн шошго")]],
  ]],
  ["bidnii", "Бидний тухай", "info", "Бидний тухай", "«Бидний тухай» хуудасны танилцуулга, тоо, баг.", "/about", [
    ["Танилцуулга", "Мөр бүр тусдаа догол мөр болно.", [slots("images.about"), f("about.eyebrow", "Жижиг гарчиг"), f("about.title", "Гарчиг"), f("about.text", "Танилцуулга", { type: "textarea", rows: 5 })]],
    ["Тоон баримтууд", "Жишээ: 31K+ · Facebook дагагч. Бүгдийг устгавал хэсэг нуугдана.", [list("facts")]],
    ["Манай баг", "Хүн нэмээгүй бол хэсэг харагдахгүй.", [f("about.team_title", "Хэсгийн гарчиг"), list("team")]],
    ["Реклам ба мэдээ ирүүлэх", "", [f("about.ad_title", "Рекламын гарчиг"), f("about.ad_text", "Рекламын тайлбар", { type: "textarea" }), row(f("about.tip_title", "«Мэдээ ирүүлэх» гарчиг"), f("about.tip_label", "Асуулт"))]],
  ]],
  ["holboo", "Холбоо барих, хөл", "phone", "Холбоо барих ба хөл хэсэг", "Хаяг, утас, имэйл, сошиал холбоос, хуудасны доод хэсэг.", "/about", [
    ["Холбоо барих", "«Бидний тухай» хуудас болон угаалгах захиалгад харагдана.", [f("about.address", "Хаяг"), f("about.map_query", "Газрын зураг", { hint: "Google Maps-д хайх нэр эсвэл координат. Жишээ: 46.1946,100.7181" }), row(f("about.phone", "Утас"), f("about.email", "Имэйл"))]],
    ["Сошиал холбоос", "Хоосон үлдээсэн холбоос харагдахгүй.", [row(f("social.facebook", "Facebook"), f("social.youtube", "YouTube")), row(f("social.instagram", "Instagram"), f("social.tiktok", "TikTok"))]],
    ["Хөл хэсэг", "Бүх хуудасны хамгийн доор.", [f("footer.text", "Тайлбар"), f("footer.address", "Хаяг, утас"), f("footer.copyright", "© дараах нэр")]],
  ]],
  ["hongor", "Хонгор Зураг", "camera", "Хонгор Зураг ба угаалга", "Эвентийн зургийн хэсэг болон А5 угаалгах хуудасны бичиг.", "/zurag", [
    ["Эвентийн зураг", "", [f("photos.title", "Жагсаалтын гарчиг"), f("photos.intro", "Тайлбар"), f("photos.consent", "Selfie-ийн зөвшөөрлийн бичиг", { type: "textarea" }), f("photos.checkout_note", "Төлбөрийн доорх бичиг", { type: "textarea" })]],
    ["Зураг угаалгах (очиж авна)", "Үнийг Тохиргоо → Анхдагч үнэ хэсгээс сольно.", [f("print.title", "Хуудасны нэр"), f("print.text", "Тайлбар", { type: "textarea" }), f("print.pickup", "Очиж авах хаяг, цаг"), f("print.pickup_note", "Очиж авах тайлбар", { type: "textarea" }), f("print.ready_days", "Бэлэн болох хугацаа")]],
  ]],
  ["angilal", "Ангилал, сум", "tag", "Мэдээний ангилал ба сумууд", "Цэс, шүүлтүүр, мэдээ бичих хэсэгт гарна.", "/medee", [
    ["Мэдээний ангилал", "Нэрийг нь сольж, шинээр нэмж болно. Устгасан ангиллын хуучин мэдээ «Мэдээ» гэж харагдана.", [list("topics")]],
    ["Сумууд", "Мөр бүрт нэг сум.", [f("soums", "Сумын жагсаалт", { type: "lines" })]],
  ]],
  ["seo", "Google, хэмжилт", "search", "Google ба хэмжилт", "Хайлтын системд харагдах гарчиг, тайлбар, Meta Pixel.", "/", [
    ["Google", "Хөтчийн таб болон Google-ийн хайлтын үр дүнд харагдана.", [f("seo.title", "Гарчиг"), f("seo.description", "Тайлбар (160 тэмдэгт орчим)", { type: "textarea" })]],
    ["Орлох зураг", "", [slots("images.fallback")]],
    ["Meta Pixel", "Facebook-ийн зар ажиллуулах бол Events Manager-ээс Pixel ID-аа оруулна. Хоосон бол ачаалагдахгүй.", [f("tracking.meta_pixel", "Pixel ID (зөвхөн тоо)")]],
  ]],
  ["nuuts", "Нууцлалын бодлого", "lock", "Нууцлалын бодлого", "Хоосон бол сайтын үндсэн текст харагдана.", "/nuuts", [
    ["Текст", "", [f("privacy_html", "Нууцлалын бодлого", { type: "rich" })]],
  ]],
  ["san", "Зургийн сан", "folder", "Зургийн сан", "Админаас оруулсан бүх зураг. Сайтад ашиглагдаж буй зургийг устгахгүй: эхлээд тухайн газраас сольж хадгална.", null, null],
  ["tuuh", "Өмнөх хувилбар", "clock", "Өмнөх хувилбарууд", "Хадгалах бүрт өмнөх хувилбар энд үлдэнэ (сүүлийн 50). Сэргээхэд одоогийн хувилбар мөн энд хадгалагдана.", null, null],
];

/* ───────── state ───────── */
let RAW = {}, LIB = [], HIST = [], dirty = false, savedAt = null;
const getPath = (o, p) => p.split(".").reduce((x, k) => (x == null ? x : x[k]), o);
function setPath(o, p, v) { const ks = p.split("."); let x = o; ks.slice(0, -1).forEach((k) => (x = x[k] ??= {})); x[ks.at(-1)] = v; }
const TABKEY = "bk-ce-tab";
const tabGet = () => { try { return sessionStorage.getItem(TABKEY); } catch { return null; } };
const tabSet = (v) => { try { sessionStorage.setItem(TABKEY, v); } catch { /* ignore */ } };
const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB");

/* ───────── view ───────── */
export async function vContent() {
  const [{ data: row }, { data: hist }, { data: lib }] = await Promise.all([
    sb.from("settings").select("value, updated_at").eq("key", "site").maybeSingle(),
    sb.from("settings_history").select("id, value, changed_at").eq("key", "site").order("changed_at", { ascending: false }).limit(50),
    sb.from("site_assets").select("key, name, bytes, created_at").order("created_at", { ascending: false }).limit(500),
  ]);
  RAW = row?.value ?? {}; HIST = hist ?? []; LIB = lib ?? []; savedAt = row?.updated_at; dirty = false;
  setContent(RAW);
  const cur = SECTIONS.some(([id]) => id === tabGet()) ? tabGet() : "zurag";
  after(tryBind);
  if (!rbound) { rbound = true; document.addEventListener("rendered", tryBind); } // fallback when two renders overlap
  const nav = SECTIONS.map(([id, label, icon], i) => `${i === SECTIONS.length - 2 ? '<span class="ce-sep" aria-hidden="true"></span>' : ""}<button type="button" role="tab" id="t-${id}" aria-controls="s-${id}" aria-selected="${id === cur}" data-tab="${id}">${ico(icon)}<span>${label}</span></button>`).join("");
  const head = (id, title, desc, view, extra = "") => `<header class="ce-hd"><div><h2>${title}</h2><p>${desc}</p></div><div class="ce-hd-a">${extra}${view ? `<a class="btn out sm" href="${view}" target="_blank" rel="noopener">Сайт дээр харах</a>` : ""}</div></header>`;
  const formSecs = SECTIONS.filter(([id]) => id !== "san" && id !== "tuuh").map(([id, , , title, desc, view, groups]) => `<section class="ce-sec" id="s-${id}" role="tabpanel" aria-labelledby="t-${id}" data-sec="${id}"${id === cur ? "" : " hidden"}>${head(id, title, desc, view)}
    ${id === "zurag" ? imagesTab() : groups.map(([gt, gh, fields]) => `<div class="ce-grp"><div class="ce-gh"><h3>${gt}</h3>${gh ? `<p>${gh}</p>` : ""}</div><div class="ce-gb">${fields.map(fieldHtml).join("")}</div></div>`).join("")}</section>`).join("");
  const [, , , sanT, sanD] = SECTIONS.find(([id]) => id === "san"), [, , , hT, hD] = SECTIONS.find(([id]) => id === "tuuh");
  return `<div class="ce">
    <nav class="ce-nav" role="tablist" aria-label="Агуулгын хэсгүүд">${nav}</nav>
    <div class="ce-main">
      <form id="contentForm" novalidate>${Object.keys(SLOT).map((p) => `<input type="hidden" data-path="${p}" value="${esc(getPath(RAW, p) ?? "")}">`).join("")}${formSecs}</form>
      <section class="ce-sec" id="s-san" role="tabpanel" aria-labelledby="t-san" data-sec="san"${cur === "san" ? "" : " hidden"}>${head("san", sanT, sanD, null, `<label class="btn teal sm" style="cursor:pointer">Зураг оруулах<input type="file" id="libUp" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden></label>`)}<div class="lib" id="libGrid"></div></section>
      <section class="ce-sec" id="s-tuuh" role="tabpanel" aria-labelledby="t-tuuh" data-sec="tuuh"${cur === "tuuh" ? "" : " hidden"}>${head("tuuh", hT, hD, null)}
        <div class="ce-grp one"><div class="hist">${HIST.length ? HIST.map((h, i) => `<div class="hist-r"><span class="num"><b>${dateMn(h.changed_at, true)}</b></span><span class="meta">${i === 0 ? "Хамгийн сүүлийн өмнөх хувилбар" : `${i + 1}-р хувилбар`}</span><button type="button" class="btn out sm" data-restore="${h.id}">Сэргээх</button></div>`).join("") : '<p class="meta">Одоогоор хадгалсан хувилбар алга. Анх «Хадгалах» дарсны дараа энд гарна.</p>'}</div></div>
        <div class="ce-grp one ce-danger"><div><h3>Бүгдийг анхны байдалд оруулах</h3><p class="meta">Бүх бичиг, зураг сайтын үндсэн хувилбар руу буцна. Одоогийн хувилбар дээрх жагсаалтад хадгалагдана.</p></div><button type="button" class="btn out sm" id="cReset">Анхны байдалд оруулах</button></div>
      </section>
    </div></div>`;
}

/** The top bar of the admin shell shows these while this page is open. */
const statusText = () => dirty ? "Хадгалаагүй өөрчлөлттэй" : savedAt && Object.keys(RAW).length ? `Хадгалсан · ${dateMn(savedAt, true)}` : "Анхны бичиг, зургууд харагдаж байна";
export const topActions = () => `<span class="ce-st" id="ceSt" role="status"><i></i><span>${statusText()}</span></span><button type="button" class="btn out sm" id="ceUndo" disabled>Болих</button><button type="submit" form="contentForm" class="btn pri sm" id="ceSave" disabled>Хадгалах</button>`;

/* ───────── field html ───────── */
function fieldHtml(x) {
  if (x.row) return `<div class="ce-row">${x.row.map(fieldHtml).join("")}</div>`;
  if (x.slots) return `<div class="slots">${x.slots.map(slotHtml).join("")}</div>`;
  if (x.list) return listHtml(x.list);
  if (x.note) return `<p class="note">${x.note}</p>`;
  const id = "c-" + x.p.replace(/\W/g, "-"), v = getPath(C, x.p), def = getPath(DEFAULT, x.p);
  const ph = typeof def === "string" && def ? ` placeholder="${esc(def)}"` : "";
  const hint = x.hint ? `<small class="ce-hint">${esc(x.hint)}</small>` : "";
  if (x.type === "lines") return `<div class="field"><label for="${id}">${esc(x.label)}</label><textarea id="${id}" class="inp" rows="10" data-path="${x.p}" data-type="lines">${esc((v ?? []).join("\n"))}</textarea>${hint}</div>`;
  if (x.type === "rich") return `<div class="field"><div class="ed-tools">${[["bold", "B"], ["h2", "H2"], ["insertUnorderedList", "• Жагсаалт"]].map(([c, t]) => `<button type="button" data-rcmd="${c}">${t}</button>`).join("")}</div><div class="editor" contenteditable="true" aria-label="${esc(x.label)}" data-path="${x.p}" data-type="rich" style="min-height:240px">${window.DOMPurify.sanitize(v || "")}</div></div>`;
  if (x.type === "textarea") return `<div class="field"><label for="${id}">${esc(x.label)}</label><textarea id="${id}" class="inp" rows="${x.rows ?? 3}" data-path="${x.p}"${ph}>${esc(v ?? "")}</textarea>${hint}</div>`;
  return `<div class="field"><label for="${id}">${esc(x.label)}</label><input id="${id}" class="inp" data-path="${x.p}" value="${esc(v ?? "")}"${ph}>${hint}</div>`;
}

function slotHtml(p) {
  const [t, d, def, , , none, contain] = SLOT[p], v = getPath(RAW, p) ?? "";
  const src = v === "none" ? "" : v ? media(v) : def;
  return `<div class="slot" data-slot="${p}"><button type="button" class="slot-img${contain ? " contain" : ""}" data-pick="${p}" aria-label="${esc(t)} солих"><img alt=""${src ? ` src="${esc(src)}"` : " hidden"}><span class="slot-badge${v && v !== "none" ? " on" : ""}">${v === "none" ? "Зураггүй" : v ? "Солисон" : "Анхны зураг"}</span><span class="slot-ov">Солих</span></button>
    <div class="slot-tx"><b>${esc(t)}</b><small>${esc(d)}</small><div class="slot-acts"><button type="button" class="btn out sm" data-pick="${p}">Солих</button><button type="button" class="linkbtn" data-reset="${p}"${v ? "" : " hidden"}>Анхныхаар</button>${none ? `<button type="button" class="linkbtn" data-none="${p}"${v === "none" ? " hidden" : ""}>Зураггүй</button>` : ""}</div></div></div>`;
}
const slotInput = (p) => $(`#contentForm input[type=hidden][data-path="${p}"]`);
function refreshSlot(p) {
  const v = slotInput(p).value, def = SLOT[p][2];
  const src = v === "none" ? "" : v ? media(v) : def;
  $$(`[data-slot="${p}"]`).forEach((el) => {
    const im = el.querySelector("img");
    if (src) { im.src = src; im.hidden = false; } else { im.removeAttribute("src"); im.hidden = true; }
    el.querySelector(".slot-badge").textContent = v === "none" ? "Зураггүй" : v ? "Солисон" : "Анхны зураг";
    el.querySelector(".slot-badge").className = "slot-badge" + (v && v !== "none" ? " on" : "");
    el.querySelector("[data-reset]").hidden = !v;
    const n = el.querySelector("[data-none]"); if (n) n.hidden = v === "none";
  });
}

function listHtml(key) {
  const L = LISTS[key];
  let items = getPath(C, L.p) ?? [];
  if (key === "topics") items = items.map(([k, n]) => ({ key: k, label: n, _old: 1 }));
  return `<div class="le" data-le="${key}"><div class="le-rows">${items.map((it) => rowHtml(key, it)).join("")}</div><div class="le-foot"><button type="button" class="btn out sm" data-add="${key}">+ ${L.add}</button><span class="meta" data-count></span></div></div>`;
}
function rowHtml(key, it = {}) {
  const L = LISTS[key], [imf, iml, , round] = L.img ?? [];
  const src = imf && it[imf] && it[imf] !== "none" ? media(it[imf]) : "";
  const im = L.img ? `<button type="button" class="le-img${round ? " round" : ""}" data-rowpick aria-label="${iml} солих"><img alt=""${src ? ` src="${esc(src)}"` : " hidden"}><span>${round ? "Зураг" : "+ Зураг"}</span></button><input type="hidden" data-f="${imf}" value="${esc(it[imf] ?? "")}">` : "";
  const fs = L.fields.map(([fk, ph, max]) => `<input class="inp" data-f="${fk}" value="${esc(it[fk] ?? "")}" placeholder="${esc(ph)}" aria-label="${esc(ph)}" maxlength="${max}"${key === "topics" && fk === "key" ? (it._old ? " readonly title=\"Хуучин ангиллын түлхүүр солигдохгүй\"" : ' pattern="[a-z0-9-]{2,40}" title="Латин жижиг үсэг, тоо, зураас. Хоосон бол нэрээс автоматаар"') : ""}>`).join("");
  return `<div class="le-row${L.img ? "" : " noimg"}">${im}<div class="le-f le-${key}">${fs}</div><div class="le-acts"><button type="button" class="ic" data-mv="-1" aria-label="Дээш">↑</button><button type="button" class="ic" data-mv="1" aria-label="Доош">↓</button><button type="button" class="ic del" data-rm aria-label="Устгах">✕</button></div></div>`;
}
function refreshCounts() {
  $$("[data-le]").forEach((le) => {
    const L = LISTS[le.dataset.le], n = le.querySelectorAll(".le-row").length;
    le.querySelector("[data-count]").textContent = `${n} / ${L.max}`;
    le.querySelector("[data-add]").disabled = n >= L.max;
    if (!n) le.querySelector(".le-rows").innerHTML = "";
  });
}

/* «Зургууд» tab: fixed slots plus live thumbnails of list images (cards, team) that open the same picker */
function imagesTab() {
  const g = (t, h, body) => `<div class="ce-grp"><div class="ce-gh"><h3>${t}</h3>${h ? `<p>${h}</p>` : ""}</div><div class="ce-gb">${body}</div></div>`;
  return g("Брэнд", "", fieldHtml(slots("brand.logo")))
    + g("Нүүр хуудас", "Угтах баннер, коллаж болон баннерын доорх картууд.", fieldHtml(slots("images.hero", "images.promo1", "images.promo2", "images.promo3")) + `<div class="ov-h"><b>Баннерын доорх картууд</b><button type="button" class="linkbtn" data-goto="nuur">Гарчиг, холбоосыг засах →</button></div><div class="ovw" id="ovTiles"></div>`)
    + g("Бидний тухай", "", fieldHtml(slots("images.about")) + `<div class="ov-h"><b>Багийн гишүүд</b><button type="button" class="linkbtn" data-goto="bidnii">Хүн нэмэх, засах →</button></div><div class="ovw" id="ovTeam"></div>`)
    + g("Бусад", "", fieldHtml(slots("images.fallback")) + `<p class="note">Мэдээний зургийг мэдээ бүрийн дотроос, рекламын баннерыг <a href="/admin/tohirgoo" style="text-decoration:underline">Тохиргоо → Реклам байршил</a>-аас солино.</p>`);
}
function renderOverview() {
  const box = (key, id, label) => {
    const el = $(id); if (!el) return;
    const rows = $$(`[data-le="${key}"] .le-row`);
    el.innerHTML = rows.length ? rows.map((r, i) => {
      const v = r.querySelector(`[data-f="${LISTS[key].img[0]}"]`).value, src = v && v !== "none" ? media(v) : "";
      const name = r.querySelector(`[data-f="${LISTS[key].fields[0][0]}"]`).value || `${i + 1}`;
      return `<button type="button" class="ov-th${key === "team" ? " round" : ""}" data-proxy="${key}" data-i="${i}" aria-label="${esc(name)}: зураг солих">${src ? `<img src="${esc(src)}" alt="">` : "<i>Зураггүй</i>"}<span>${esc(name)}</span></button>`;
    }).join("") : `<p class="meta">${label}</p>`;
  };
  box("tiles", "#ovTiles", "Карт алга.");
  box("team", "#ovTeam", "Багийн гишүүн нэмээгүй байна.");
}

/* ───────── image picker ───────── */
function picker({ cur = "", title = "Зураг сонгох", max = 1600, png = false, none = false, reset = false }) {
  return new Promise((resolve) => {
    let done = false;
    const grid = () => LIB.length ? `<div class="pk-grid">${LIB.map((i) => `<button type="button" data-v="${esc(i.key)}" class="${i.key === cur ? "on" : ""}" title="${esc(i.name ?? "")}"><img src="${esc(media(i.key))}" alt="${esc(i.name ?? "")}" loading="lazy"></button>`).join("")}</div>` : '<p class="meta">Одоогоор зураг оруулаагүй байна. Дээрх товчоор компьютер, утаснаасаа оруулна уу.</p>';
    const o = overlay(`<div class="modal pk" role="document"><div class="pk-hd"><h2>${esc(title)}</h2><button type="button" class="x" data-close aria-label="Хаах">×</button></div>
      <div class="pk-body"><div class="pk-up"><label class="btn teal sm" style="cursor:pointer">Шинэ зураг оруулах<input type="file" id="pkFile" accept="image/jpeg,image/png,image/webp,image/gif" hidden></label><span class="meta">JPG, PNG, WebP · 15MB хүртэл. Оруулсан зураг «Зургийн сан»-д хадгалагдана.</span></div>
        <h3>Таны оруулсан зураг</h3><div id="pkMine">${grid()}</div>
        <h3>Сайтын үндсэн зураг</h3><div class="pk-grid">${SITE_IMGS.map(([u, n]) => `<button type="button" data-v="${u}" class="${u === cur ? "on" : ""}" title="${esc(n)}"><img src="${u}" alt="${esc(n)}" loading="lazy"></button>`).join("")}</div></div>
      <div class="pk-ft">${reset ? '<button type="button" class="btn out sm" data-v="">Анхны зураг</button>' : ""}${none ? '<button type="button" class="btn out sm" data-v="none">Зураггүй</button>' : ""}<button type="button" class="btn out sm" data-close>Болих</button></div></div>`,
    { onClose: () => { if (!done) { done = true; resolve(null); } } });
    const pickV = (v) => { done = true; resolve(v); o.close(); };
    o.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (b) pickV(b.dataset.v); });
    o.querySelectorAll("img").forEach((im) => im.addEventListener("error", () => { im.closest("button").hidden = true; }));
    o.querySelector("#pkFile").addEventListener("change", async (e) => {
      const file = e.target.files[0]; e.target.value = ""; if (!file) return;
      const lab = e.target.closest("label"); lab.classList.add("busy"); lab.firstChild.textContent = "Хуулж байна…";
      try { const key = await upload(file, max, png); pickV(key); }
      catch (err) { toast(err.message, 4000); lab.classList.remove("busy"); lab.firstChild.textContent = "Шинэ зураг оруулах"; }
    });
  });
}
async function upload(file, max = 1600, png = false) {
  if (!/^image\//.test(file.type)) throw new Error("Зөвхөн зураг оруулна.");
  const key = await uploadAsset(file, max, png);
  LIB.unshift({ key, name: file.name, bytes: file.size, created_at: new Date().toISOString() });
  renderLib();
  return key;
}

/* ───────── library & history ───────── */
function usedKeys() { return JSON.stringify(RAW) + JSON.stringify(collect()); }
function renderLib() {
  const el = $("#libGrid"); if (!el) return;
  const used = usedKeys();
  el.innerHTML = LIB.length ? LIB.map((i) => `<figure class="lib-c" data-key="${esc(i.key)}"><div class="lib-im"><img src="${esc(media(i.key))}" alt="" loading="lazy">${used.includes(i.key) ? '<span class="lib-use">Сайтад ашиглагдаж байна</span>' : ""}</div>
    <figcaption><b title="${esc(i.name ?? "")}">${esc(i.name || "Зураг")}</b><small class="num">${dateMn(i.created_at)}${i.bytes ? " · " + kb(i.bytes) : ""}</small><div class="lib-a"><button type="button" class="linkbtn" data-copyurl="${esc(media(i.key))}">Холбоос хуулах</button><button type="button" class="linkbtn danger" data-del="${esc(i.key)}">Устгах</button></div></figcaption></figure>`).join("")
    : '<div class="ce-grp one"><p class="meta">Одоогоор оруулсан зураг алга. «Зураг оруулах» товчоор эсвэл аль нэг зургийг «Солих» үед оруулсан зураг энд хадгалагдана.</p></div>';
}

/* ───────── collect / save ───────── */
function collect() {
  const out = {};
  $$("#contentForm [data-path]").forEach((el) => {
    const p = el.dataset.path;
    if (el.dataset.type === "lines") setPath(out, p, el.value.split("\n").map((x) => x.trim()).filter(Boolean));
    else if (el.dataset.type === "rich") { const h = window.DOMPurify.sanitize(el.innerHTML).trim(); setPath(out, p, h === "<br>" ? "" : h); }
    else setPath(out, p, el.value.trim());
  });
  for (const [key, L] of Object.entries(LISTS)) {
    const rows = $$(`[data-le="${key}"] .le-row`).map((r) => Object.fromEntries($$("[data-f]", r).map((i) => [i.dataset.f, i.value.trim()])));
    setPath(out, L.p, key === "topics" ? rows.map((r) => [r.key || slugify(r.label), r.label]).filter(([k, n]) => k && n) : rows.filter(L.keep));
  }
  return out;
}
function validate(v) {
  const bad = (v.topics ?? []).find(([k]) => !/^[a-z0-9-]{2,40}$/.test(k));
  if (bad) return ["angilal", `Ангиллын түлхүүр «${bad[0]}» буруу: латин жижиг үсэг, тоо, зураас.`];
  if (new Set((v.topics ?? []).map(([k]) => k)).size !== (v.topics ?? []).length) return ["angilal", "Ижил түлхүүртэй хоёр ангилал байна."];
  const link = (u) => !u || /^(\/|https?:\/\/)/.test(u);
  const badT = (v.home?.tiles ?? []).find((t) => !link(t.url));
  if (badT || !link(v.home?.hero_btn_url) || !link(v.home?.hero_btn2_url)) return ["nuur", "Холбоос «/» эсвэл «https://»-ээр эхэлнэ."];
  if (v.tracking?.meta_pixel && !/^\d{8,20}$/.test(v.tracking.meta_pixel)) return ["seo", "Meta Pixel ID зөвхөн тоо байна."];
  return null;
}
async function save(value, msg = "Хадгаллаа. Сайт дээр шууд харагдана.") {
  const err = validate(value);
  if (err) { showTab(err[0]); toast(err[1], 4500); return false; }
  const btn = $("#ceSave"); if (btn) { btn.disabled = true; btn.textContent = "Хадгалж байна…"; }
  const { error } = await sb.from("settings").upsert({ key: "site", value, is_public: true });
  if (btn) btn.textContent = "Хадгалах";
  if (error) { toast(error.message, 5000); if (btn) btn.disabled = false; return false; }
  setDirty(false); setContent(value); applyChrome(); toast(msg);
  go(location.pathname, { replace: true });
  return true;
}

function setDirty(v, tries = 0) {
  dirty = v;
  const st = $("#ceSt");
  // the admin shell may insert the top bar just after this view binds
  if (!st) { if (tries < 40 && $("#contentForm")) setTimeout(() => setDirty(dirty, tries + 1), 50); return; }
  st.classList.toggle("dirty", v);
  st.querySelector("span").textContent = statusText();
  $("#ceSave").disabled = !v; $("#ceUndo").disabled = !v;
  $("#ceSave").classList.toggle("pulse", v);
}

function showTab(id) {
  $$(".ce-nav [data-tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === id)));
  $$(".ce-sec").forEach((s) => (s.hidden = s.dataset.sec !== id));
  tabSet(id);
  if (id === "zurag") renderOverview();
  if (id === "san") renderLib();
}

/* ───────── leaving with unsaved changes ───────── */
let guarded = false;
function guard() {
  if (guarded) return; guarded = true;
  const active = () => dirty && document.getElementById("contentForm");
  window.addEventListener("beforeunload", (e) => { if (active()) { e.preventDefault(); e.returnValue = ""; } });
  document.addEventListener("click", (e) => {
    if (!active()) return;
    const a = e.target.closest("a[href]"); if (!a || a.target === "_blank") return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname === location.pathname) return;
    if (window.confirm("Хадгалаагүй өөрчлөлт байна. Хадгалахгүйгээр гарах уу?")) dirty = false;
    else { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s" && document.getElementById("contentForm")) { e.preventDefault(); if (dirty) $("#contentForm").requestSubmit(); }
  });
}

/* ───────── bindings ───────── */
let rbound = false;
function tryBind() { const f = document.getElementById("contentForm"); if (f && !f.dataset.bound) { f.dataset.bound = "1"; bind(); } }
function bind() {
  guard();
  const form = $("#contentForm"), root = $(".ce");
  Object.keys(SLOT).forEach(refreshSlot);
  refreshCounts(); renderOverview(); renderLib(); setDirty(false);
  const changed = () => setDirty(true);
  form.addEventListener("input", changed);
  form.addEventListener("change", changed);
  form.addEventListener("submit", (e) => { e.preventDefault(); if (dirty) save(collect()); });

  $("#ceUndo").addEventListener("click", (e) => {
    const b = e.currentTarget;
    if (b.dataset.confirm !== "1") { b.dataset.confirm = "1"; b.textContent = "Өөрчлөлтийг болих уу?"; setTimeout(() => { b.dataset.confirm = ""; b.textContent = "Болих"; }, 4000); return; }
    setDirty(false); go(location.pathname, { replace: true });
  });

  root.addEventListener("click", async (e) => {
    const t = e.target;
    const tab = t.closest("[data-tab]"); if (tab) return showTab(tab.dataset.tab);
    const gt = t.closest("[data-goto]"); if (gt) { showTab(gt.dataset.goto); return window.scrollTo({ top: 0 }); }

    // single image settings
    const pk = t.closest("[data-pick]");
    if (pk) {
      const p = pk.dataset.pick, [title, , , max, png, none] = SLOT[p];
      const v = await picker({ cur: slotInput(p).value, title, max, png, none, reset: true });
      if (v === null) return;
      slotInput(p).value = v; refreshSlot(p); changed(); return;
    }
    const rs = t.closest("[data-reset]"); if (rs) { slotInput(rs.dataset.reset).value = ""; refreshSlot(rs.dataset.reset); changed(); return; }
    const nn = t.closest("[data-none]"); if (nn) { slotInput(nn.dataset.none).value = "none"; refreshSlot(nn.dataset.none); changed(); return; }

    // list rows
    const rp = t.closest("[data-rowpick]") || (t.closest("[data-proxy]") && $$(`[data-le="${t.closest("[data-proxy]").dataset.proxy}"] .le-row`)[+t.closest("[data-proxy]").dataset.i]?.querySelector("[data-rowpick]"));
    if (rp) {
      const r = rp.closest(".le-row"), key = r.closest("[data-le]").dataset.le, [imf, iml, max] = LISTS[key].img;
      const inp = r.querySelector(`[data-f="${imf}"]`);
      const v = await picker({ cur: inp.value, title: iml, max, none: true });
      if (v === null) return;
      inp.value = v === "none" ? "" : v;
      const im = rp.querySelector("img");
      if (inp.value) { im.src = media(inp.value); im.hidden = false; } else { im.removeAttribute("src"); im.hidden = true; }
      changed(); renderOverview(); return;
    }
    const add = t.closest("[data-add]");
    if (add) {
      const le = add.closest("[data-le]"); le.querySelector(".le-rows").insertAdjacentHTML("beforeend", rowHtml(le.dataset.le));
      le.querySelector(".le-row:last-child input.inp")?.focus(); refreshCounts(); changed(); return;
    }
    const mv = t.closest("[data-mv]");
    if (mv) { const r = mv.closest(".le-row"); +mv.dataset.mv < 0 ? r.previousElementSibling?.before(r) : r.nextElementSibling?.after(r); changed(); renderOverview(); return; }
    const rm = t.closest("[data-rm]");
    if (rm) {
      if (rm.dataset.confirm !== "1") { rm.dataset.confirm = "1"; rm.classList.add("armed"); rm.setAttribute("aria-label", "Дахин дарж устгана"); setTimeout(() => { rm.dataset.confirm = ""; rm.classList.remove("armed"); }, 3000); return; }
      rm.closest(".le-row").remove(); refreshCounts(); changed(); renderOverview(); return;
    }
    const rc = t.closest("[data-rcmd]");
    if (rc) { const ed = rc.parentElement.nextElementSibling; ed.focus(); rc.dataset.rcmd === "h2" ? document.execCommand("formatBlock", false, "h2") : document.execCommand(rc.dataset.rcmd); changed(); return; }

    // library
    const cu = t.closest("[data-copyurl]"); if (cu) return copy(cu.dataset.copyurl);
    const del = t.closest("[data-del]");
    if (del) {
      if (del.dataset.confirm !== "1") { del.dataset.confirm = "1"; del.textContent = "Бүр мөсөн устгах уу?"; setTimeout(() => { del.dataset.confirm = ""; del.textContent = "Устгах"; }, 4000); return; }
      if (usedKeys().includes(del.dataset.del)) return toast("Энэ зураг сайтад ашиглагдаж байна. Эхлээд тухайн газраас сольж хадгална уу.", 4500);
      del.disabled = true;
      try { await fn("upload-url", { delete_asset: del.dataset.del }); LIB = LIB.filter((i) => i.key !== del.dataset.del); renderLib(); toast("Зураг устлаа"); }
      catch (err) { toast(err.message, 5000); del.disabled = false; }
      return;
    }

    // history
    const rst = t.closest("[data-restore]");
    if (rst) {
      if (rst.dataset.confirm !== "1") { rst.dataset.confirm = "1"; rst.textContent = "Итгэлтэй юу? Дахин дар"; return; }
      const h = HIST.find((x) => x.id === +rst.dataset.restore);
      setDirty(false); save(h.value, "Хувилбар сэргээгдлээ"); return;
    }
    if (t.id === "cReset") {
      if (t.dataset.confirm !== "1") { t.dataset.confirm = "1"; t.textContent = "Бүх өөрчлөлт арилна. Дахин дарж баталгаажуул"; return; }
      setDirty(false); save({}, "Анхны байдалд орлоо");
    }
  });

  // live overview while typing card / member names
  form.addEventListener("input", (e) => { if (e.target.closest('[data-le="tiles"], [data-le="team"]')) renderOverview(); });

  $("#libUp").addEventListener("change", async (e) => {
    const files = [...e.target.files]; e.target.value = ""; if (!files.length) return;
    const lab = e.target.closest("label"); lab.firstChild.textContent = `Хуулж байна… (0/${files.length})`;
    let ok = 0;
    for (const file of files) {
      try { await upload(file, 1920); ok++; } catch (err) { toast(`${file.name}: ${err.message}`, 4000); }
      lab.firstChild.textContent = `Хуулж байна… (${ok}/${files.length})`;
    }
    lab.firstChild.textContent = "Зураг оруулах";
    if (ok) toast(`${ok} зураг нэмэгдлээ`);
  });
}
