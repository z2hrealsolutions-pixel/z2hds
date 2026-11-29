// A design is the whole gift in a few fields. It goes into the share link, the WhatsApp message and the Shelf.
import { DELIVERY_DAYS, LEAD_DAYS, OCCASIONS, PRICE, RECIPIENTS, RULES, SLOTS, fil } from "./config";
import type { Lettering } from "./letters";

// n1 shows from the front, n2 when the block is turned. u: capitals. x: made bolder. j: how much more the loose bits were joined (0 to 2).
export interface Design { v: 2; r: string; o: string; c: [string, string, string, string]; n1: string; n2: string; l: Lettering; u: boolean; x: boolean; j: number; m: string }
export const newDesign = (): Design => ({ v: 2, r: "", o: "", c: ["navy", "blue", "white", "orange"], n1: "", n2: "", l: "friendly", u: true, x: false, j: 0, m: "" });
export const PLACEHOLDER: [string, string] = ["FLIP", "NAME"];
export const withNames = (d: Design): Design => ({ ...d, n1: d.n1.trim() || PLACEHOLDER[0], n2: d.n2.trim() || PLACEHOLDER[1] });
const len = (s: string) => [...s.trim()].length;

// ---- link and code
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
export function encode(d: Design) { return b64(JSON.stringify([d.v, d.r, d.o, d.c.join("."), d.n1, d.n2, d.l === "bold" ? 1 : 0, d.u ? 1 : 0, d.x ? 1 : 0, d.j, d.m])); }
export function decode(s: string): Design | null {
  try {
    const a = JSON.parse(unb64(s)); if (!Array.isArray(a) || a[0] !== 2) return null;
    const c = String(a[3]).split("."); if (c.length !== 4) return null;
    return { v: 2, r: String(a[1] || ""), o: String(a[2] || ""), c: c.map((x) => fil(x).id) as Design["c"], n1: String(a[4] || "").slice(0, 40), n2: String(a[5] || "").slice(0, 40), l: a[6] ? "bold" : "friendly", u: !!a[7], x: !!a[8], j: Math.max(0, Math.min(2, Number(a[9]) || 0)), m: String(a[10] || "").slice(0, 120) };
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
  const colours = new Set(d.c).size; const over = Math.max(0, len(d.n1) + len(d.n2) - RULES.lettersIncluded);
  const lo = PRICE.base[0] + (colours - 1) * PRICE.perColour[0] + over * PRICE.perLetterOver[0];
  const hi = PRICE.base[1] + (colours - 1) * PRICE.perColour[1] + over * PRICE.perLetterOver[1];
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

// ---- notes for the studio, worked out from the real shape
export interface Est { size: string; grams: number; hours: number; changeAt: number[]; floating: number; overhang: number }
export const hoursText = (h: number) => (h < 1 ? "under an hour" : `about ${Math.max(1, Math.round(h * 2) / 2)} hour${h >= 1.75 ? "s" : ""}`);

// ---- WhatsApp message
export function waText(d: Design, est?: Est | null) {
  const r = RECIPIENTS.find((x) => x.id === d.r), o = OCCASIONS.find((x) => x.id === d.o);
  const cols = SLOTS.map((s, i) => `${s.label} ${fil(d.c[i]).name}`).join(", ");
  return [
    "Hi Z2H! I made a gift in Ziya's Workshop.",
    `Code: ${codeOf(d)}`,
    "Gift: flip name (two names in one block)",
    `Front name: ${d.n1.trim()}`,
    `Turned name: ${d.n2.trim()}`,
    `Letters: ${d.l === "bold" ? "Bold" : "Friendly"}${d.u ? ", capitals" : ""}${d.x ? ", made bolder" : ""}`,
    `Colours (stand, then letters from low to top): ${cols}`,
    r || o ? `For: ${[r?.label, o?.label].filter(Boolean).join(", ")}` : "",
    d.m.trim() ? `Card message: ${d.m.trim()}` : "",
    `Price shown: ${priceOf(d)}`,
    est ? `Size: ${est.size}. Studio note: about ${Math.round(est.grams)} g, ${hoursText(est.hours)}; colour changes at ${est.changeAt.map((v) => v.toFixed(1)).join(", ")} mm${est.floating ? `; ${est.floating} part(s) not joined, check before printing` : ""}.` : "",
    `See it: ${linkOf(d)}`,
  ].filter(Boolean).join("\n");
}

// ---- the Shelf (kept in this browser only)
export interface ShelfItem { d: Design; code: string; at: number; img: string }
const KEY = "z2h-ws-shelf", DRAFT = "z2h-ws-draft";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage full or blocked */ } };
export function shelf(): ShelfItem[] { try { const a = JSON.parse(get(KEY) || "[]"); return Array.isArray(a) ? a.filter((x) => x && x.d && x.d.v === 2) : []; } catch { return []; } }
export function saveToShelf(d: Design, img: string) {
  const code = codeOf(d); const list = shelf().filter((x) => x.code !== code);
  list.unshift({ d, code, at: Date.now(), img }); const keep = list.slice(0, 12);
  set(KEY, JSON.stringify(keep));
  if (get(KEY) == null && keep.length) set(KEY, JSON.stringify(keep.map((x, i) => (i ? { ...x, img: "" } : x))));   // too big: keep pictures only for the newest
  return code;
}
export function removeFromShelf(code: string) { set(KEY, JSON.stringify(shelf().filter((x) => x.code !== code))); }
export function saveDraft(d: Design | null, step?: string) { set(DRAFT, d ? JSON.stringify({ d, step, at: Date.now() }) : null); }
export function draft(): { d: Design; step: string } | null { try { const o = JSON.parse(get(DRAFT) || "null"); return o && o.d && o.d.v === 2 ? o : null; } catch { return null; } }
