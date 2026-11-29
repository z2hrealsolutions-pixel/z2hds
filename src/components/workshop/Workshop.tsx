"use client";
// Ziya's Workshop: a short game in which the visitor designs a real, printable gift.
// Each level sets one part of the order; the game's limits are the printer's real limits.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Host, { type Line } from "./Host";
import { FILAMENTS, OCCASIONS, PALETTES, RECIPIENTS, SLOTS, STEPS, STEP_LABEL, fil } from "./config";
import { codeOf, decode, draft, linkOf, newDesign, priceOf, removeFromShelf, saveDraft, saveToShelf, shelf, timingOf, waText, type Design, type ShelfItem } from "./design";
import { makeLetters, scriptOf, type LetterResult } from "./letters";
import { contrast, drawFlat } from "./flat";
import type { GiftScene } from "./scene";
import type { Expr } from "../ziya/pose";
import { waHref, waIsLive } from "@/lib/site";

type Step = "intro" | "brief" | "ams" | "forge" | "print" | "polish" | "reveal" | "quick";
const stepIndex = (s: Step) => (s === "brief" ? 0 : s === "ams" ? 1 : s === "forge" ? 2 : s === "print" || s === "polish" ? 3 : s === "reveal" ? 4 : -1);
const DEFAULT_NAME: Record<string, string> = { amma: "Amma", thaththa: "Thaththa" };

function weakDevice() {
  try {
    const n = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string }; deviceMemory?: number };
    if (localStorage.getItem("z2h-ziya") === "lite") return true;
    if (n.connection?.saveData || /2g/.test(n.connection?.effectiveType || "")) return true;
    if ((n.deviceMemory ?? 8) <= 2) return true;
    const c = document.createElement("canvas"); return !(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return true; }
}

export default function Workshop() {
  const [step, setStep] = useState<Step>("intro");
  const [d, setD] = useState<Design>(newDesign);
  const [viewOnly, setViewOnly] = useState(false);
  const [line, setLine] = useState<Line>({ text: "Welcome to my workshop! Let's make a gift together.", clip: "hopHappy", key: 0 });
  const say = useCallback((text: string, clip?: string, expr?: Expr) => setLine((l) => ({ text, clip, expr, key: l.key + 1 })), []);
  const [tier, setTier] = useState<"3d" | "2d" | "loading">("loading");
  const [info, setInfo] = useState<LetterResult | null>(null);
  const [layer, setLayer] = useState({ layer: 0, layers: 0, done: false });
  const [selSlot, setSelSlot] = useState(0);
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [resume, setResume] = useState<{ d: Design; step: string } | null>(null);
  const [toast, setToast] = useState("");
  const coloursTouched = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), flatRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<GiftScene | null>(null);
  const reduce = useRef(false);

  const displayName = d.n.trim() || DEFAULT_NAME[d.r] || "Your name";
  const colours = useMemo(() => d.c.map((id) => ({ hex: fil(id).hex, silk: fil(id).silk })), [d.c]);
  const nameContrast = contrast(colours[1].hex, colours[0].hex), faceContrast = contrast(colours[0].hex, colours[3].hex);

  // ---- start: shared link, saved draft, and which view to use
  useEffect(() => {
    reduce.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setItems(shelf());
    const q = new URLSearchParams(location.search).get("d"); const shared = q ? decode(q) : null;
    if (shared) { setD(shared); setViewOnly(true); setStep("reveal"); setLine({ text: "Someone made this in my workshop! Want one like it?", clip: "wow", key: 1 }); }
    else { const dr = draft(); if (dr && dr.d && (dr.d.r || dr.d.n)) setResume(dr); }
    let dead = false;
    if (weakDevice()) { setTier("2d"); return; }
    (async () => {
      try {
        const [{ createGiftScene }, { loadModel }] = await Promise.all([import("./scene"), import("../ziya/model")]);
        const model = await loadModel("/ziya/ziya.zm.gz").catch(() => null);
        if (dead || !canvasRef.current) return;
        sceneRef.current = createGiftScene(canvasRef.current, model); setTier("3d");
      } catch { if (!dead) setTier("2d"); }
    })();
    return () => { dead = true; sceneRef.current?.dispose(); sceneRef.current = null; };
  }, []);

  // ---- keep the 3D (or flat) view in step with the design
  useEffect(() => { sceneRef.current?.setColours(colours); }, [colours, tier]);
  useEffect(() => {
    let on = true; const t = setTimeout(async () => {
      const r = await makeLetters(displayName, d.l, d.b); if (!on) return;
      setInfo(r); sceneRef.current?.setLetters(r, step === "forge");
    }, 180);
    return () => { on = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [displayName, d.l, d.b, tier]);
  const redrawFlat = useCallback((p: number | null = null) => { if (tier === "2d" && flatRef.current) drawFlat(flatRef.current, { ...d, n: displayName }, p); }, [tier, d, displayName]);
  useEffect(() => { if (step !== "print") redrawFlat(null); }, [redrawFlat, step]);
  useEffect(() => {
    const el = stageRef.current; if (!el) return;
    const ro = new ResizeObserver(() => { sceneRef.current?.resize(); if (step !== "print") redrawFlat(null); }); ro.observe(el); return () => ro.disconnect();
  }, [redrawFlat, step]);
  useEffect(() => { sceneRef.current?.setMode(step === "print" ? "print" : step === "reveal" ? "reveal" : "build"); }, [step, tier]);
  useEffect(() => { if (!viewOnly && step !== "intro" && step !== "quick") saveDraft(d, step); }, [d, step, viewOnly]);
  useEffect(() => { document.querySelectorAll(".ws-ghost").forEach((g) => g.remove()); }, [step]);
  useEffect(() => { stageRef.current?.scrollIntoView?.({ block: "nearest", behavior: reduce.current ? "auto" : "smooth" }); }, [step]);

  const go = (s: Step) => {
    setStep(s);
    if (s === "brief") say("Who are we surprising?", "curious");
    if (s === "ams") say("Load 4 spools. My printer holds 4, so 4 colours is the most for one print.", "lookAround");
    if (s === "forge") say("Type the name. I can do English, සිංහල and தமிழ்!", "hopHappy");
    if (s === "quick") say("In a hurry? No problem. Pick quickly and I'll show you the gift.");
  };

  // ---- level 1: the brief
  const pickRecipient = (id: string) => {
    const r = RECIPIENTS.find((x) => x.id === id)!;
    setD((o) => ({ ...o, r: id, n: o.n || DEFAULT_NAME[id] || "", c: coloursTouched.current ? o.c : (PALETTES.find((p) => p.id === r.palette)!.c.slice() as Design["c"]) }));
    say(r.line, "wow");
  };
  const pickOccasion = (id: string) => {
    const o = OCCASIONS.find((x) => x.id === id)!; const tm = timingOf(id);
    setD((x) => ({ ...x, o: id, c: coloursTouched.current || !o.palette ? x.c : (PALETTES.find((p) => p.id === o.palette)!.c.slice() as Design["c"]) }));
    say(`${o.line} ${tm.text}`, tm.late ? "worried" : "cheer", tm.late ? "worried" : undefined);
  };

  // ---- level 2: load the AMS
  const lastMood = useRef("");
  const loadSpool = (slot: number, id: string) => {
    coloursTouched.current = true;
    setD((o) => { const c = o.c.slice() as Design["c"]; c[slot] = id; return { ...o, c }; });
    setSelSlot((slot + 1) % 4);
    try { navigator.vibrate?.(12); } catch { /* not supported */ }
  };
  useEffect(() => {
    if (step !== "ams") return;
    const mood = nameContrast < 2.2 ? "name" : faceContrast < 1.7 ? "face" : nameContrast >= 3.2 ? "good" : "ok";
    if (mood === lastMood.current) return; const first = lastMood.current === ""; lastMood.current = mood; if (first) return;
    if (mood === "name") say("Hmm, the name is hard to read on that colour. Try a lighter or darker one.", "worried", "worried");
    else if (mood === "face") say("Oh no, my face disappears with those two colours! Pick Stand and Details that differ more.", "worried", "worried");
    else if (mood === "good") say("Lovely colours! The name really stands out.", "cheer");
  }, [step, nameContrast, faceContrast, say]);

  // drag a spool onto a slot (tap works too)
  const drag = useRef<{ id: string; ghost: HTMLElement } | null>(null);
  const onSpoolDown = (e: React.PointerEvent, id: string) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const g = document.createElement("div"); g.className = "ws-ghost"; g.style.background = fil(id).hex; document.body.appendChild(g);
    g.style.transform = `translate(${e.clientX - 22}px,${e.clientY - 22}px)`; drag.current = { id, ghost: g };
    const move = (ev: PointerEvent) => { if (drag.current) drag.current.ghost.style.transform = `translate(${ev.clientX - 22}px,${ev.clientY - 22}px)`; };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const dd = drag.current; drag.current = null; dd?.ghost.remove(); if (!dd) return;
      const target = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest("[data-slot]") as HTMLElement | null;
      if (target) loadSpool(Number(target.dataset.slot), dd.id);
      else if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 8) loadSpool(selSlot, dd.id);    // a tap
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };

  // ---- level 3: name forge feedback
  const lastForge = useRef("");
  useEffect(() => {
    if (step !== "forge" || !info) return;
    const k = info.tooLong ? "long" : info.thinParts > 0 ? "thin" : d.n.trim() ? "ok" : "empty";
    if (k === lastForge.current) return; lastForge.current = k;
    if (k === "long") say("That name is too long for the plate. Try a shorter one.", "worried", "worried");
    else if (k === "thin") say(d.b ? "A few strokes are still thin. That's fine, we'll check them before printing." : "Some strokes are too thin to print well. Tap 'Make bolder'.", "worried", "worried");
    else if (k === "ok") say(`${scriptOf(d.n) === "sinhala" ? "ලස්සනයි!" : scriptOf(d.n) === "tamil" ? "அருமை!" : "Looks great!"} The letters are strong enough to print.`, "hopHappy");
  }, [step, info, d.n, d.b, say]);

  // ---- level 4: print run
  useEffect(() => {
    if (step !== "print") return;
    say("Printing! A real print takes a few hours. I sped this one up for you.", "lookAround");
    let raf = 0; const t0 = performance.now(); const dur = reduce.current ? 10 : 7200;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur); const ease = p < 0.08 ? p * 0.6 : p;
      const r = sceneRef.current?.setPrint(ease); if (tier === "2d") redrawFlat(ease);
      const layers = r?.layers || 240; setLayer({ layer: r?.layer || Math.round(ease * layers), layers, done: p >= 1 });
      if (p < 1) raf = requestAnimationFrame(tick); else say("Done! Let's take it off the plate.", "cheer");
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const skipPrint = () => { sceneRef.current?.setPrint(1); setLayer((l) => ({ ...l, layer: l.layers, done: true })); setStep("polish"); };

  // ---- level 5: reveal, share, save, order
  const snapshot = useCallback((w: number, h: number) => {
    if (tier === "3d" && sceneRef.current) return sceneRef.current.snapshot(w, h);
    const c = document.createElement("canvas"); c.width = w; c.height = h; drawFlat(c, { ...d, n: displayName }, null, { w, h }); return c.toDataURL("image/png");
  }, [tier, d, displayName]);
  const thumb = async () => {
    const img = await loadImg(snapshot(480, 360)); const c = document.createElement("canvas"); c.width = 240; c.height = 180; const x = c.getContext("2d")!;
    x.fillStyle = "#EEF2FB"; x.fillRect(0, 0, 240, 180); x.drawImage(img, 0, 0, 240, 180); return c.toDataURL("image/jpeg", 0.72);
  };
  const save = async (quiet = false) => { const code = saveToShelf({ ...d, n: displayName }, await thumb()); setItems(shelf()); if (!quiet) flash(`Saved to your Shelf (${code})`); };
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2600); };
  const share = async () => {
    const blob = await shareCard({ ...d, n: displayName }, snapshot(1000, 760)); if (!blob) return;
    const file = new File([blob], `ziya-workshop-${codeOf(d)}.png`, { type: "image/png" });
    const text = `I made this gift in Ziya's Workshop at Z2H Design Studio! ${linkOf({ ...d, n: displayName })}`;
    const nav = navigator as Navigator & { canShare?: (x: unknown) => boolean };
    if (nav.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text }); return; } catch { /* cancelled */ return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    flash("Picture saved. Share it on WhatsApp or Instagram!");
  };
  const orderHref = waHref(waText({ ...d, n: displayName }));
  const waProps = waIsLive() ? { target: "_blank", rel: "noopener" } : {};

  useEffect(() => { if (step === "reveal" && !viewOnly) say("Ta-da! You made this. It's ready to send to the studio.", "cheer"); }, [step, viewOnly, say]);

  const restart = () => { saveDraft(null); coloursTouched.current = false; lastMood.current = ""; lastForge.current = ""; setViewOnly(false); setD(newDesign()); history.replaceState(null, "", "/workshop"); go("brief"); };
  const remix = (x: Design) => { setViewOnly(false); setD(x); coloursTouched.current = true; history.replaceState(null, "", "/workshop"); setShelfOpen(false); go("ams"); };

  // ---- render
  const idx = stepIndex(step); const tm = d.o ? timingOf(d.o) : null;
  const canNext = step === "brief" ? !!(d.r && d.o) : step === "forge" ? !!(d.n.trim() && info && !info.tooLong && (info.thinParts === 0 || d.b)) : true;

  return (
    <div className={`ws ws-${step}`}>
      <div className="ws-bar">
        <Dial idx={idx} />
        <div className="ws-title"><b>Ziya&apos;s Workshop</b><span>{idx >= 0 ? `Level ${idx + 1} of 5 · ${STEP_LABEL[STEPS[idx as 0 | 1 | 2 | 3 | 4]]}` : step === "quick" ? "Quick mode" : "Make a gift in 5 short levels"}</span></div>
        <button className="ws-shelf-btn" onClick={() => { setItems(shelf()); setShelfOpen(true); }}>My Shelf{items.length ? ` (${items.length})` : ""}</button>
      </div>

      <div className="ws-main">
        <div className="ws-stage" ref={stageRef}>
          <canvas ref={canvasRef} className="ws-canvas" style={{ display: tier === "2d" ? "none" : "block" }} aria-label={`3D preview of a name plate that says ${displayName}, with a mini Ziya`} />
          {tier === "2d" && <canvas ref={flatRef} className="ws-canvas" aria-label={`Preview of a name plate that says ${displayName}, with a mini Ziya`} />}
          {tier === "loading" && <div className="ws-loading">Warming up the printer…</div>}
          {step === "print" && <div className="ws-hud"><b>Layer {layer.layer} of {layer.layers}</b><span>{layer.done ? "Finished" : "Printing…"}</span></div>}
          {step === "polish" && <Polish onDone={() => { go("reveal"); }} say={say} />}
          {step === "reveal" && !reduce.current && <Confetti key={line.key} />}
          {(step === "ams" || step === "brief" || step === "forge" || step === "reveal") && tier === "3d" && <div className="ws-tip">Drag to turn it</div>}
          <Host line={line} />
        </div>

        <div className="ws-panel">
          {step === "intro" && (
            <div className="ws-intro">
              <span className="eyebrow">New · a game that makes a real gift</span>
              <h2>Make a gift with Ziya</h2>
              <p className="muted">Design a name plate with a mini Ziya for someone special. Pick the colours, forge the name, watch it print, then send it to the studio. About 3 minutes.</p>
              <div className="ws-actions">
                <button className="btn btn-primary" onClick={() => go("brief")}>Start the game</button>
                {resume && <button className="btn btn-ghost" onClick={() => { setD(resume.d); coloursTouched.current = true; go((["brief", "ams", "forge"].includes(resume.step) ? resume.step : "forge") as Step); }}>Continue your design</button>}
                <button className="btn btn-text" onClick={() => go("quick")}>In a hurry? Quick mode</button>
              </div>
              <ul className="ws-rules">
                <li><b>Real rules.</b> The game uses the printer&apos;s real limits, so what you make, we can print.</li>
                <li><b>No sign-up.</b> Your designs stay on this phone or computer until you send one to us.</li>
              </ul>
            </div>
          )}

          {step === "brief" && (
            <div>
              <h3 className="ws-h">Who is it for?</h3>
              <div className="ws-cards">{RECIPIENTS.map((r) => <button key={r.id} className="ws-card" aria-pressed={d.r === r.id} onClick={() => pickRecipient(r.id)}><span className="ic">{r.icon}</span>{r.label}</button>)}</div>
              <h3 className="ws-h">What&apos;s the occasion?</h3>
              <div className="ws-cards">{OCCASIONS.map((o) => <button key={o.id} className="ws-card" aria-pressed={d.o === o.id} onClick={() => pickOccasion(o.id)}><span className="ic">{o.icon}</span>{o.label}</button>)}</div>
              {tm && <p className={`ws-note ${tm.late ? "warn" : ""}`}>{tm.text}</p>}
            </div>
          )}

          {step === "ams" && (
            <div>
              <h3 className="ws-h">Load the AMS</h3>
              <p className="ws-sub">Tap a slot, then a spool. Or drag a spool onto a slot.</p>
              <div className="ws-slots">
                {SLOTS.map((s, i) => (
                  <button key={s.id} data-slot={i} className={`ws-slot ${selSlot === i ? "sel" : ""}`} onClick={() => setSelSlot(i)} aria-label={`Slot ${i + 1}, ${s.label}: ${fil(d.c[i]).name}. ${s.hint}`}>
                    <span key={d.c[i]} className="spool" style={{ background: fil(d.c[i]).hex }}><i /></span>
                    <b>{i + 1}. {s.label}</b><small>{fil(d.c[i]).name}</small>
                  </button>
                ))}
              </div>
              <p className="ws-hint">{SLOTS[selSlot].hint}</p>
              <div className="ws-rack">
                {FILAMENTS.map((f) => <button key={f.id} className={`ws-spool ${f.silk ? "silk" : ""}`} style={{ background: f.hex }} title={f.name} aria-label={`Load ${f.name} into slot ${selSlot + 1}`} onPointerDown={(e) => onSpoolDown(e, f.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loadSpool(selSlot, f.id); } }} />)}
              </div>
              <div className="ws-meters">
                <Meter label="Name stands out" v={Math.min(1, (nameContrast - 1) / 4)} />
                <Meter label="Ziya's face shows" v={Math.min(1, (faceContrast - 1) / 4)} />
              </div>
              <div className="ws-palettes"><span>Ready-made:</span>{PALETTES.map((p) => <button key={p.id} className="ws-pal" onClick={() => { coloursTouched.current = true; setD((o) => ({ ...o, c: p.c.slice() as Design["c"] })); say(`${p.name}! Nice pick.`, "hopHappy"); }}>{p.c.map((c) => <i key={c} style={{ background: fil(c).hex }} />)}{p.name}</button>)}</div>
            </div>
          )}

          {step === "forge" && (
            <div>
              <h3 className="ws-h">Name forge</h3>
              <label className="ws-field"><span>Name on the plate</span>
                <input value={d.n} maxLength={16} placeholder="Type a name" onChange={(e) => setD((o) => ({ ...o, n: e.target.value }))} autoFocus lang="si" />
              </label>
              <div className="ws-row">
                <div className="ws-seg" role="group" aria-label="Lettering">
                  <button aria-pressed={d.l === "friendly"} onClick={() => setD((o) => ({ ...o, l: "friendly" }))} style={{ fontFamily: '"Baloo 2"' }}>Friendly</button>
                  <button aria-pressed={d.l === "bold"} onClick={() => setD((o) => ({ ...o, l: "bold" }))} style={{ fontFamily: '"Big Shoulders Display"', fontWeight: 800 }}>BOLD</button>
                </div>
                <button className={`ws-toggle ${d.b ? "on" : ""}`} aria-pressed={d.b} onClick={() => setD((o) => ({ ...o, b: !o.b }))}>Make bolder</button>
              </div>
              {d.n && <p className="ws-chips"><span className="chip">{({ latin: "English", sinhala: "සිංහල", tamil: "தமிழ்", mixed: "Mixed scripts" } as const)[scriptOf(d.n)]}</span>{info && <span className="chip">Plate about {Math.round((info.w + 50) / 10)} × {Math.round((info.h + 15) / 10)} cm</span>}</p>}
              {info && info.thinParts > 0 && <p className="ws-note warn">{info.thinParts} thin {info.thinParts === 1 ? "stroke" : "strokes"} found. {d.b ? "We will check it before printing." : "Tap 'Make bolder' to fix it."}</p>}
              {info?.tooLong && <p className="ws-note warn">Too long for the plate. Use 16 letters or fewer, or a shorter name.</p>}
            </div>
          )}

          {(step === "print" || step === "polish") && (
            <div>
              <h3 className="ws-h">{step === "print" ? "Print run" : "Clean and polish"}</h3>
              <p className="ws-sub">{step === "print" ? "Layer by layer, from the plate up. All 4 colours in one print." : "Swipe over the gift to clear the dust and the little strings."}</p>
              <div className="ws-progress"><i style={{ width: `${(layer.layer / Math.max(1, layer.layers)) * 100}%` }} /></div>
            </div>
          )}

          {step === "reveal" && (
            <div className="ws-reveal">
              {viewOnly && <p className="ws-note">Someone shared this design with you.</p>}
              <h3 className="ws-h">{viewOnly ? `“${displayName}” name plate` : "You made this!"}</h3>
              <div className="ws-sum">
                <div><span>Name</span><b>{displayName}</b></div>
                <div><span>Colours</span><b className="sw">{d.c.map((c, i) => <i key={i} title={fil(c).name} style={{ background: fil(c).hex }} />)}</b></div>
                <div><span>Price</span><b>{priceOf(d)}</b></div>
                {tm && <div><span>When</span><b>{tm.text}</b></div>}
              </div>
              {!viewOnly && (
                <label className="ws-field"><span>Card message (optional)</span>
                  <input value={d.m} maxLength={120} placeholder="Add a message for the gift card" onChange={(e) => setD((o) => ({ ...o, m: e.target.value }))} />
                </label>
              )}
              {!viewOnly && d.r && <div className="ws-suggest">{RECIPIENTS.find((r) => r.id === d.r)!.messages.map((m) => <button key={m} onClick={() => setD((o) => ({ ...o, m }))}>{m}</button>)}</div>}
              <div className="ws-actions">
                <a className="btn btn-primary" href={orderHref} {...waProps} onClick={() => { void save(true); }}>Send to Z2H on WhatsApp</a>
                {viewOnly ? <button className="btn btn-ghost" onClick={() => remix(d)}>Remix this design</button> : <button className="btn btn-ghost" onClick={share}>Share “I made this”</button>}
              </div>
              <div className="ws-actions small">
                {!viewOnly && <button className="btn btn-text" onClick={() => save()}>Save to my Shelf</button>}
                {!viewOnly && <button className="btn btn-text" onClick={() => go("ams")}>Change something</button>}
                <button className="btn btn-text" onClick={restart}>Make another</button>
              </div>
              <p className="ws-fine">Code {codeOf({ ...d, n: displayName })}. The price is a guide; we confirm the final price on WhatsApp before you pay.</p>
            </div>
          )}

          {step === "quick" && (
            <QuickForm d={d} setD={setD} onDone={() => { setStep("reveal"); }} />
          )}

          {idx >= 0 && idx < 3 && (
            <div className="ws-nav">
              <button className="btn btn-text" onClick={() => go(idx === 0 ? "intro" : (["brief", "ams"] as Step[])[idx - 1])}>Back</button>
              <button className="btn btn-primary" disabled={!canNext} onClick={() => { if (idx === 0) go("ams"); else if (idx === 1) go("forge"); else { setLayer({ layer: 0, layers: 0, done: false }); go("print"); } }}>{idx === 2 ? "Print it!" : "Next"}</button>
            </div>
          )}
          {step === "print" && (
            <div className="ws-nav">
              <button className="btn btn-text" onClick={skipPrint}>Skip</button>
              <button className="btn btn-primary" disabled={!layer.done} onClick={() => setStep("polish")}>Take it off the plate</button>
            </div>
          )}
        </div>
      </div>

      {shelfOpen && (
        <div className="ws-shelf" role="dialog" aria-modal="true" aria-label="My Shelf">
          <div className="ws-shelf-in">
            <div className="ws-shelf-top"><h3>My Shelf</h3><button className="btn btn-text" onClick={() => setShelfOpen(false)}>Close</button></div>
            {items.length === 0 ? <p className="muted">Nothing here yet. Finish a gift and it will wait for you on this shelf.</p> : (
              <div className="ws-shelf-grid">
                {items.map((it) => (
                  <div key={it.code} className="ws-shelf-item">
                    {it.img ? <img src={it.img} alt={`Name plate: ${it.d.n}`} /> : <div className="ph" />}
                    <b>{it.d.n}</b><small>{it.code} · {new Date(it.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</small>
                    <div className="row">
                      <button onClick={() => { setD(it.d); setViewOnly(false); setShelfOpen(false); setStep("reveal"); }}>Open</button>
                      <button onClick={() => remix(it.d)}>Remix</button>
                      <button onClick={() => { removeFromShelf(it.code); setItems(shelf()); }} aria-label={`Remove ${it.d.n}`}>Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {toast && <div className="ws-toast" role="status">{toast}</div>}
    </div>
  );
}

// ---- small pieces
function Dial({ idx }: { idx: number }) {
  // the Z2H hexagon, filling one side per level
  const pts = Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i - Math.PI / 2; return [20 + 16 * Math.cos(a), 20 + 16 * Math.sin(a)]; });
  return (
    <svg className="ws-dial" viewBox="0 0 40 40" aria-hidden="true">
      {pts.map((p, i) => { const q = pts[(i + 1) % 6]; return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} className={i <= idx ? "on" : ""} />; })}
      <text x="20" y="24.5" textAnchor="middle">{idx >= 0 ? idx + 1 : "Z"}</text>
    </svg>
  );
}
function Meter({ label, v }: { label: string; v: number }) {
  const c = v < 0.25 ? "bad" : v < 0.5 ? "mid" : "good";
  return <div className={`ws-meter ${c}`}><span>{label}</span><i><b style={{ width: `${Math.max(6, v * 100)}%` }} /></i></div>;
}
function Confetti() {
  const bits = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.6, s: 0.6 + Math.random() * 0.8, c: ["#1E46DC", "#FF9A1F", "#0E1B40", "#FFD23F"][i % 4], r: Math.random() * 360 })), []);
  return <div className="ws-confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} style={{ left: `${b.l}%`, animationDelay: `${b.d}s`, background: b.c, transform: `scale(${b.s}) rotate(${b.r}deg)` }} />)}</div>;
}

function Polish({ onDone, say }: { onDone: () => void; say: (t: string, c?: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null); const [gone, setGone] = useState(false);
  useEffect(() => {
    const cv = ref.current!; const r = cv.getBoundingClientRect(); const pr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(r.width * pr); cv.height = Math.round(r.height * pr); const x = cv.getContext("2d")!;
    x.fillStyle = "rgba(226,229,236,.80)"; x.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${150 + Math.random() * 60},${150 + Math.random() * 60},${160 + Math.random() * 60},${0.25 + Math.random() * 0.35})`; x.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2 * pr, 2 * pr); }
    x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 1 * pr;
    for (let i = 0; i < 40; i++) { const sx = Math.random() * cv.width, sy = Math.random() * cv.height; x.beginPath(); x.moveTo(sx, sy); x.bezierCurveTo(sx + 20 * pr, sy - 10 * pr, sx + 30 * pr, sy + 14 * pr, sx + (40 + Math.random() * 40) * pr, sy + (Math.random() - 0.5) * 30 * pr); x.stroke(); }
    say("Fresh off the plate! Swipe to clean it up.", "curious");
    let down = false, moves = 0, done = false; let last: [number, number] | null = null;
    const pos = (e: PointerEvent): [number, number] => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * pr, (e.clientY - b.top) * pr]; };
    const wipe = (e: PointerEvent) => {
      if (done) return; const p = pos(e); x.globalCompositeOperation = "destination-out"; x.strokeStyle = "#000"; x.lineCap = "round"; x.lineWidth = 64 * pr;
      x.beginPath(); x.moveTo(...(last || p)); x.lineTo(...p); x.stroke(); last = p; x.globalCompositeOperation = "source-over";
      if (++moves % 8 === 0) {
        const d = x.getImageData(0, 0, cv.width, cv.height).data; let clear = 0, n = 0;
        for (let i = 3; i < d.length; i += 4 * 97) { n++; if (d[i] < 40) clear++; }
        if (clear / n > 0.58) finish();
      }
    };
    const finish = () => { if (done) return; done = true; setGone(true); try { navigator.vibrate?.([10, 40, 18]); } catch { /* */ } setTimeout(onDone, 550); };
    const dn = (e: PointerEvent) => { down = true; last = null; cv.setPointerCapture?.(e.pointerId); wipe(e); };
    const mv = (e: PointerEvent) => { if (down || e.pointerType === "mouse") { if (e.pointerType === "mouse" && !down && e.buttons === 0) { /* hover polishes too on desktop */ } wipe(e); } };
    const upf = () => { down = false; last = null; };
    cv.addEventListener("pointerdown", dn); cv.addEventListener("pointermove", mv); window.addEventListener("pointerup", upf);
    return () => { cv.removeEventListener("pointerdown", dn); cv.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", upf); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <canvas ref={ref} className={`ws-dust ${gone ? "gone" : ""}`} aria-label="Swipe to polish the gift" />
      {!gone && <button className="ws-skip" onClick={() => { setGone(true); setTimeout(onDone, 300); }}>Skip</button>}
    </>
  );
}

function QuickForm({ d, setD, onDone }: { d: Design; setD: React.Dispatch<React.SetStateAction<Design>>; onDone: () => void }) {
  return (
    <div className="ws-quick">
      <h3 className="ws-h">Quick mode</h3>
      <label className="ws-field"><span>For</span><select value={d.r} onChange={(e) => setD((o) => ({ ...o, r: e.target.value, n: o.n || DEFAULT_NAME[e.target.value] || "" }))}><option value="">Choose…</option>{RECIPIENTS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
      <label className="ws-field"><span>Occasion</span><select value={d.o} onChange={(e) => setD((o) => ({ ...o, o: e.target.value }))}><option value="">Choose…</option>{OCCASIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <label className="ws-field"><span>Name on the plate</span><input value={d.n} maxLength={16} placeholder="Type a name" onChange={(e) => setD((o) => ({ ...o, n: e.target.value }))} /></label>
      <div className="ws-palettes"><span>Colours:</span>{PALETTES.map((p) => <button key={p.id} className="ws-pal" aria-pressed={p.c.join() === d.c.join()} onClick={() => setD((o) => ({ ...o, c: p.c.slice() as Design["c"] }))}>{p.c.map((c) => <i key={c} style={{ background: fil(c).hex }} />)}{p.name}</button>)}</div>
      <div className="ws-nav"><span /><button className="btn btn-primary" disabled={!d.n.trim()} onClick={onDone}>Show my gift</button></div>
    </div>
  );
}

// ---- the "I made this" picture for WhatsApp status or Instagram
function loadImg(src: string) { return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function shareCard(d: Design, render: string): Promise<Blob | null> {
  const W = 1080, H = 1350; const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0E1B40"); g.addColorStop(1, "#1E46DC"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,.06)"; for (let i = 0; i < 7; i++) hex(x, 140 + i * 150, 1180 - (i % 2) * 60, 70);
  try { await document.fonts.load('800 80px "Big Shoulders Display"'); } catch { /* */ }
  x.fillStyle = "#FF9A1F"; x.font = '700 34px "Instrument Sans", sans-serif'; x.textAlign = "center"; x.fillText("ZIYA'S WORKSHOP", W / 2, 120);
  x.fillStyle = "#fff"; x.font = '800 96px "Big Shoulders Display", sans-serif'; x.fillText("I MADE THIS!", W / 2, 220);
  x.fillStyle = "rgba(255,255,255,.1)"; roundRect(x, 70, 280, W - 140, 760, 40); x.fill();
  try { const img = await loadImg(render); x.drawImage(img, 90, 300, W - 180, (W - 180) * 0.76); } catch { /* */ }
  const r = RECIPIENTS.find((y) => y.id === d.r), o = OCCASIONS.find((y) => y.id === d.o);
  x.fillStyle = "#fff"; x.font = '600 40px "Instrument Sans", sans-serif'; x.fillText([r ? `For ${r.label}` : "", o ? o.label : ""].filter(Boolean).join(" · ") || "A gift made by me", W / 2, 1110);
  try { const m = await loadImg("/z2h-mark.png"); x.drawImage(m, W / 2 - 250, 1180, 50, 60); } catch { /* */ }
  x.textAlign = "left"; x.font = '800 44px "Big Shoulders Display", sans-serif'; x.fillText("Z2H DESIGN STUDIO", W / 2 - 185, 1225);
  x.textAlign = "center"; x.fillStyle = "rgba(255,255,255,.75)"; x.font = '500 30px "Instrument Sans", sans-serif'; x.fillText("Make yours: z2hdesignstudio.com/workshop", W / 2, 1295);
  return new Promise((res) => c.toBlob((b) => res(b), "image/png"));
}
function hex(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) { x.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a); if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath(); x.fill(); }
function roundRect(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
