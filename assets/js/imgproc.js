// Runs in the photographer's browser: hash, resize, burn the watermark, make thumbnails.
// The original file is uploaded untouched; only watermarked copies are ever public.

export async function sha256(file) {
  const buf = await file.arrayBuffer();
  const d = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

let logo = null;
function loadLogo() {
  logo ??= new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = "/assets/img/mark-256.png"; });
  return logo;
}

function canvasFrom(src, w, h, max) {
  const s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * s)); c.height = Math.max(1, Math.round(h * s));
  const x = c.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** Tiled diagonal text + centred logo. Strong enough that a cropped screenshot is not usable. */
export async function watermark(c, strength = 1) {
  const x = c.getContext("2d");
  const W = c.width, H = c.height, u = Math.max(W, H) / 1600;
  x.save();
  x.translate(W / 2, H / 2); x.rotate(-Math.PI / 7.5); x.translate(-W, -H);
  const fs = Math.round(34 * u);
  x.font = `800 ${fs}px Manrope, "Segoe UI", Arial, sans-serif`;
  x.textBaseline = "middle";
  const label = "BAYNKHONGOR.MN   ХОНГОР ЗУРАГ";
  const tw = x.measureText(label).width + 90 * u, th = fs * 4.2;
  for (let yy = 0, row = 0; yy < H * 2; yy += th, row++) {
    for (let xx = (row % 2) * -tw / 2; xx < W * 2; xx += tw) {
      x.lineWidth = Math.max(1, 1.4 * u);
      x.strokeStyle = `rgba(0,0,0,${0.22 * strength})`; x.strokeText(label, xx, yy);
      x.fillStyle = `rgba(255,255,255,${0.42 * strength})`; x.fillText(label, xx, yy);
    }
  }
  x.restore();
  const lg = await loadLogo();
  if (lg) {
    const s = Math.min(W, H) * 0.34;
    x.globalAlpha = 0.5 * strength;
    x.drawImage(lg, (W - s) / 2, (H - s) / 2, s, s);
    x.globalAlpha = 1;
  }
  const bh = Math.round(46 * u);
  x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(0, H - bh, W, bh);
  x.fillStyle = "#fff"; x.font = `700 ${Math.round(20 * u)}px Manrope, Arial, sans-serif`; x.textBaseline = "middle";
  x.fillText("Хонгор Зураг · baynkhongor.mn · Бүрэн чанараар нь худалдаж аваарай", 18 * u, H - bh / 2);
  return c;
}

const toBlob = (c, q) => new Promise((res) => c.toBlob(res, "image/jpeg", q));

async function videoPoster(file) {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error("video_decode")); });
    v.currentTime = Math.min(1.5, (v.duration || 2) / 3);
    await new Promise((res) => { v.onseeked = res; });
    return { src: v, w: v.videoWidth, h: v.videoHeight, duration: v.duration };
  } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

export const isVideo = (f) => /^video\//.test(f.type) || /\.(mp4|mov|m4v)$/i.test(f.name);
export const extOf = (f) => (f.name.split(".").pop() || "jpg").toLowerCase().replace("jpeg", "jpg");

/**
 * @returns {Promise<{sha256,kind,ext,bytes,width,height,duration_s,taken_at,preview:Blob,thumb:Blob,work:Blob|null,workCanvas:HTMLCanvasElement|null}>}
 */
export async function prepare(file) {
  const kind = isVideo(file) ? "video" : "photo";
  const hash = await sha256(file);
  let src, w, h, duration = null;
  if (kind === "video") {
    ({ src, w, h, duration } = await videoPoster(file));
  } else {
    try { src = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch { throw new Error("Энэ зургийг хөтөч уншиж чадсангүй (HEIC/RAW бол JPEG болгож оруулна уу)."); }
    w = src.width; h = src.height;
  }
  const preview = await watermark(canvasFrom(src, w, h, 1600));
  const thumb = await watermark(canvasFrom(src, w, h, 480), 0.9);
  const workCanvas = kind === "photo" ? canvasFrom(src, w, h, 2048) : null;
  const out = {
    sha256: hash, kind, ext: kind === "video" ? extOf(file) : extOf(file), bytes: file.size, width: w, height: h,
    duration_s: duration ? Math.round(duration * 10) / 10 : null,
    taken_at: file.lastModified ? new Date(file.lastModified).toISOString() : null,
    preview: await toBlob(preview, 0.82), thumb: await toBlob(thumb, 0.78),
    work: workCanvas ? await toBlob(workCanvas, 0.88) : null, workCanvas,
  };
  src.close?.();
  return out;
}

/** PUT with progress (fetch has no upload progress). */
export function put(url, blob, type, onProgress) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    if (type) x.setRequestHeader("content-type", type);
    x.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    x.onload = () => (x.status >= 200 && x.status < 300 ? res() : rej(new Error("upload " + x.status)));
    x.onerror = () => rej(new Error("network"));
    x.send(blob);
  });
}
