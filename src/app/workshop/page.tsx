import type { Metadata } from "next";
import Link from "next/link";
import Workshop from "@/components/workshop/Workshop";

export const metadata: Metadata = {
  title: "Ziya's Workshop: design a flip name, two names in one 3D printed piece",
  description: "Play a short game with Ziya and design a real 3D printed flip name: one name from the left, another from the right. Pick the font, size and colours, watch it print, and send it to Z2H Design Studio on WhatsApp.",
  alternates: { canonical: "/workshop" },
};

export default function WorkshopPage() {
  return (
    <>
      <div className="phead ws-phead"><div className="wrap">
        <div className="crumbs"><Link href="/">Home</Link> / Ziya&apos;s Workshop</div>
      </div></div>
      <div className="wrap ws-wrap"><Workshop /></div>
    </>
  );
}
