// Sizes shared by the 3D rig, the 2D sprites and the director. Kept apart from rig.ts so that importing them
// does not pull three.js into a page.
// The canvas shows x -60..60 mm and y -6..165 mm of Ziya's world, so one canvas pixel at scale 1 is 1/3 mm.
export const VIEW = { w: 360, h: 513 };
export const PX_PER_MM = 3;          // at scale 1
export const FIGURE_MM = 150;
