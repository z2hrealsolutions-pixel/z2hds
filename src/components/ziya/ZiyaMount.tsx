"use client";
import { useEffect, useState, type ComponentType } from "react";
import { usePathname } from "next/navigation";

// Loads Ziya after the page is up, so he never slows down the first paint.
export default function ZiyaMount() {
  const [C, setC] = useState<ComponentType | null>(null);
  const path = usePathname();
  useEffect(() => { let on = true; import("./Ziya").then((m) => { if (on) setC(() => m.default); }); return () => { on = false; }; }, []);
  // In the workshop Ziya is the guide inside the game, so the corner Ziya stays away there.
  if (path?.startsWith("/workshop")) return null;
  return C ? <C /> : null;
}
