// Meta Pixel. Loads only when Админ → Сайтын агуулга → «Хэмжилт» has a Pixel ID. Staff pages are never tracked.
// Purchase uses the order code as eventID so the server-side (Conversions API) copy is de-duplicated.
import { C } from "./content.js?v=1796542059";

let ready = false;
const staffPage = (p) => /^\/(admin|studio)(\/|$)/.test(p);

export function initTracking() {
  const id = String(C.tracking?.meta_pixel ?? "").trim();
  if (ready || !/^\d{6,20}$/.test(id) || staffPage(location.pathname)) return;
  /* eslint-disable */
  !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  /* eslint-enable */
  window.fbq("init", id);
  ready = true;
}

export function track(event, params = {}, eventID) {
  if (!ready || !window.fbq || staffPage(location.pathname)) return;
  try { eventID ? window.fbq("track", event, params, { eventID }) : window.fbq("track", event, params); } catch { /* never break the page */ }
}

let lastPath = "";
export function pageView(path) {
  if (path === lastPath) return;
  lastPath = path;
  track("PageView");
}
