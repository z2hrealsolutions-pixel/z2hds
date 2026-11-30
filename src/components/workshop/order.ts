// "Print this from Z2H": what the button sends.
//  1. A short WhatsApp message with the customer's name and the item code (opened by the button itself).
//  2. At the same time, the design and its STL file go to the studio app, which opens a job for it (see z2h-ops, /api/workshop).
// The WhatsApp message always carries the design link, so the studio can rebuild the file even if step 2 fails.
import { OCCASIONS, RECIPIENTS, SLOTS, fil } from "./config";
import { codeOf, fontName, linkOf, priceOf, symbolOf, type Design, type Est } from "./design";
import { hoursText } from "./design";
import { cleanName } from "./flipEngine";
import { waHref } from "@/lib/site";

// The studio app (it creates the customer and the job). Change it with NEXT_PUBLIC_OPS_URL if the app moves to another address.
export const OPS_URL = (process.env.NEXT_PUBLIC_OPS_URL ?? "https://z2h-ops.vercel.app").replace(/\/+$/, "");

export const cleanPerson = (s: string) => s.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
export const phoneOk = (s: string) => { const n = s.replace(/\D/g, ""); return n.length >= 9 && n.length <= 15; };

// The WhatsApp message: who is asking and which item. Short on purpose.
export function printText(d: Design, customer: string) {
  return [
    "Hi Z2H! I would like to print this from Z2H.",
    `Name: ${cleanPerson(customer)}`,
    `Item code: ${codeOf(d)}`,
    `Flip name: ${cleanName(d.n1)} / ${cleanName(d.n2)}`,
    `See it: ${linkOf(d)}`,
  ].join("\n");
}
export const printHref = (d: Design, customer: string) => waHref(printText(d, customer));

// The details the studio reads on the job (the studio app adds the measured size of the STL itself).
function detailLines(d: Design, est: Est | null, padCount: number): string[] {
  const f = fontName(d.f);
  return [
    `Font: ${f.label} (${f.note}), letters ${d.h} mm tall, ${d.s} spacing`,
    padCount ? `Symbols (in order): ${d.y.slice(0, padCount).map((y) => symbolOf(y).label).join(", ")}` : "",
    `Colours (stand, then letters from low to top): ${SLOTS.map((s, i) => `${s.label} ${fil(d.c[i]).name}`).join(", ")}`,
    est ? `Size: ${est.size}. Colour changes at ${est.changeAt.map((v) => v.toFixed(1)).join(", ")} mm above the plate.` : "",
    est ? `Guess (not a slice): about ${Math.round(est.grams)} g, ${hoursText(est.hours)}${est.bridges ? `; ${est.bridges} small support post(s) were added to hold loose bits, check before printing` : ""}.` : "",
    d.r || d.o ? `For: ${[RECIPIENTS.find((x) => x.id === d.r)?.label, OCCASIONS.find((x) => x.id === d.o)?.label].filter(Boolean).join(", ")}` : "",
    `Price shown to the customer: ${priceOf(d)}`,
  ].filter(Boolean);
}

export type Sent = { ok: true; code: string; jobNo: number | null } | { ok: false; error: string; soft?: boolean };
const SOFT = "We could not reach our system just now, but your WhatsApp message to Z2H has your name, item code and design link, so we can still print it.";

async function post(path: string, body: unknown): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const r = await fetch(`${OPS_URL}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  let json: Record<string, unknown> = {};
  try { json = (await r.json()) as Record<string, unknown>; } catch { /* not JSON */ }
  return { ok: r.ok, status: r.status, json };
}

function put(url: string, buf: ArrayBuffer) {
  return new Promise<void>((resolve, reject) => {
    const x = new XMLHttpRequest();
    x.open("PUT", url);
    x.setRequestHeader("content-type", "application/octet-stream");
    x.setRequestHeader("x-upsert", "false");
    x.onload = () => (x.status >= 200 && x.status < 300 ? resolve() : reject(new Error("upload " + x.status)));
    x.onerror = () => reject(new Error("network"));
    x.send(buf);
  });
}

// Sends the design to the studio app: asks where to put the file, uploads it, and opens the job.
export async function sendToStudio(a: { d: Design; name: string; whatsapp: string; stl: ArrayBuffer; est: Est | null; padCount: number; consent: boolean; hp: string }): Promise<Sent> {
  const code = codeOf(a.d);
  const design = { n1: cleanName(a.d.n1), n2: cleanName(a.d.n2), f: a.d.f, h: a.d.h, s: a.d.s, y: a.d.y.slice(0, a.padCount), c: a.d.c, m: a.d.m, r: a.d.r, o: a.d.o };
  try {
    const s = await post("/api/workshop/start", {
      name: cleanPerson(a.name), whatsapp: a.whatsapp.trim(), code, consent: a.consent, hp: a.hp, fileSize: a.stl.byteLength, design,
    });
    if (s.json.already) return { ok: true, code, jobNo: typeof s.json.jobNo === "number" ? s.json.jobNo : null };
    if (!s.ok || !s.json.ok) {
      const msg = typeof s.json.error === "string" ? s.json.error : SOFT;
      return { ok: false, error: msg, soft: s.status >= 500 || s.json.off === true };
    }
    await put(String(s.json.uploadUrl), a.stl);
    const f = await post("/api/workshop/finish", { id: s.json.id, key: s.json.key, lines: detailLines(a.d, a.est, a.padCount), link: linkOf(a.d) });
    if (!f.ok || !f.json.ok) return { ok: false, error: typeof f.json.error === "string" ? f.json.error : SOFT, soft: true };
    return { ok: true, code, jobNo: typeof f.json.jobNo === "number" ? f.json.jobNo : null };
  } catch {
    return { ok: false, error: SOFT, soft: true };
  }
}
