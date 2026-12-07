export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const num = (n) => Number(n || 0).toLocaleString("en-US");
export const fmt = (n) => num(n) + "₮";

const MON = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12"];
export function dateMn(d, withTime = false) {
  const x = new Date(d);
  if (isNaN(x)) return "";
  let s = `${x.getFullYear()}.${String(x.getMonth() + 1).padStart(2, "0")}.${String(x.getDate()).padStart(2, "0")}`;
  if (withTime) s += ` ${String(x.getHours()).padStart(2, "0")}:${String(x.getMinutes()).padStart(2, "0")}`;
  return s;
}
export function monthName(m) { return MON[m] + "-р сар"; }
export function ago(d) {
  const s = (Date.now() - new Date(d)) / 1000;
  if (s < 60) return "Дөнгөж сая";
  if (s < 3600) return Math.floor(s / 60) + " минутын өмнө";
  if (s < 86400) return Math.floor(s / 3600) + " цагийн өмнө";
  if (s < 86400 * 7) return Math.floor(s / 86400) + " өдрийн өмнө";
  return dateMn(d);
}

export function toast(msg, ms = 2600) {
  const t = document.createElement("div");
  t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), ms);
}

/** Modal / lightbox overlay. Closes on backdrop, [data-close] or Escape. */
export function overlay(inner, { onClose } = {}) {
  const o = document.createElement("div");
  o.className = "ov"; o.setAttribute("role", "dialog"); o.setAttribute("aria-modal", "true");
  o.innerHTML = inner;
  const prev = document.activeElement;
  const close = () => { o.remove(); document.removeEventListener("keydown", key); onClose?.(); prev?.focus?.(); };
  const key = (e) => { if (e.key === "Escape") close(); };
  o.addEventListener("click", (e) => { if (e.target === o || e.target.closest("[data-close]")) close(); });
  document.addEventListener("keydown", key);
  document.body.appendChild(o);
  (o.querySelector("[autofocus]") || o.querySelector("button, input, a"))?.focus();
  o.close = close;
  return o;
}

export const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
};

export function deviceToken() {
  let t = store.get("bk-token", null);
  if (!t) {
    const b = crypto.getRandomValues(new Uint8Array(24));
    t = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
    store.set("bk-token", t);
  }
  return t;
}

const TR = { а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ё:"yo",ж:"j",з:"z",и:"i",й:"i",к:"k",л:"l",м:"m",н:"n",о:"o",ө:"u",п:"p",р:"r",с:"s",т:"t",у:"u",ү:"u",ф:"f",х:"kh",ц:"ts",ч:"ch",ш:"sh",щ:"sh",ъ:"",ы:"y",ь:"",э:"e",ю:"yu",я:"ya" };
export function slugify(s) {
  return String(s).toLowerCase().split("").map((c) => TR[c] ?? c).join("")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 90) || "medee";
}

export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast("Хуулагдлаа"); }
  catch { toast(text, 6000); }
}

export const TOPICS = { medee: "Мэдээ", survaljlaga: "Сурвалжлага", yariltslaga: "Ярилцлага", sport: "Спорт", niigem: "Нийгэм", "oron-nutag": "Орон нутаг" };
export const SOUMS = ["Баацагаан","Баянбулаг","Баянговь","Баянлиг","Баян-Овоо","Баян-Өндөр","Баянхонгор","Баянцагаан","Богд","Бөмбөгөр","Бууцагаан","Галуут","Гурванбулаг","Жаргалант","Жинст","Заг","Өлзийт","Хүрээмарал","Шинэжинст","Эрдэнэцогт"];

export function youtubeId(u) {
  const m = String(u || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}
export function videoEmbed(u) {
  const y = youtubeId(u);
  if (y) return `https://www.youtube-nocookie.com/embed/${y}`;
  if (/facebook\.com|fb\.watch/.test(u || "")) return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u)}&show_text=false${isVertical(u) ? "&width=360&height=640" : ""}`;
  return null;
}
/** Reels and Shorts are portrait 9:16: shown in a tall frame instead of a cropped 16:9 one. */
export function isVertical(u) {
  return /facebook\.com\/(?:[^/?#]+\/)?reels?\/|instagram\.com\/reels?\/|youtube\.com\/shorts\//i.test(u || "");
}
export function videoThumb(a, media) {
  if (a.cover_url) return media(a.cover_url);
  const y = youtubeId(a.video_url);
  return y ? `https://i.ytimg.com/vi/${y}/hqdefault.jpg` : "/assets/img/og-default.jpg";
}

export const STATUS_MN = {
  draft: "Ноорог", review: "Хянагдаж буй", published: "Нийтлэгдсэн", archived: "Архив",
  pending: "Хүлээгдэж буй", hidden: "Нуусан", paid: "Төлөгдсөн", cancelled: "Цуцалсан", expired: "Хугацаа дууссан", refunded: "Буцаасан",
  uploading: "Хуулж байна", processing: "Боловсруулж байна", ready: "Бэлэн", failed: "Алдаа", new: "Шинэ", done: "Шийдсэн", rejected: "Татгалзсан",
};
export const pill = (s) => `<span class="status-pill ${esc(s)}">${esc(STATUS_MN[s] ?? s)}</span>`;

/* Post-render hooks: views register DOM bindings that run right after their HTML is inserted. */
const hooks = [];
export const after = (f) => { hooks.push(f); };
export function resetAfter() { hooks.length = 0; }
export function flushAfter() { for (const f of hooks.splice(0)) { try { f(); } catch (e) { console.error(e); } } }

/** Excel-ready CSV: UTF-8 BOM so Excel shows Cyrillic; text that looks like a formula is neutralised. */
export function downloadCsv(filename, header, rows) {
  const cell = (v) => {
    if (v == null) return "";
    if (typeof v === "number") return String(v);
    let s = String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export const stamp = () => new Date().toISOString().slice(0, 10);

/* ── ZIP (stored, no compression: photos are already compressed) ──
   Browsers let a page start only one download without asking, so several originals go out as one .zip. */
let _crcT;
function crc32(buf) {
  if (!_crcT) { _crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; _crcT[n] = c >>> 0; } }
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = _crcT[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function zipBlob(files) {
  const enc = new TextEncoder(), parts = [], central = [];
  const d = new Date(), time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), crc = crc32(f.data), size = f.data.length;
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
    h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true); h.setUint32(18, size, true); h.setUint32(22, size, true);
    h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(h, name, f.data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
    c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, size, true); c.setUint32(24, size, true);
    c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(c, name);
    off += 30 + name.length + size;
  }
  const cdSize = central.reduce((s, p) => s + p.byteLength, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e], { type: "application/zip" });
}
/** Fetch presigned links [{url, filename}] and save them as one zip; onStep(done, total) for progress. */
export async function saveZip(zipName, links, onStep = () => {}) {
  const files = [];
  for (const [i, l] of links.entries()) {
    const r = await fetch(l.url);
    if (!r.ok) throw new Error(`Файл татаж чадсангүй (${r.status})`);
    files.push({ name: l.filename, data: new Uint8Array(await r.arrayBuffer()) });
    onStep(i + 1, links.length);
  }
  const url = URL.createObjectURL(zipBlob(files));
  const a = document.createElement("a"); a.href = url; a.download = zipName; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
/** One link: download directly. Several: one zip. */
export async function saveLinks(zipName, links, btn) {
  if (links.length === 1) { const a = document.createElement("a"); a.href = links[0].url; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); return; }
  const t = btn?.textContent;
  try { await saveZip(zipName, links, (n, all) => { if (btn) btn.textContent = `Бэлтгэж байна ${n}/${all}…`; }); }
  catch {
    // zip could not be built (network, storage CORS): fall back to one download per file
    links.forEach((l, i) => setTimeout(() => { const a = document.createElement("a"); a.href = l.url; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }, i * 900));
    toast("Файлуудыг нэг нэгээр нь татаж байна. Хөтөч асуувал «Зөвшөөрөх» дарна уу.", 5000);
  }
  finally { if (btn) btn.textContent = t; }
}
