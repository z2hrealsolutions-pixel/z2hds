// Ziya's Workshop: everything the studio may want to change lives here.
// PLACEHOLDERS TO CONFIRM WITH THE STUDIO: the filament list (what is really on the shelf), LEAD_DAYS, DELIVERY_DAYS and PRICE.

export interface Filament { id: string; name: string; hex: string; silk?: boolean }
// Filaments the game offers. Keep this to colours the studio actually stocks.
export const FILAMENTS: Filament[] = [
  { id: "white", name: "White", hex: "#F1F2F4" },
  { id: "black", name: "Black", hex: "#1D1E22" },
  { id: "navy", name: "Navy", hex: "#0E1B40" },
  { id: "blue", name: "Z2H Blue", hex: "#1E46DC" },
  { id: "sky", name: "Sky Blue", hex: "#5CB6EE" },
  { id: "red", name: "Red", hex: "#D3262F" },
  { id: "orange", name: "Orange", hex: "#FF9A1F" },
  { id: "yellow", name: "Yellow", hex: "#FFD23F" },
  { id: "green", name: "Green", hex: "#2E9E4E" },
  { id: "pink", name: "Pink", hex: "#F3A3C4" },
  { id: "purple", name: "Purple", hex: "#7A4BC8" },
  { id: "grey", name: "Grey", hex: "#9BA2AE" },
  { id: "gold", name: "Silk Gold", hex: "#D6A83C", silk: true },
  { id: "silver", name: "Silk Silver", hex: "#C8CDD6", silk: true },
];
export const fil = (id: string) => FILAMENTS.find((f) => f.id === id) || FILAMENTS[0];

// The 4 AMS slots and what each one colours on the gift. Ziya's own parts are split over the same 4 slots,
// because the printer can only hold 4 spools for one print.
export const SLOTS = [
  { id: "base", label: "Stand", hint: "The stand, the sign, Ziya's eyes and chest" },
  { id: "letters", label: "Letters", hint: "The name, Ziya's ears and cheeks" },
  { id: "ziya", label: "Ziya", hint: "Ziya's head, hands and feet" },
  { id: "details", label: "Details", hint: "Ziya's body, arms, legs and face screen" },
] as const;

export interface Palette { id: string; name: string; c: [string, string, string, string] }
export const PALETTES: Palette[] = [
  { id: "classic", name: "Z2H Classic", c: ["white", "orange", "blue", "navy"] },
  { id: "midnight", name: "Midnight", c: ["navy", "gold", "sky", "black"] },
  { id: "sweet", name: "Sweet", c: ["pink", "navy", "purple", "white"] },
  { id: "festive", name: "Festive", c: ["green", "gold", "red", "white"] },
  { id: "sunny", name: "Sunny", c: ["yellow", "red", "orange", "navy"] },
  { id: "mono", name: "Mono", c: ["black", "silver", "grey", "white"] },
];

export interface Recipient { id: string; label: string; icon: string; line: string; palette: string; messages: string[] }
export const RECIPIENTS: Recipient[] = [
  { id: "amma", label: "Amma", icon: "👩", line: "Aww, for Amma! Let's make it special.", palette: "sweet", messages: ["For the best Amma in the world", "Love you, Amma"] },
  { id: "thaththa", label: "Thaththa", icon: "👨", line: "For Thaththa! A desk hero gift.", palette: "classic", messages: ["Best Thaththa ever", "Thank you for everything, Thaththa"] },
  { id: "partner", label: "Partner", icon: "💞", line: "Ooh, someone special!", palette: "sweet", messages: ["To my favourite person", "You and me, always"] },
  { id: "friend", label: "Best friend", icon: "🤝", line: "Best friends deserve the best!", palette: "sunny", messages: ["Friends forever", "Thanks for always being there"] },
  { id: "child", label: "Little one", icon: "🧒", line: "A gift for a little one. Let's go bright!", palette: "sunny", messages: ["For our little star", "Dream big!"] },
  { id: "teacher", label: "Teacher", icon: "🍎", line: "Teachers are the best. Great choice!", palette: "classic", messages: ["Thank you for teaching me", "To the best teacher"] },
  { id: "colleague", label: "Colleague", icon: "💼", line: "A desk plate for the office. Smart!", palette: "midnight", messages: ["Welcome to the team", "Thank you for your hard work"] },
  { id: "me", label: "Myself", icon: "🙋", line: "A treat for yourself. Love it!", palette: "classic", messages: ["Made by me", "Desk of a maker"] },
];

export interface Occasion { id: string; label: string; icon: string; date?: string; line: string; palette?: string }
// Dated occasions show an "order by" date (date minus LEAD_DAYS and DELIVERY_DAYS).
export const OCCASIONS: Occasion[] = [
  { id: "birthday", label: "Birthday", icon: "🎂", line: "A birthday! Let's make it shine." },
  { id: "christmas", label: "Christmas", icon: "🎄", date: "2026-12-25", line: "Christmas! Festive colours suit it.", palette: "festive" },
  { id: "avurudu", label: "Avurudu", icon: "☀️", date: "2027-04-14", line: "Subha Aluth Avuruddak! A lovely New Year gift.", palette: "sunny" },
  { id: "wedding", label: "Wedding or anniversary", icon: "💍", line: "Congratulations to the happy couple!" },
  { id: "graduation", label: "Graduation", icon: "🎓", line: "A graduate! So proud of them." },
  { id: "thanks", label: "Thank you", icon: "🙏", line: "A thank you gift. So thoughtful." },
  { id: "newjob", label: "New desk or new job", icon: "🖥️", line: "A new desk needs a name plate!" },
  { id: "just", label: "Just because", icon: "✨", line: "No reason needed. The best kind of gift!" },
];

export const LEAD_DAYS = 4;       // print, finish and check (placeholder: set from real capacity)
export const DELIVERY_DAYS = 1;   // PickMe Flash or Uber in Colombo area, or pick up

// Price range in LKR for the name plate with mini Ziya. PLACEHOLDER: replace with the studio's real figures.
export const PRICE = { base: [2400, 3200], perColour: [250, 350], perLetterOver8: [60, 90] } as const;

// Printing rules the game enforces (real limits of the printer and of FDM printing).
export const RULES = {
  maxChars: 16,
  minStrokeMm: 1.2,        // 3 nozzle widths: thinner strokes do not print well
  emMm: 20,                // letter size (em) in mm; caps are about 14 mm
  minEmMm: 13,
  maxSignMm: 190,          // the sign must fit the 256 mm plate with the stand and Ziya
  ziyaMm: 46,              // the mini Ziya's height
};

export const STEPS = ["brief", "ams", "forge", "print", "reveal"] as const;
export const STEP_LABEL: Record<(typeof STEPS)[number], string> = { brief: "The brief", ams: "Load the AMS", forge: "Name forge", print: "Print run", reveal: "Reveal" };
