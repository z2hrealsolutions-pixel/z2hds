"use client";
// Ziya's Workshop: a short game in which the visitor designs a real, printable gift: a flip name.
// A flip name is one block that shows one name from the front and a different name when you turn it.
// Each level sets one part of the order; the game's limits are the printer's real limits.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Host, { type Line } from "./Host";
import { FILAMENTS, OCCASIONS, PALETTES, RECIPIENTS, RULES, SLOTS, STEPS, STEP_LABEL, fil } from "./config";
import { codeOf, decode, draft, hoursText, linkOf, newDesign, priceOf, removeFromShelf, saveDraft, saveToShelf, shelf, timingOf, waText, withNames, type Design, type Est, type ShelfItem } from "./design";
import { makeFlip, type FlipInfo } from "./flipText";
import { stlBlob } from "./flip";
import { scriptOf } from "./letters";
import { colourGap, drawFlat } from "./flat";
import type { FlipScene } from "./flipScene";
import type { Expr } from "../ziya/pose";
import { waHref, waIsLive } from "@/lib/site";

type Step = "intro" | "brief" | "forge" | "ams" | "print" | "polish" | "reveal" | "quick";
const stepIndex = (s: Step) => (s === "brief" ? 0 : s === "forge" ? 1 : s === "ams" ? 2 : s === "print" || s === "polish" ? 3 : s === "reveal" ? 4 : -1);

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
  const [line, setLine] = useState<Line>({ text: "Welcome to my workshop! Let's make a flip name together.", clip: "hopHappy", key: 0 });
  const say = useCallback((text: string, clip?: string, expr?: Expr) => setLine((l) => ({ text, clip, expr, key: l.key + 1 })), []);
  const [tier, setTier] = useState<"3d" | "2d" | "loading">("loading");
  const [info, setInfo] = useState<FlipInfo | null>(null);
  const [viewN, setViewN] = useState<0 | 1>(0);
  const [layer, setLayer] = useState({ layer: 0, layers: 0, done: false });
  const [selSlot, setSelSlot] = useState(0);
  const [items, setItems] = useState<ShelfItem[]>([]);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [resume, setResume] = useState<{ d: Design; step: string } | null>(null);
  const [toast, setToast] = useState("");
  const [fixing, setFixing] = useState(false);
  const [failedFix, setFailedFix] = useState(false);   // the automatic fix could not join the loose parts
  const [studioFix, setStudioFix] = useState(false);   // the visitor chose to let the studio add the small bridges
  const designKey = JSON.stringify([d.n1, d.n2, d.l, d.u, d.x, d.j]);
  useEffect(() => { setFailedFix(false); setStudioFix(false); }, [designKey]);
  const coloursTouched = useRef(false), demoed = useRef(false);
  const stageRef = useRef<HTMLDivElement>(null), canvasRef = useRef<HTMLCanvasElement>(null), flatRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<FlipScene | null>(null);
  const reduce = useRef(false);

  const dd = useMemo(() => withNames(d), [d]);                       // what the picture shows (placeholders until names are typed)
  const colours = useMemo(() => d.c.map((id) => ({ hex: fil(id).hex, silk: fil(id).silk })), [d.c]);
  const standContrast = colourGap(colours[1].hex, colours[0].hex);
  const stepContrast = useMemo(() => { let m = Infinity; for (const [a, b] of [[1, 2], [2, 3]]) if (d.c[a] !== d.c[b]) m = Math.min(m, colourGap(colours[a].hex, colours[b].hex)); return m; }, [d.c, colours]);
  const est: Est | null = useMemo(() => info ? { size: `${(info.model.footW / 10).toFixed(1)} x ${(info.model.footD / 10).toFixed(1)} x ${(info.model.hTotal / 10).toFixed(1)} cm`, grams: info.model.stats.grams, hours: info.model.stats.hours, changeAt: info.model.changeAt, floating: info.model.stats.floating, overhang: info.model.stats.overhangMm2 } : null, [info]);

  // ---- start: shared link, saved draft, and which view to use
  useEffect(() => {
    reduce.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    setItems(shelf());
    const q = new URLSearchParams(location.search).get("d"); const shared = q ? decode(q) : null;
    if (shared) { setD(shared); setViewOnly(true); setStep("reveal"); setLine({ text: "Someone made this in my workshop! Want one like it?", clip: "wow", key: 1 }); }
    else { const dr = draft(); if (dr && dr.d && (dr.d.r || dr.d.n1 || dr.d.n2)) setResume(dr); }
    let dead = false;
    if (weakDevice()) { setTier("2d"); return; }
    (async () => {
      try {
        const { createFlipScene } = await import("./flipScene");
        if (dead || !canvasRef.current) return;
        sceneRef.current = createFlipScene(canvasRef.current, (v) => setViewN(v)); setTier("3d");
      } catch { if (!dead) setTier("2d"); }
    })();
    return () => { dead = true; sceneRef.current?.dispose(); sceneRef.current = null; };
  }, []);

  // ---- keep the 3D (or flat) view in step with the design
  useEffect(() => {
    let on = true; const t = setTimeout(async () => { const r = await makeFlip(dd); if (on) setInfo(r); }, 180);
    return () => { on = false; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dd.n1, dd.n2, d.l, d.u, d.x, d.j]);
  useEffect(() => { if (process.env.NODE_ENV !== "production") (window as unknown as { __flip?: FlipInfo | null }).__flip = info; }, [info]);
  useEffect(() => { if (info && tier === "3d") sceneRef.current?.setModel(info.model, step === "forge"); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [info, tier]);
  useEffect(() => { sceneRef.current?.setColours(colours); }, [colours, tier]);
  const redrawFlat = useCallback((p: number | null = null) => { if (tier === "2d" && flatRef.current) drawFlat(flatRef.current, dd, p); }, [tier, dd]);
  useEffect(() => { if (step !== "print") redrawFlat(null); }, [redrawFlat, step, info]);
  useEffect(() => {
    const el = stageRef.current; if (!el) return;
    const ro = new ResizeObserver(() => { sceneRef.current?.resize(); if (step !== "print") redrawFlat(null); }); ro.observe(el); return () => ro.disconnect();
  }, [redrawFlat, step]);
  useEffect(() => { sceneRef.current?.setMode(step === "print" ? "print" : step === "reveal" || step === "intro" ? "reveal" : "build"); }, [step, tier]);
  useEffect(() => { if (!viewOnly && step !== "intro" && step !== "quick") saveDraft(d, step); }, [d, step, viewOnly]);
  useEffect(() => { document.querySelectorAll(".ws-ghost").forEach((g) => g.remove()); }, [step]);
  useEffect(() => { if (step !== "intro") stageRef.current?.scrollIntoView?.({ block: "nearest", behavior: reduce.current ? "auto" : "smooth" }); }, [step]);

  const go = (s: Step) => {
    setStep(s);
    if (s === "brief") say("Who are we surprising?", "curious");
    if (s === "forge") say("Two names, one block! Type the first name, then the one that shows when you turn it.", "hopHappy");
    if (s === "ams") say("Load 4 spools. The stand gets one, and the letters change colour as they climb.", "lookAround");
    if (s === "quick") say("In a hurry? No problem. Pick quickly and I'll show you the gift.");
  };

  // ---- level 1: the brief
  const pickRecipient = (id: string) => {
    const r = RECIPIENTS.find((x) => x.id === id)!;
    setD((o) => ({ ...o, r: id, n1: o.n1 || r.pair?.[0] || "", n2: o.n2 || r.pair?.[1] || "", c: coloursTouched.current ? o.c : (PALETTES.find((p) => p.id === r.palette)!.c.slice() as Design["c"]) }));
    say(r.line, "wow");
  };
  const pickOccasion = (id: string) => {
    const o = OCCASIONS.find((x) => x.id === id)!; const tm = timingOf(id);
    setD((x) => ({ ...x, o: id, c: coloursTouched.current || !o.palette ? x.c : (PALETTES.find((p) => p.id === o.palette)!.c.slice() as Design["c"]) }));
    say(`${o.line} ${tm.text}`, tm.late ? "worried" : "cheer", tm.late ? "worried" : undefined);
  };

  // ---- level 2: name forge
  const ready = !!(info && d.n1.trim() && d.n2.trim() && !info.tooLong && (info.model.stats.floating === 0 || studioFix) && (info.thinA + info.thinB === 0 || d.x));
  const lastForge = useRef("");
  useEffect(() => {
    if (step !== "forge" || !info) return;
    const both = !!(d.n1.trim() && d.n2.trim());
    const k = !both ? "empty" : info.tooLong ? "long" : info.model.stats.floating ? "float" : info.thinA + info.thinB > 0 && !d.x ? "thin" : "ok";
    if (k === lastForge.current) return; lastForge.current = k;
    if (k === "long") say("Those two names are too long to fit on one block. Try shorter ones.", "worried", "worried");
    else if (k === "float") say("Careful! The red parts would float in mid-air and fall off. Tap 'Make it printable' and I'll try to fix it.", "worried", "worried");
    else if (k === "thin") say("Some strokes are too thin to print well. Tap 'Make bolder'.", "worried", "worried");
    else if (k === "ok") {
      const sc = scriptOf(d.n1) === "sinhala" || scriptOf(d.n2) === "sinhala" ? "ලස්සනයි!" : scriptOf(d.n1) === "tamil" || scriptOf(d.n2) === "tamil" ? "அருமை!" : "Looks great!";
      if (!demoed.current && tier === "3d") { demoed.current = true; say(`${sc} Watch! Turn it and the other name appears.`, "wow"); setTimeout(() => sceneRef.current?.view(1, { auto: true, ms: 1200 }), 900); setTimeout(() => sceneRef.current?.view(0, { auto: true, ms: 1200 }), 3400); }
      else say(`${sc} Both names are strong enough to print.`, "hopHappy");
    }
  }, [step, info, d.n1, d.n2, d.x, say, tier]);
  const swap = () => setD((o) => ({ ...o, n1: o.n2, n2: o.n1 }));
  const useIdea = (w: string) => setD((o) => (!o.n1.trim() ? { ...o, n1: w } : { ...o, n2: w }));
  // "Make it printable": thicken the letters, then close the gaps a little more each time, until nothing floats
  const autofix = async () => {
    setFixing(true);
    const tries: Partial<Design>[] = [{ x: true }, { x: true, j: 1 }, { x: true, j: 2 }, { x: true, j: 2, u: true }];
    for (const p of tries) {
      const cand = { ...d, ...p }; const r = await makeFlip(withNames(cand));
      if (r.model.stats.floating === 0 && !r.tooLong) { setD(cand); setFixing(false); say("Fixed! I thickened the letters and joined the loose bits.", "cheer"); return; }
    }
    setFixing(false); setFailedFix(true); say("I couldn't join those parts myself. Try a slightly different spelling, or let the studio add small bridges for you.", "worried", "worried");
  };

  // ---- level 3: load the AMS
  const lastMood = useRef("");
  const loadSpool = (slot: number, id: string) => {
    coloursTouched.current = true;
    setD((o) => { const c = o.c.slice() as Design["c"]; c[slot] = id; return { ...o, c }; });
    setSelSlot((slot + 1) % 4);
    try { navigator.vibrate?.(12); } catch { /* not supported */ }
  };
  useEffect(() => {
    if (step !== "ams") return;
    const mood = standContrast < 14 ? "stand" : stepContrast < 14 ? "steps" : Number.isFinite(stepContrast) && standContrast >= 30 && stepContrast >= 30 ? "good" : "ok";
    if (mood === lastMood.current) return; const first = lastMood.current === ""; lastMood.current = mood; if (first) return;
    if (mood === "stand") say("Hmm, the low letters melt into the stand. Try colours that differ more.", "worried", "worried");
    else if (mood === "steps") say("Those two colours look almost the same, so the colour change won't show. Pick ones that differ more.", "worried", "worried");
    else if (mood === "good") say("Lovely colours! The steps show nicely as it climbs.", "cheer");
  }, [step, standContrast, stepContrast, say]);

  // drag a spool onto a slot (tap works too)
  const drag = useRef<{ id: string; ghost: HTMLElement } | null>(null);
  const onSpoolDown = (e: React.PointerEvent, id: string) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const g = document.createElement("div"); g.className = "ws-ghost"; g.style.background = fil(id).hex; document.body.appendChild(g);
    g.style.transform = `translate(${e.clientX - 22}px,${e.clientY - 22}px)`; drag.current = { id, ghost: g };
    const move = (ev: PointerEvent) => { if (drag.current) drag.current.ghost.style.transform = `translate(${ev.clientX - 22}px,${ev.clientY - 22}px)`; };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
      const dg = drag.current; drag.current = null; dg?.ghost.remove(); if (!dg) return;
      const target = (document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null)?.closest("[data-slot]") as HTMLElement | null;
      if (target) loadSpool(Number(target.dataset.slot), dg.id);
      else if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 8) loadSpool(selSlot, dg.id);    // a tap
    };
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };

  // ---- level 4: print run
  useEffect(() => {
    if (step !== "print") return;
    say(`Printing! A real print takes ${est ? hoursText(est.hours) : "a few hours"}. I sped this one up for you.`, "lookAround");
    let raf = 0; const t0 = performance.now(); const dur = reduce.current ? 10 : 7200;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / dur); const ease = p < 0.08 ? p * 0.6 : p;
      const r = sceneRef.current?.setPrint(ease); if (tier === "2d") redrawFlat(ease);
      const layers = r?.layers || 150; setLayer({ layer: r?.layer || Math.round(ease * layers), layers, done: p >= 1 });
      if (p < 1) raf = requestAnimationFrame(tick); else say("Done! Let's take it off the plate.", "cheer");
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);
  const skipPrint = () => { sceneRef.current?.setPrint(1); setLayer((l) => ({ ...l, layer: l.layers, done: true })); setStep("polish"); };

  // ---- level 5: reveal, share, save, order
  const snapshot = useCallback((w: number, h: number, v: 0 | 1) => {
    if (tier === "3d" && sceneRef.current) return sceneRef.current.snapshot(w, h, v);
    const c = document.createElement("canvas"); c.width = w; c.height = h; drawFlat(c, dd, null, { w, h }); return c.toDataURL("image/png");
  }, [tier, dd]);
  const thumb = async () => {
    const img = await loadImg(snapshot(480, 360, 0)); const c = document.createElement("canvas"); c.width = 240; c.height = 180; const x = c.getContext("2d")!;
    x.fillStyle = "#EEF2FB"; x.fillRect(0, 0, 240, 180); x.drawImage(img, 0, 0, 240, 180); return c.toDataURL("image/jpeg", 0.72);
  };
  const save = async (quiet = false) => { const code = saveToShelf(dd, await thumb()); setItems(shelf()); if (!quiet) flash(`Saved to your Shelf (${code})`); };
  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(""), 2600); };
  const share = async () => {
    const imgs = tier === "3d" ? [snapshot(1000, 430, 0), snapshot(1000, 430, 1)] : [snapshot(1000, 760, 0)];
    const blob = await shareCard(dd, imgs); if (!blob) return;
    const file = new File([blob], `ziya-workshop-${codeOf(dd)}.png`, { type: "image/png" });
    const text = `I made a flip name in Ziya's Workshop at Z2H Design Studio! ${linkOf(dd)}`;
    const nav = navigator as Navigator & { canShare?: (x: unknown) => boolean };
    if (nav.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text }); return; } catch { /* cancelled */ return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    flash("Picture saved. Share it on WhatsApp or Instagram!");
  };
  const downloadStl = async () => {
    const r = info || await makeFlip(dd); const a = document.createElement("a"); a.href = URL.createObjectURL(stlBlob(r.model)); a.download = `${codeOf(dd)}-flip-name.stl`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const orderHref = waHref(waText(dd, est));
  const waProps = waIsLive() ? { target: "_blank", rel: "noopener" } : {};

  useEffect(() => { if (step === "reveal" && !viewOnly) say("Ta-da! You made this. Turn it to see both names.", "cheer"); }, [step, viewOnly, say]);

  const restart = () => { saveDraft(null); coloursTouched.current = false; lastMood.current = ""; lastForge.current = ""; demoed.current = false; setViewOnly(false); setD(newDesign()); history.replaceState(null, "", "/workshop"); go("brief"); };
  const remix = (x: Design) => { setViewOnly(false); setD(x); coloursTouched.current = true; history.replaceState(null, "", "/workshop"); setShelfOpen(false); go("forge"); };

  // ---- render
  const idx = stepIndex(step); const tm = d.o ? timingOf(d.o) : null; const code = codeOf(dd);
  const canNext = step === "brief" ? !!(d.r && d.o) : step === "forge" ? ready : true;
  const flipLabel = viewN === 0 ? dd.n2 : dd.n1;
  const recip = RECIPIENTS.find((r) => r.id === d.r);
  const scripts = [scriptOf(d.n1), scriptOf(d.n2)];
  const nameLabel = { latin: "English", sinhala: "සිංහල", tamil: "தமிழ்", mixed: "Mixed scripts" } as const;

  return (
    <div className={`ws ws-${step}`}>
      <div className="ws-bar">
        <Dial idx={idx} />
        <div className="ws-title"><b>Ziya&apos;s Workshop</b><span>{idx >= 0 ? `Level ${idx + 1} of 5 · ${STEP_LABEL[STEPS[idx as 0 | 1 | 2 | 3 | 4]]}` : step === "quick" ? "Quick mode" : "Make a flip name in 5 short levels"}</span></div>
        <button className="ws-shelf-btn" onClick={() => { setItems(shelf()); setShelfOpen(true); }}>My Shelf{items.length ? ` (${items.length})` : ""}</button>
      </div>

      <div className="ws-main">
        <div className="ws-stage" ref={stageRef}>
          <canvas ref={canvasRef} className="ws-canvas" style={{ display: tier === "2d" ? "none" : "block" }} aria-label={`3D preview of a flip name: ${dd.n1} from the front and ${dd.n2} when turned`} />
          {tier === "2d" && <canvas ref={flatRef} className="ws-canvas" aria-label={`Preview of a flip name: ${dd.n1} from the front and ${dd.n2} when turned`} />}
          {tier === "loading" && <div className="ws-loading">Warming up the printer…</div>}
          {step === "print" && <div className="ws-hud"><b>Layer {layer.layer} of {layer.layers}</b><span>{layer.done ? "Finished" : "Printing…"}</span></div>}
          {step === "polish" && <Polish onDone={() => { go("reveal"); }} say={say} />}
          {step === "reveal" && !reduce.current && <Confetti key={line.key} />}
          {tier === "3d" && ["intro", "brief", "forge", "ams", "reveal"].includes(step) && <button className="ws-flipbtn" onClick={() => sceneRef.current?.view(viewN === 0 ? 1 : 0)} aria-label={`Turn the block to read ${flipLabel}`}><b>↻ Flip</b><span>to {flipLabel}</span></button>}
          {tier === "3d" && ["brief", "forge", "ams", "reveal"].includes(step) && <div className="ws-tip">Drag to turn it</div>}
          <Host line={line} />
        </div>

        <div className="ws-panel">
          {step === "intro" && (
            <div className="ws-intro">
              <span className="eyebrow">New · a game that makes a real gift</span>
              <h2>Make a flip name</h2>
              <p className="muted">One block, two names. Read one name from the front, turn it, and the other appears. Type the names, pick the colours, watch it print, then send it to the studio. About 3 minutes.</p>
              <div className="ws-actions">
                <button className="btn btn-primary" onClick={() => go("brief")}>Start the game</button>
                {resume && <button className="btn btn-ghost" onClick={() => { setD(resume.d); coloursTouched.current = true; go((["brief", "forge", "ams"].includes(resume.step) ? resume.step : "forge") as Step); }}>Continue your design</button>}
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

          {step === "forge" && (
            <div>
              <h3 className="ws-h">Name forge</h3>
              <p className="ws-sub">Name 1 shows from the front. Turn the block and name 2 appears.</p>
              <div className="ws-pair">
                <label className="ws-field"><span>Name 1 · front</span>
                  <input value={d.n1} maxLength={24} placeholder="e.g. Nimal" onChange={(e) => setD((o) => ({ ...o, n1: e.target.value }))} autoFocus lang="si" />
                </label>
                <button className="ws-swap" onClick={swap} aria-label="Swap the two names" title="Swap">⇄</button>
                <label className="ws-field"><span>Name 2 · turned</span>
                  <input value={d.n2} maxLength={24} placeholder="e.g. Kumari" onChange={(e) => setD((o) => ({ ...o, n2: e.target.value }))} lang="si" />
                </label>
              </div>
              {recip && recip.ideas.length > 0 && <div className="ws-suggest ideas"><span>Ideas:</span>{recip.ideas.map((w) => <button key={w} onClick={() => useIdea(w)}>{w}</button>)}</div>}
              <div className="ws-row">
                <div className="ws-seg" role="group" aria-label="Lettering">
                  <button aria-pressed={d.l === "friendly"} onClick={() => setD((o) => ({ ...o, l: "friendly" }))} style={{ fontFamily: '"Baloo 2"' }}>Friendly</button>
                  <button aria-pressed={d.l === "bold"} onClick={() => setD((o) => ({ ...o, l: "bold" }))} style={{ fontFamily: '"Big Shoulders Display"', fontWeight: 800 }}>BOLD</button>
                </div>
                <button className={`ws-toggle ${d.u ? "on" : ""}`} aria-pressed={d.u} onClick={() => setD((o) => ({ ...o, u: !o.u }))}>CAPITALS</button>
                <button className={`ws-toggle ${d.x ? "on" : ""}`} aria-pressed={d.x} onClick={() => setD((o) => ({ ...o, x: !o.x }))}>Make bolder</button>
              </div>
              {(d.n1 || d.n2) && <p className="ws-chips">
                {[...new Set(scripts)].map((s) => <span key={s} className="chip">{nameLabel[s]}</span>)}
                {est && <span className="chip">About {est.size}</span>}
                {info && info.condense.some((c) => c < 0.99) && <span className="chip">Long name: letters squeezed a little</span>}
              </p>}
              {info && info.model.stats.floating > 0 && (
                <div className="ws-note warn">
                  {info.model.stats.floating} {info.model.stats.floating === 1 ? "part" : "parts"} would float in mid-air (shown in red).
                  <div className="ws-actions small"><button className="btn btn-primary" disabled={fixing} onClick={autofix}>{fixing ? "Fixing…" : "Make it printable"}</button>{failedFix && !studioFix && <button className="btn" onClick={() => { setStudioFix(true); say("Okay! The studio will add small bridges to hold those parts and check with you on WhatsApp.", "cheer"); }}>Let the studio fix it</button>}</div>
                  {studioFix && <div className="ws-sub">The studio will add small bridges and confirm with you on WhatsApp before printing.</div>}
                </div>
              )}
              {info && info.model.stats.floating === 0 && info.thinA + info.thinB > 0 && <p className="ws-note warn">{info.thinA + info.thinB} thin {info.thinA + info.thinB === 1 ? "stroke" : "strokes"} found. {d.x ? "We will check it before printing." : "Tap 'Make bolder' to fix it."}</p>}
              {info?.tooLong && <p className="ws-note warn">Too long to fit on one block. Use shorter names (up to {RULES.maxChars} letters each).</p>}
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
              <p className="ws-hint">{SLOTS[selSlot].hint}. The printer swaps spool at set heights, so the letters climb in colour.</p>
              <div className="ws-rack">
                {FILAMENTS.map((f) => <button key={f.id} className={`ws-spool ${f.silk ? "silk" : ""}`} style={{ background: f.hex }} title={f.name} aria-label={`Load ${f.name} into slot ${selSlot + 1}`} onPointerDown={(e) => onSpoolDown(e, f.id)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); loadSpool(selSlot, f.id); } }} />)}
              </div>
              <div className="ws-meters">
                <Meter label="Letters stand out" v={Math.min(1, standContrast / 40)} />
                <Meter label="Colour steps show" v={Number.isFinite(stepContrast) ? Math.min(1, stepContrast / 40) : 1} />
              </div>
              <div className="ws-palettes"><span>Ready-made:</span>{PALETTES.map((p) => <button key={p.id} className="ws-pal" onClick={() => { coloursTouched.current = true; setD((o) => ({ ...o, c: p.c.slice() as Design["c"] })); say(`${p.name}! Nice pick.`, "hopHappy"); }}>{p.c.map((c, i) => <i key={i} style={{ background: fil(c).hex }} />)}{p.name}</button>)}</div>
            </div>
          )}

          {(step === "print" || step === "polish") && (
            <div>
              <h3 className="ws-h">{step === "print" ? "Print run" : "Clean and polish"}</h3>
              <p className="ws-sub">{step === "print" ? "Layer by layer, from the plate up. The printer swaps spool as it climbs." : "Swipe over the gift to clear the dust and the little strings."}</p>
              <div className="ws-progress"><i style={{ width: `${(layer.layer / Math.max(1, layer.layers)) * 100}%` }} /></div>
            </div>
          )}

          {step === "reveal" && (
            <div className="ws-reveal">
              {viewOnly && <p className="ws-note">Someone shared this design with you.</p>}
              <h3 className="ws-h">{viewOnly ? `“${dd.n1}” ⇄ “${dd.n2}”` : "You made this!"}</h3>
              <div className="ws-sum">
                <div><span>Front</span><b>{dd.n1}</b></div>
                <div><span>Turned</span><b>{dd.n2}</b></div>
                <div><span>Colours</span><b className="sw">{d.c.map((c, i) => <i key={i} title={`${SLOTS[i].label}: ${fil(c).name}`} style={{ background: fil(c).hex }} />)}</b></div>
                {est && <div><span>Size</span><b>{est.size}</b></div>}
                <div><span>Price</span><b>{priceOf(d)}</b></div>
                {tm && <div><span>When</span><b>{tm.text}</b></div>}
              </div>
              {!viewOnly && (
                <label className="ws-field"><span>Card message (optional)</span>
                  <input value={d.m} maxLength={120} placeholder="Add a message for the gift card" onChange={(e) => setD((o) => ({ ...o, m: e.target.value }))} />
                </label>
              )}
              {!viewOnly && recip && <div className="ws-suggest">{recip.messages.map((m) => <button key={m} onClick={() => setD((o) => ({ ...o, m }))}>{m}</button>)}</div>}
              <div className="ws-actions">
                <a className="btn btn-primary" href={orderHref} {...waProps} onClick={() => { void save(true); }}>Send to Z2H on WhatsApp</a>
                {viewOnly ? <button className="btn btn-ghost" onClick={() => remix(d)}>Remix this design</button> : <button className="btn btn-ghost" onClick={share}>Share “I made this”</button>}
              </div>
              <div className="ws-actions small">
                {!viewOnly && <button className="btn btn-text" onClick={() => save()}>Save to my Shelf</button>}
                {!viewOnly && <button className="btn btn-text" onClick={() => go("forge")}>Change something</button>}
                <button className="btn btn-text" onClick={restart}>Make another</button>
              </div>
              {viewOnly && est && (
                <div className="ws-studio">
                  <b>For the studio</b>
                  <p>Colour changes at {est.changeAt.map((v) => v.toFixed(1)).join(", ")} mm above the plate (stand, then {SLOTS.slice(1).map((s, i) => `${s.label} ${fil(d.c[i + 1]).name}`).join(", ")}). About {Math.round(est.grams)} g and {hoursText(est.hours)} (a guess, not a slice). {est.floating ? `${est.floating} part(s) would float: check before printing.` : "Every part is joined to the stand."}</p>
                  <button className="btn btn-ghost" onClick={downloadStl}>Download the print file (STL)</button>
                </div>
              )}
              <p className="ws-fine">Code {code}. The price is a guide; we confirm the final price on WhatsApp before you pay.</p>
            </div>
          )}

          {step === "quick" && <QuickForm d={d} setD={setD} onDone={() => { setStep("reveal"); }} />}

          {idx >= 0 && idx < 3 && (
            <div className="ws-nav">
              <button className="btn btn-text" onClick={() => go(idx === 0 ? "intro" : (["brief", "forge"] as Step[])[idx - 1])}>Back</button>
              <button className="btn btn-primary" disabled={!canNext} onClick={() => { if (idx === 0) go("forge"); else if (idx === 1) go("ams"); else { setLayer({ layer: 0, layers: 0, done: false }); go("print"); } }}>{idx === 2 ? "Print it!" : "Next"}</button>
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
                    {it.img ? <img src={it.img} alt={`Flip name: ${it.d.n1} and ${it.d.n2}`} /> : <div className="ph" />}
                    <b>{it.d.n1} ⇄ {it.d.n2}</b><small>{it.code} · {new Date(it.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</small>
                    <div className="row">
                      <button onClick={() => { setD(it.d); setViewOnly(false); setShelfOpen(false); setStep("reveal"); }}>Open</button>
                      <button onClick={() => remix(it.d)}>Remix</button>
                      <button onClick={() => { removeFromShelf(it.code); setItems(shelf()); }} aria-label={`Remove ${it.d.n1} and ${it.d.n2}`}>Remove</button>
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
        const dt = x.getImageData(0, 0, cv.width, cv.height).data; let clear = 0, n = 0;
        for (let i = 3; i < dt.length; i += 4 * 97) { n++; if (dt[i] < 40) clear++; }
        if (clear / n > 0.58) finish();
      }
    };
    const finish = () => { if (done) return; done = true; setGone(true); try { navigator.vibrate?.([10, 40, 18]); } catch { /* */ } setTimeout(onDone, 550); };
    const dn = (e: PointerEvent) => { down = true; last = null; cv.setPointerCapture?.(e.pointerId); wipe(e); };
    const mv = (e: PointerEvent) => { if (down || e.pointerType === "mouse") wipe(e); };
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
  const pick = (id: string) => { const r = RECIPIENTS.find((x) => x.id === id); setD((o) => ({ ...o, r: id, n1: o.n1 || r?.pair?.[0] || "", n2: o.n2 || r?.pair?.[1] || "" })); };
  return (
    <div className="ws-quick">
      <h3 className="ws-h">Quick mode</h3>
      <label className="ws-field"><span>For</span><select value={d.r} onChange={(e) => pick(e.target.value)}><option value="">Choose…</option>{RECIPIENTS.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select></label>
      <label className="ws-field"><span>Occasion</span><select value={d.o} onChange={(e) => setD((o) => ({ ...o, o: e.target.value }))}><option value="">Choose…</option>{OCCASIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <div className="ws-pair">
        <label className="ws-field"><span>Name 1 · front</span><input value={d.n1} maxLength={24} placeholder="e.g. Nimal" onChange={(e) => setD((o) => ({ ...o, n1: e.target.value }))} /></label>
        <span />
        <label className="ws-field"><span>Name 2 · turned</span><input value={d.n2} maxLength={24} placeholder="e.g. Kumari" onChange={(e) => setD((o) => ({ ...o, n2: e.target.value }))} /></label>
      </div>
      <div className="ws-palettes"><span>Colours:</span>{PALETTES.map((p) => <button key={p.id} className="ws-pal" aria-pressed={p.c.join() === d.c.join()} onClick={() => setD((o) => ({ ...o, c: p.c.slice() as Design["c"] }))}>{p.c.map((c, i) => <i key={i} style={{ background: fil(c).hex }} />)}{p.name}</button>)}</div>
      <div className="ws-nav"><span /><button className="btn btn-primary" disabled={!d.n1.trim() || !d.n2.trim()} onClick={onDone}>Show my gift</button></div>
    </div>
  );
}

// ---- the "I made this" picture for WhatsApp status or Instagram: both views of the block
function loadImg(src: string) { return new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function shareCard(d: Design, imgs: string[]): Promise<Blob | null> {
  const W = 1080, H = 1350; const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0E1B40"); g.addColorStop(1, "#1E46DC"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(255,255,255,.06)"; for (let i = 0; i < 7; i++) hex(x, 140 + i * 150, 1180 - (i % 2) * 60, 70);
  try { await document.fonts.load('800 80px "Big Shoulders Display"'); } catch { /* */ }
  x.fillStyle = "#FF9A1F"; x.font = '700 34px "Instrument Sans", sans-serif'; x.textAlign = "center"; x.fillText("ZIYA'S WORKSHOP", W / 2, 110);
  x.fillStyle = "#fff"; x.font = '800 96px "Big Shoulders Display", sans-serif'; x.fillText("I MADE THIS!", W / 2, 205);
  const labels = ["FRONT", "TURN IT"];
  if (imgs.length === 2) {
    for (let i = 0; i < 2; i++) {
      const y = 260 + i * 450; x.fillStyle = "rgba(255,255,255,.1)"; roundRect(x, 70, y, W - 140, 420, 36); x.fill();
      try { const img = await loadImg(imgs[i]); x.drawImage(img, 90, y + 8, W - 180, (W - 180) * 0.43); } catch { /* */ }
      x.fillStyle = "#FF9A1F"; x.font = '700 26px "Instrument Sans", sans-serif'; x.textAlign = "left"; x.fillText(labels[i], 100, y + 44); x.textAlign = "center";
    }
  } else {
    x.fillStyle = "rgba(255,255,255,.1)"; roundRect(x, 70, 260, W - 140, 860, 40); x.fill();
    try { const img = await loadImg(imgs[0]); x.drawImage(img, 90, 280, W - 180, (W - 180) * 0.76); } catch { /* */ }
  }
  const r = RECIPIENTS.find((y) => y.id === d.r), o = OCCASIONS.find((y) => y.id === d.o);
  x.fillStyle = "#fff"; x.font = '600 38px "Instrument Sans", sans-serif'; x.fillText([r ? `For ${r.label}` : "", o ? o.label : ""].filter(Boolean).join(" · ") || "A flip name made by me", W / 2, 1195);
  try { const m = await loadImg("/z2h-mark.png"); x.drawImage(m, W / 2 - 250, 1225, 44, 54); } catch { /* */ }
  x.textAlign = "left"; x.font = '800 44px "Big Shoulders Display", sans-serif'; x.fillText("Z2H DESIGN STUDIO", W / 2 - 190, 1268);
  x.textAlign = "center"; x.fillStyle = "rgba(255,255,255,.75)"; x.font = '500 30px "Instrument Sans", sans-serif'; x.fillText("Make yours: z2hdesignstudio.com/workshop", W / 2, 1325);
  return new Promise((res) => c.toBlob((b) => res(b), "image/png"));
}
function hex(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) { x.beginPath(); for (let i = 0; i < 6; i++) { const a = (Math.PI / 3) * i - Math.PI / 2; const px = cx + r * Math.cos(a), py = cy + r * Math.sin(a); if (i) x.lineTo(px, py); else x.moveTo(px, py); } x.closePath(); x.fill(); }
function roundRect(x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
