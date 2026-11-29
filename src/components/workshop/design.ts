// A design is the whole gift in a few fields. It goes into the share link, the WhatsApp message and the Shelf.
import { DELIVERY_DAYS, LEAD_DAYS, OCCASIONS, PRICE, RECIPIENTS, SLOTS, fil } from "./config";
import { FONTS, SYMBOLS, cleanName, type FlipInput, type FontId, type Spacing, type SymbolId } from "./flipEngine";

// n1 reads from front-left, n2 from front-right. f: font. h: letter height in mm. s: spacing. y: the symbols that pad the shorter name, in order.
export interface Design { v: 3; r: string; o: string; c: [string, string, string, string]; n1: string; n2: string; f: FontId; h: number; s: Spacing; y: SymbolId[]; m: string }
export const newDesign = (): Design => ({ v: 3, r: "", o: "", c: ["navy", "blue", "white", "orange"], n1: "", n2: "", f: "arial", h: 20, s: "normal", y: ["heart"], m: "" });
export const PLACEHOLDER: [string, string] = ["FLIP", "NAME"];
export const withNames = (d: Design): Design => ({ ...d, n1: cleanName(d.n1) || PLACEHOLDER[0], n2: cleanName(d.n2) || PLACEHOLDER[1] });
export const inputOf = (d: Design): FlipInput => ({ n1: cleanName(d.n1), n2: cleanName(d.n2), font: d.f, h: d.h, spacing: d.s, symbols: d.y.length ? d.y : ["heart"] });
export const fontName = (id: FontId) => FONTS.find((f) => f.id === id)!;
export const symbolOf = (id: SymbolId) => SYMBOLS.find((s) => s.id === id) || SYMBOLS[0];
const SPACINGS: Spacing[] = ["tight", "normal", "wide"];

// ---- link and code
const b64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
export function encode(d: Design) { return b64(JSON.stringify([d.v, d.r, d.o, d.c.join("."), d.n1, d.n2, d.f, d.h, d.s, d.y.join("."), d.m])); }
export function decode(s: string): Design | null {
  try {
    const a = JSON.parse(unb64(s)); if (!Array.isArray(a) || a[0] !== 3) return null;
    const c = String(a[3]).split("."); if (c.length !== 4) return null;
    const f = FONTS.some((x) => x.id === a[6]) ? (a[6] as FontId) : "arial";
    const h = Math.max(15, Math.min(35, Number(a[7]) || 20));
    const sp = SPACINGS.includes(a[8]) ? (a[8] as Spacing) : "normal";
    const y = String(a[9] || "heart").split(".").filter((x) => SYMBOLS.some((s) => s.id === x)) as SymbolId[];
    return { v: 3, r: String(a[1] || ""), o: String(a[2] || ""), c: c.map((x) => fil(x).id) as Design["c"], n1: cleanName(String(a[4] || "")), n2: cleanName(String(a[5] || "")), f, h, s: sp, y: y.length ? y : ["heart"], m: String(a[10] || "").slice(0, 120) };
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
  const colours = new Set(d.c).size; const positions = Math.max(cleanName(d.n1).length, cleanName(d.n2).length);
  const over = Math.max(0, positions - PRICE.included);
  const lo = PRICE.base[0] + (colours - 1) * PRICE.perColour[0] + over * PRICE.perPosition[0];
  const hi = PRICE.base[1] + (colours - 1) * PRICE.perColour[1] + over * PRICE.perPosition[1];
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
export interface Est { size: string; grams: number; hours: number; changeAt: number[]; bridges: number }
export const hoursText = (h: number) => (h < 1 ? "under an hour" : `about ${Math.max(1, Math.round(h * 2) / 2)} hour${h >= 1.75 ? "s" : ""}`);
const spacingLabel = { tight: "Tight", normal: "Normal", wide: "Wide" } as const;
export const symbolsText = (d: Design) => (d.y.length ? d.y.map((y) => symbolOf(y).ch).join(" ") : "");

// ---- WhatsApp message
export function waText(d: Design, est?: Est | null, padCount = 0) {
  const r = RECIPIENTS.find((x) => x.id === d.r), o = OCCASIONS.find((x) => x.id === d.o);
  const cols = SLOTS.map((s, i) => `${s.label} ${fil(d.c[i]).name}`).join(", ");
  return [
    "Hi Z2H! I made a gift in Ziya's Workshop.",
    `Code: ${codeOf(d)}`,
    "Gift: flip name (two names in one piece)",
    `Name 1 (from the left): ${cleanName(d.n1)}`,
    `Name 2 (from the right): ${cleanName(d.n2)}`,
    padCount ? `Symbols: ${d.y.slice(0, padCount).map((y) => symbolOf(y).label).join(", ")}` : "",
    `Font: ${fontName(d.f).label} (${fontName(d.f).note}), letters ${d.h} mm tall, ${spacingLabel[d.s].toLowerCase()} spacing`,
    `Colours (stand, then letters from low to top): ${cols}`,
    r || o ? `For: ${[r?.label, o?.label].filter(Boolean).join(", ")}` : "",
    d.m.trim() ? `Card message: ${d.m.trim()}` : "",
    `Price shown: ${priceOf(d)}`,
    est ? `Size: ${est.size}. Studio note: about ${Math.round(est.grams)} g, ${hoursText(est.hours)}; colour changes at ${est.changeAt.map((v) => v.toFixed(1)).join(", ")} mm${est.bridges ? `; ${est.bridges} small support post(s) added, check before printing` : ""}.` : "",
    `See it: ${linkOf(d)}`,
  ].filter(Boolean).join("\n");
}

// ---- the Shelf (kept in this browser only)
export interface ShelfItem { d: Design; code: string; at: number; img: string }
const KEY = "z2h-ws-shelf", DRAFT = "z2h-ws-draft";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage full or blocked */ } };
export function shelf(): ShelfItem[] { try { const a = JSON.parse(get(KEY) || "[]"); return Array.isArray(a) ? a.filter((x) => x && x.d && x.d.v === 3) : []; } catch { return []; } }
export function saveToShelf(d: Design, img: string) {
  const code = codeOf(d); const list = shelf().filter((x) => x.code !== code);
  list.unshift({ d, code, at: Date.now(), img }); const keep = list.slice(0, 12);
  set(KEY, JSON.stringify(keep));
  if (get(KEY) == null && keep.length) set(KEY, JSON.stringify(keep.map((x, i) => (i ? { ...x, img: "" } : x))));   // too big: keep pictures only for the newest
  return code;
}
export function removeFromShelf(code: string) { set(KEY, JSON.stringify(shelf().filter((x) => x.code !== code))); }
export function saveDraft(d: Design | null, step?: string) { set(DRAFT, d ? JSON.stringify({ d, step, at: Date.now() }) : null); }
export function draft(): { d: Design; step: string } | null { try { const o = JSON.parse(get(DRAFT) || "null"); return o && o.d && o.d.v === 3 ? o : null; } catch { return null; } }
