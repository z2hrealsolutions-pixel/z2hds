"use client";
// Ziya as the workshop guide: the flat (2D) Ziya animations already on the site, with a speech bubble.
import { useEffect, useRef } from "react";
import { Sprites } from "../ziya/sprites";
import { CLIPS, type Expr } from "../ziya/pose";
import { VIEW } from "../ziya/view";
import type { Intent } from "../ziya/director";

export interface Line { text: string; clip?: string; expr?: Expr; key: number }
let shared: Sprites | null = null;
const sprites = () => (shared ??= new Sprites());

export default function Host({ line, size = 96 }: { line: Line; size?: number }) {
  const el = useRef<HTMLDivElement>(null); const bub = useRef<HTMLDivElement>(null);
  const state = useRef<{ clip?: string; t0: number; expr: Expr }>({ t0: 0, expr: "happy" });

  useEffect(() => {
    const s = sprites(); let dead = false; let raf = 0; let nextBlink = performance.now() + 2500, blinkT = -1;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (async () => {
      try { if (!s.man) await s.init(); } catch { return; }
      await Promise.all(["faces", "look"].map((n) => s.load(n)));
      const tick = (now: number) => {
        if (dead) return;
        const st = state.current; let it: Intent;
        const c = st.clip && CLIPS[st.clip];
        if (c && !reduce && (now - st.t0) / 1000 < c.dur) it = { kind: "clip", name: st.clip!, u: (now - st.t0) / 1000 };
        else {
          if (now > nextBlink && blinkT < 0) { blinkT = now; nextBlink = now + 2400 + Math.random() * 3500; }
          const b = blinkT >= 0 ? (now - blinkT) / 170 : 0; if (b >= 1) blinkT = -1;
          it = { kind: "pose", expr: st.expr, lx: 0, ly: 0, blink: blinkT >= 0 ? 1 - Math.abs(2 * b - 1) : 0 };
        }
        if (el.current) s.draw(el.current, it);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => { dead = true; cancelAnimationFrame(raf); };
  }, []);

  useEffect(() => {
    state.current = { clip: line.clip, t0: performance.now(), expr: line.expr || "happy" };
    if (line.clip) void sprites().load("c_" + line.clip);
    const b = bub.current; if (b) { b.classList.remove("on"); void b.offsetWidth; b.classList.add("on"); }
  }, [line.key, line.clip, line.expr]);

  const k = size / VIEW.w;
  return (
    <div className="ws-host" aria-live="polite">
      <div className="ws-host-fig" style={{ width: size, height: VIEW.h * k }} aria-hidden="true">
        <div ref={el} style={{ width: VIEW.w, height: VIEW.h, transform: `scale(${k})`, transformOrigin: "0 0", backgroundRepeat: "no-repeat" }} />
      </div>
      <div ref={bub} className="ws-bubble on">{line.text}</div>
    </div>
  );
}
