// Copies the geometry library used by Ziya's Workshop (manifold-3d, Apache-2.0) into public/ so the browser can load it.
import { copyFileSync, mkdirSync } from "node:fs";
mkdirSync("public/workshop", { recursive: true });
for (const f of ["manifold.js", "manifold.wasm"]) copyFileSync(`node_modules/manifold-3d/${f}`, `public/workshop/${f}`);
console.log("manifold-3d copied to public/workshop");
