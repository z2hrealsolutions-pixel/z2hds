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

// The 4 AMS slots. The printer holds 4 spools for one print: the stand gets one, and the letters change colour
// as they climb (the printer swaps spool at set heights), so the three letter slots are the lower, middle and top thirds.
export const SLOTS = [
  { id: "base", label: "Stand", hint: "The flat stand the letters sit on" },
  { id: "low", label: "Low", hint: "The lowest third of the letters" },
  { id: "mid", label: "Middle", hint: "The middle third of the letters" },
  { id: "top", label: "Top", hint: "The top third of the letters" },
] as const;

// c = [stand, low, middle, top]
export interface Palette { id: string; name: string; c: [string, string, string, string] }
export const PALETTES: Palette[] = [
  { id: "classic", name: "Z2H Classic", c: ["navy", "blue", "white", "orange"] },
  { id: "midnight", name: "Midnight", c: ["navy", "sky", "white", "gold"] },
  { id: "sweet", name: "Sweet", c: ["white", "pink", "purple", "navy"] },
  { id: "festive", name: "Festive", c: ["white", "green", "red", "gold"] },
  { id: "sunny", name: "Sunny", c: ["navy", "orange", "yellow", "white"] },
  { id: "mono", name: "Mono", c: ["black", "grey", "silver", "white"] },
  { id: "solid", name: "One colour", c: ["white", "blue", "blue", "blue"] },
];

// pair: the two names the game fills in for you. ideas: words that make a good second name.
export interface Recipient { id: string; label: string; icon: string; line: string; palette: string; messages: string[]; pair?: [string, string]; ideas: string[] }
export const RECIPIENTS: Recipient[] = [
  { id: "parents", label: "Amma & Thaththa", icon: "👪", line: "Amma one way, Thaththa the other. Lovely!", palette: "sweet", messages: ["The best parents in the world", "Thank you for everything"], pair: ["AMMA", "THATHTHA"], ideas: ["AMMA", "THATHTHA"] },
  { id: "partner", label: "My partner", icon: "💞", line: "Ooh, someone special! Two names, one heart.", palette: "sweet", messages: ["To my favourite person", "You and me, always"], ideas: ["LOVE", "FOREVER", "MINE"] },
  { id: "friend", label: "Best friend", icon: "🤝", line: "Best friends deserve the best!", palette: "sunny", messages: ["Friends forever", "Thanks for always being there"], ideas: ["FRIENDS", "BESTIE", "ALWAYS"] },
  { id: "sibling", label: "Sibling", icon: "🧑‍🤝‍🧑", line: "Siblings! One block, two names.", palette: "classic", messages: ["My partner in crime", "Family forever"], ideas: ["FAMILY", "SIS", "BRO"] },
  { id: "child", label: "Little one", icon: "🧒", line: "A gift for a little one. Let's go bright!", palette: "sunny", messages: ["For our little star", "Dream big!"], ideas: ["STAR", "HERO", "LOVE"] },
  { id: "teacher", label: "Teacher", icon: "🍎", line: "Teachers are the best. Great choice!", palette: "classic", messages: ["Thank you for teaching me", "To the best teacher"], ideas: ["THANKS", "HERO", "BEST"] },
  { id: "colleague", label: "Colleague", icon: "💼", line: "A desk piece for the office. Smart!", palette: "midnight", messages: ["Welcome to the team", "Thank you for your hard work"], ideas: ["TEAM", "WELCOME", "STAR"] },
  { id: "me", label: "Myself", icon: "🙋", line: "A treat for yourself. Love it!", palette: "classic", messages: ["Made by me", "Desk of a maker"], ideas: ["MAKER", "BOSS", "LEGEND"] },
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
  { id: "newjob", label: "New desk or new job", icon: "🖥️", line: "A new desk needs a flip name!" },
  { id: "just", label: "Just because", icon: "✨", line: "No reason needed. The best kind of gift!" },
];

export const LEAD_DAYS = 4;       // print, finish and check (placeholder: set from real capacity)
export const DELIVERY_DAYS = 1;   // PickMe Flash or Uber in Colombo area, or pick up

// Price range in LKR for a flip name. PLACEHOLDER: replace with the studio's real figures.
// base: one colour; perColour: for each extra spool used; perLetterOver: for each letter (both names together) over RULES.lettersIncluded.
export const PRICE = { base: [1800, 2500], perColour: [150, 250], perLetterOver: [40, 70] } as const;

// Printing rules the game enforces (real limits of the printer and of FDM printing).
export const RULES = {
  maxChars: 12,            // letters in each name
  maxCharsLocal: 20,       // the same, counting every mark, for Sinhala and Tamil
  minStrokeMm: 1.2,        // 3 nozzle widths: thinner strokes do not print well
  cellMm: 0.25,            // the size of one step of the geometry (the print layer is 0.2)
  hMm: 30,                 // height of the letters (shrinks for long names)
  minHMm: 16,
  maxWMm: 85,              // widest name
  minCondense: 0.6,       // a long name may be squeezed this much before the letters shrink instead
  plinthMm: 3, plinthMarginMm: 4, plinthRadiusMm: 5, minFootMm: 56,
  dropMm3: 4,              // a loose speck smaller than this is removed without a word
  bolderMm: 0.5,           // "Make bolder" grows every stroke by this much on each side
  joinMm: 1.0,             // gaps this narrow between parts of a letter (Sinhala and Tamil marks) are closed
  joinStepMm: 0.75,        // how much more "Make it printable" closes
  lettersIncluded: 14,
  maxFootMm: 150,          // the whole piece must fit the plate with room to spare
};

export const STEPS = ["brief", "forge", "ams", "print", "reveal"] as const;
export const STEP_LABEL: Record<(typeof STEPS)[number], string> = { brief: "The brief", forge: "Name forge", ams: "Load the AMS", print: "Print run", reveal: "Reveal" };
