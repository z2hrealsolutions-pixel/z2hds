// A design is the whole gift in a few fields. It goes into the share link, the WhatsApp message and the Shelf.
import { DELIVERY_DAYS, LEAD_DAYS, OCCASIONS, PRICE, RECIPIENTS, SLOTS, fil } from "./config";
import type { Lettering } from "./letters";

export interface Design { v: 1; r: string; o: string; c: [string, string, string, string]; n: string; l: Lettering; b: boolean; m: string }
export const newDesign = (): Design => ({ v: 1, r: "", o: "", c: ["white", "orange", "blue", "navy"], n: "", l: "friendly", b: false, m: "" });

// ---- link and code
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
export function encode(d: Design) { return b64(JSON.stringify([d.v, d.r, d.o, d.c.join("."), d.n, d.l === "bold" ? 1 : 0, d.b ? 1 : 0, d.m])); }
export function decode(s: string): Design | null {
  try {
    const a = JSON.parse(unb64(s)); if (!Array.isArray(a) || a[0] !== 1) return null;
    const c = String(a[3]).split("."); if (c.length !== 4) return null;
    return { v: 1, r: String(a[1] || ""), o: String(a[2] || ""), c: c.map((x) => fil(x).id) as Design["c"], n: String(a[4] || "").slice(0, 16), l: a[5] ? "bold" : "friendly", b: !!a[6], m: String(a[7] || "").slice(0, 120) };
  } catch { return null; }
}
const CROCK = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export function codeOf(d: Design) {
  let h = 0x811c9dc5; const s = encode(d); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  let out = ""; for (let i = 0; i < 5; i++) { out += CROCK[h & 31]; h >>>= 5; } return "ZW-" + out;
}
export function linkOf(d: Design) { const o = typeof window !== "undefined" ? window.location.origin : ""; return `${o}/workshop?d=${encode(d)}`; }

// ---- price and dates
const fmt = (n: number) => "LKR " + (Math.round(n / 50) * 50).toLocaleString("en-LK");
export function priceOf(d: Design) {
  const colours = new Set(d.c).size; const over = Math.max(0, [...d.n.trim()].length - 8);
  const lo = PRICE.base[0] + (colours - 1) * PRICE.perColour[0] + over * PRICE.perLetterOver8[0];
  const hi = PRICE.base[1] + (colours - 1) * PRICE.perColour[1] + over * PRICE.perLetterOver8[1];
  return `${fmt(lo)} to ${fmt(hi)}`;
}
const DAY = 86400000;
const nice = (t: Date) => t.toLocaleDateString("en-GB", { day: "numeric", month: "long" });
export function timingOf(oid: string, now = new Date()): { text: string; late: boolean } {
  const o = OCCASIONS.find((x) => x.id === oid); const days = LEAD_DAYS + DELIVERY_DAYS;
  if (o?.date) {
    const by = new Date(new Date(o.date + "T00:00:00+05:30").getTime() - days * DAY);
    if (by.getTime() < now.getTime() - DAY / 2) return { text: `It is very close to ${o.label}. Ask us on WhatsApp if a slot is still free.`, late: true };
    return { text: `Order by ${nice(by)} to have it for ${o.label}.`, late: false };
  }
  return { text: `Ready in about ${days} days.`, late: false };
}

// ---- WhatsApp message
export function waText(d: Design) {
  const r = RECIPIENTS.find((x) => x.id === d.r), o = OCCASIONS.find((x) => x.id === d.o);
  const cols = SLOTS.map((s, i) => `${s.label} ${fil(d.c[i]).name}`).join(", ");
  return [
    "Hi Z2H! I made a gift in Ziya's Workshop.",
    `Code: ${codeOf(d)}`,
    "Gift: name plate with a mini Ziya",
    `Name: ${d.n.trim()} (${d.l === "bold" ? "Bold" : "Friendly"} letters${d.b ? ", made bolder" : ""})`,
    `Colours: ${cols}`,
    r || o ? `For: ${[r?.label, o?.label].filter(Boolean).join(", ")}` : "",
    d.m.trim() ? `Card message: ${d.m.trim()}` : "",
    `Price shown: ${priceOf(d)}`,
    `See it: ${linkOf(d)}`,
  ].filter(Boolean).join("\n");
}

// ---- the Shelf (kept in this browser only)
export interface ShelfItem { d: Design; code: string; at: number; img: string }
const KEY = "z2h-ws-shelf", DRAFT = "z2h-ws-draft";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage full or blocked */ } };
export function shelf(): ShelfItem[] { try { const a = JSON.parse(get(KEY) || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } }
export function saveToShelf(d: Design, img: string) {
  const code = codeOf(d); const list = shelf().filter((x) => x.code !== code);
  list.unshift({ d, code, at: Date.now(), img }); const keep = list.slice(0, 12);
  set(KEY, JSON.stringify(keep));
  if (get(KEY) == null && keep.length) set(KEY, JSON.stringify(keep.map((x, i) => (i ? { ...x, img: "" } : x))));   // too big: keep pictures only for the newest
  return code;
}
export function removeFromShelf(code: string) { set(KEY, JSON.stringify(shelf().filter((x) => x.code !== code))); }
export function saveDraft(d: Design | null, step?: string) { set(DRAFT, d ? JSON.stringify({ d, step, at: Date.now() }) : null); }
export function draft(): { d: Design; step: string } | null { try { const o = JSON.parse(get(DRAFT) || "null"); return o && o.d ? o : null; } catch { return null; } }
