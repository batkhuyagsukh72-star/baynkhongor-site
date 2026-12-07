import { store } from "./util.js?v=1796644311";

const C = window.BK_CONFIG;
export const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: "bk-auth" },
});

export const media = (key) => !key ? (globalThis.BK_FALLBACK || "/assets/img/og-default.jpg") : /^(https?:|data:|blob:|\/assets\/)/.test(key) ? key : C.MEDIA_URL + key.replace(/^\//, "");

export class ApiError extends Error {
  constructor(code, message, status) { super(message || code); this.code = code; this.status = status; }
}

/** Call an edge function. Sends the staff session token when logged in. */
export async function fn(name, body) {
  const { data } = await sb.auth.getSession();
  const tokenHdr = data.session?.access_token ?? C.SUPABASE_ANON_KEY;
  let r;
  try {
    r = await fetch(`${C.SUPABASE_URL}/functions/v1/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json", apikey: C.SUPABASE_ANON_KEY, authorization: `Bearer ${tokenHdr}` },
      body: JSON.stringify(body ?? {}),
    });
  } catch {
    throw new ApiError("network", "Интернэт холболтоо шалгаад дахин оролдоно уу.");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(j.error || "error", j.message || ERR[j.error] || "Алдаа гарлаа. Дахин оролдоно уу.", r.status);
  return j;
}

const ERR = {
  rate_limited: "Түр хүлээгээд дахин оролдоно уу.",
  no_face: "Зурган дээр царай олдсонгүй.",
  login_required: "Дахин нэвтэрнэ үү.",
  not_staff: "Энэ имэйл ажилтны жагсаалтад алга.",
  items_unavailable: "Сагсан дахь зургууд одоогоор зарагдахгүй байна.",
  payments_unavailable: "Төлбөр түр хүлээн авахгүй байна.",
  order_not_found: "Захиалга олдсонгүй. Код, утсаа шалгана уу.",
  not_paid: "Төлбөр хараахан баталгаажаагүй байна.",
};

export async function rpc(name, args) {
  const { data, error } = await sb.rpc(name, args);
  if (error) throw new ApiError(error.code, error.message);
  return data;
}

let _settings = null;
export async function settings() {
  if (_settings) return _settings;
  const { data } = await sb.from("settings").select("key, value");
  _settings = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
  return _settings;
}

/* ── staff session ── */
let _staff;
export async function staff(force = false) {
  if (_staff !== undefined && !force) return _staff;
  const { data } = await sb.auth.getSession();
  if (!data.session) return (_staff = null);
  const { data: s } = await sb.from("staff").select("*").eq("user_id", data.session.user.id).maybeSingle();
  return (_staff = s && s.active ? s : null);
}
export const hasRole = (s, r) => !!s && (s.roles.includes("admin") || s.roles.includes(r) || (r === "journalist" && s.roles.includes("editor")));
sb.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT" || ev === "SIGNED_IN") _staff = undefined; });

/* ── cart (media ids) and orders on this device ── */
export const cart = {
  ids: () => store.get("bk-cart", []),
  has: (id) => cart.ids().includes(id),
  toggle(id) {
    const ids = cart.ids();
    const i = ids.indexOf(id);
    if (i >= 0) ids.splice(i, 1); else ids.push(id);
    store.set("bk-cart", ids);
    document.dispatchEvent(new CustomEvent("cart"));
    return i < 0;
  },
  clear() { store.set("bk-cart", []); store.set("bk-print", []); store.set("bk-print-qty", {}); document.dispatchEvent(new CustomEvent("cart")); },
  /* A5 prints: a subset of the cart ids */
  prints: () => store.get("bk-print", []).filter((id) => cart.ids().includes(id)),
  isPrint: (id) => cart.prints().includes(id),
  setPrint(id, on) {
    if (on && !cart.has(id)) cart.toggle(id);
    const p = new Set(store.get("bk-print", []));
    on ? p.add(id) : p.delete(id);
    store.set("bk-print", [...p]);
    if (!on) cart.setQty(id, 1);
    document.dispatchEvent(new CustomEvent("cart"));
  },
  /* copies of one A5 print, 1–20 */
  qty: (id) => Math.min(20, Math.max(1, Number(store.get("bk-print-qty", {})[id]) || 1)),
  setQty(id, n) {
    const q = store.get("bk-print-qty", {});
    n = Math.min(20, Math.max(1, Math.round(n) || 1));
    if (n === 1) delete q[id]; else q[id] = n;
    store.set("bk-print-qty", q);
  },
  printQty: () => cart.prints().map((id) => cart.qty(id)),
};
