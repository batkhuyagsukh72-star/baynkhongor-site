// Site content edited from Админ → «Сайтын агуулга». Defaults below are used until the admin saves,
// and for any field left empty, so the site never shows blanks.
import { sb, media } from "./api.js?v=1796542059";
import { $, esc, TOPICS, SOUMS } from "./util.js?v=1796542059";

export const DEFAULT = {
  brand: { name: "Baynkhongor.mn", tagline: "Баянхонгорын мэдээ, мэдээлэл", logo: "" },
  seo: {
    title: "Baynkhongor.mn · Баянхонгорын мэдээ, мэдээлэл",
    description: "Баянхонгор аймгийн 20 сумын мэдээ, сурвалжлага, видео. Хонгор Зураг: эвентэд авхуулсан зургаа selfie-гээрээ олоорой.",
  },
  nav: { home: "Нүүр", news: "Мэдээ", video: "Видео", photos: "Эвент зураг", about_btn: "Бидний тухай", photo_btn: "Хонгор Зураг" },
  ticker_label: "ШУУРХАЙ",
  home: {
    featured_label: "Онцлох",
    local_eyebrow: "Орон нутаг",
    local_title: "Баянхонгор аймгийн энэ сарын онцлох ажил, арга хэмжээ",
    local_empty: "Энэ сарын арга хэмжээний хуваарь удахгүй нэмэгдэнэ.",
    local_link: "Орон нутгийн бүх мэдээ →",
    soum_eyebrow: "Орон нутаг",
    soum_title: "20 сумын мэдээ нэг дор",
    soum_text: "Сумаа сонгоод тухайн нутгийн мэдээ, сурвалжлагыг уншаарай.",
    video_title: "Видео сурвалжлага",
    promo_badge: "Хонгор Зураг",
    promo_title: "Эвентэд авхуулсан зургаа selfie-гээрээ ол",
    promo_text: "Марафон, наадам, төгсөлт, тоглолтын мянга мянган зургаас таны царайтай зургийг AI ялгаж өгнө. Усан тэмдэгтэй хувилбарыг үнэгүй үзээд, бүрэн чанартайг нь QPay-ээр худалдаж аваарай.",
    promo_btn: "Selfie-гээр хайж үзэх",
    promo_btn2: "Бүх эвент",
    latest_title: "Сүүлийн мэдээ",
    popular_title: "Их уншсан",
    empty_eyebrow: "Баянхонгор аймгийн мэдээ, мэдээлэл",
    empty_title: "Аймгийнхаа мэдээг нэг дороос",
    empty_text: "Мэдээ, сурвалжлага, видео болон эвентийн зургууд удахгүй энд гарна. Хонгор Зураг-аас эвентийн зургаа одоо ч хайж болно.",
    hero_btn: "Хонгор Зураг үзэх",
    hero_btn_url: "/zurag",
    hero_btn2: "Мэдээ илгээх",
    hero_btn2_url: "/about#tipForm",
    tiles: [
      { image: "/assets/img/home/zurag.webp", title: "Хонгор Зураг", text: "Эвентийн зургаа selfie-гээр олоорой", url: "/zurag" },
      { image: "/assets/img/home/video.webp", title: "Видео", text: "Сурвалжлага, ярилцлага, шууд дамжуулалт", url: "/video" },
      { image: "/assets/img/home/oron-nutag.webp", title: "Орон нутаг", text: "Сум, багийн мэдээ, арга хэмжээ", url: "/medee?t=oron-nutag" },
    ],
  },
  // Site images. "" = the default below, "none" = no image, otherwise an uploaded key or a /assets/ path.
  images: {
    hero: "/assets/img/home/hero.webp",
    promo1: "/assets/img/home/zurag.webp",
    promo2: "/assets/img/home/oron-nutag.webp",
    promo3: "/assets/img/home/hero.webp",
    about: "",
    fallback: "/assets/img/og-default.jpg",
  },
  about: {
    eyebrow: "Бидний тухай",
    title: "Баянхонгорын мэдээ, мэдээллийг шуурхай, үнэн зөв хүргэнэ",
    text: "Baynkhongor.mn нь аймгийн 20 сумын мэдээ, сурвалжлага, ярилцлага, видеог нэг дор хүргэдэг орон нутгийн цахим мэдээллийн хэрэгсэл юм. Бид Facebook дээр 31 мянга гаруй дагагчтай.",
    facts: [{ value: "31K+", label: "Facebook дагагч" }, { value: "20", label: "сумын мэдээ" }, { value: "24/7", label: "шуурхай мэдээ" }],
    address: "Баянхонгор аймаг, Номгон 1-р баг, Голомт банктай ногоон байр, 6 давхар, 607 тоот",
    phone: "9924 3404",
    email: "Baynkhongor.mn@gmail.com",
    ad_title: "Реклам байршуулах",
    ad_text: "Нүүр хуудасны баннер, нийтлэл доторх баннер, ивээн тэтгэсэн нийтлэл, видео сурвалжлагын ивээн тэтгэлэг. Үнэ, байршлын талаар 9924 3404 дугаараар холбогдоорой.",
    tip_title: "Мэдээ ирүүлэх",
    tip_label: "Танд мэдэх зүйл байна уу?",
    map_query: "Голомт банк, Баянхонгор",
    team_title: "Манай баг",
    team: [],
  },
  social: { facebook: "https://www.facebook.com/ManaiBayankhongor", youtube: "", instagram: "", tiktok: "" },
  footer: {
    text: "Баянхонгор аймгийн мэдээ, сурвалжлага, ярилцлага, видео.",
    address: "Номгон 1-р баг, Голомт банктай ногоон байр, 6 давхар, 607 тоот · 9924 3404",
    copyright: "Baynkhongor.mn",
  },
  photos: {
    title: "Эвентийн зургууд",
    intro: "Зургаа selfie эсвэл бибийн дугаараар олоод, бүрэн чанараар нь аваарай.",
    consent: "Миний зургийг зөвхөн энэ хайлтад ашиглаад хадгалахгүй гэдгийг ойлгосон.",
    checkout_note: "Бүртгэл шаардахгүй. Төлбөр баталгаажмагц «Миний зургууд» хэсгээс бүрэн чанараар нь татна.",
  },
  print: {
    title: "Зураг угаалгах",
    text: "Эвентийн зургаа А5 (15×21 см) хэмжээгээр чанартай цаасан дээр угаалгаж аваарай. Угаалгасан зураг бүрийн бүрэн чанартай файлыг төлбөр төлөгдмөгц шууд татаж авна.",
    pickup: "Номгон 1-р баг, Голомт банктай ногоон байр, 6 давхар, 607 тоот · Даваа–Баасан 10:00–18:00",
    pickup_note: "Хүргэлт байхгүй. Зураг бэлэн болмогц «Миний зургууд» хэсэгт «Бэлэн» гэж гарч, бид утсаар мэдэгдэнэ. Захиалгын кодоо хэлээд ирж аваарай.",
    ready_days: "1–2 ажлын өдөрт бэлэн болно.",
  },
  tracking: { meta_pixel: "" },
  privacy_html: "",
  topics: [["medee", "Мэдээ"], ["survaljlaga", "Сурвалжлага"], ["yariltslaga", "Ярилцлага"], ["sport", "Спорт"], ["niigem", "Нийгэм"], ["oron-nutag", "Орон нутаг"]],
  soums: SOUMS.slice(),
};

/** Live content: defaults deep-merged with what the admin saved. */
export const C = structuredClone(DEFAULT);

// lists the admin may empty on purpose; other lists (topics, soums) fall back to the defaults when empty
const EMPTY_OK = new Set(["home.tiles", "about.facts", "about.team"]);
function merge(base, over, path = "") {
  if (Array.isArray(base)) return Array.isArray(over) && (over.length || EMPTY_OK.has(path)) ? over : base;
  if (base && typeof base === "object") {
    const out = { ...base };
    for (const k of Object.keys(over || {})) {
      const v = over[k];
      if (v === "" || v == null) continue;
      out[k] = k in base ? merge(base[k], v, path ? `${path}.${k}` : k) : v;
    }
    return out;
  }
  return over === "" || over == null ? base : over;
}

export function setContent(saved) {
  const m = merge(DEFAULT, saved || {});
  for (const k of Object.keys(C)) delete C[k];
  Object.assign(C, m);
  for (const k of Object.keys(TOPICS)) delete TOPICS[k];
  for (const [k, v] of C.topics) TOPICS[k] = v;
  SOUMS.splice(0, SOUMS.length, ...C.soums);
  globalThis.BK_FALLBACK = C.images.fallback === "none" ? "/assets/img/og-default.jpg" : media(C.images.fallback);
}

/** URL of a site image setting, or "" when set to "none". */
export const siteImg = (v) => (!v || v === "none" ? "" : media(v));

export async function loadContent() {
  try {
    const { data } = await sb.from("settings").select("value").eq("key", "site").maybeSingle();
    setContent(data?.value);
  } catch { setContent({}); }
  applyChrome();
}

export const logoSrc = () => (C.brand.logo ? media(C.brand.logo) : "/assets/img/mark.webp");
export function wordmark(size) {
  const n = C.brand.name;
  const st = size ? ` style="font-size:${size}px"` : "";
  if (n === DEFAULT.brand.name) return `<div class="w"${st}><span class="a">Bayn</span><span class="b">khongor</span><span class="d">.</span><span class="a">mn</span></div>`;
  return `<div class="w"${st}><span class="b">${esc(n)}</span></div>`;
}

/** Header, footer and other static chrome from index.html. */
export function applyChrome() {
  $$(".mast .mk, footer .mk").forEach((i) => (i.src = logoSrc()));
  const lw = $(".mast .logo > div");
  if (lw) lw.innerHTML = `${wordmark()}<small>${esc(C.brand.tagline)}</small>`;
  const fl = $("footer .flogo");
  if (fl) fl.querySelector(".w").outerHTML = wordmark(22);
  const zb = $(".zur-btn");
  if (zb) zb.innerHTML = `<span class="dot"></span>${esc(C.nav.photo_btn)}`;
  const ab = $(".about-btn");
  if (ab) ab.lastChild.textContent = C.nav.about_btn;
  const tg = $("#ticker .tag");
  if (tg) tg.textContent = C.ticker_label;
  const fp = $$("footer .wrap > div:first-child p");
  if (fp[0]) fp[0].textContent = C.footer.text;
  if (fp[1]) fp[1].textContent = C.footer.address;
  const cr = $("footer .cr");
  if (cr) cr.innerHTML = `© <span id="yr">${new Date().getFullYear()}</span> ${esc(C.footer.copyright)} · Вэб: Nomad Web Studio`;
  const soc = Object.entries(C.social).filter(([, u]) => u);
  let sl = $("#social");
  if (!sl && fp[1]) { sl = document.createElement("p"); sl.id = "social"; sl.style.cssText = "display:flex;gap:12px;flex-wrap:wrap"; fp[1].after(sl); }
  if (sl) sl.innerHTML = soc.map(([k, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener" style="color:#fff;font-weight:700">${{ facebook: "Facebook", youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" }[k] ?? k}</a>`).join("");
}
function $$(s) { return [...document.querySelectorAll(s)]; }
