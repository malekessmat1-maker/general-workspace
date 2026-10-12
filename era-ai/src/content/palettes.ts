export type PaletteId = "era" | "ember" | "signal" | "pastel" | "night-drive" | "earth" | "mono" | "custom";

export type Palette = {
  id: Exclude<PaletteId, "custom">;
  name: string;
  mood: string;
  /** [primary, secondary, background, highlight] */
  colors: readonly [string, string, string, string];
};

export const paletteSlots = ["Primary", "Secondary", "Background", "Highlight"] as const;

export const palettes: readonly Palette[] = [
  { id: "era", name: "Era", mood: "Calm, premium, considered", colors: ["#233D32", "#DAC898", "#171B18", "#F5F2EA"] },
  { id: "ember", name: "Ember", mood: "Warm, confident, high energy", colors: ["#FF5A1F", "#FFC857", "#12110F", "#F3F0E8"] },
  { id: "signal", name: "Signal", mood: "Loud, sporty, unmissable", colors: ["#E8FF3A", "#3A86FF", "#0B0B0B", "#FFFFFF"] },
  { id: "pastel", name: "Pastel Pop", mood: "Friendly, lifestyle, beauty", colors: ["#FFB5C2", "#B8E0D2", "#6C5B7B", "#FFF1B5"] },
  { id: "night-drive", name: "Night Drive", mood: "Moody, music, gaming", colors: ["#7B5CFF", "#00E0C6", "#0E0B1F", "#FF4FA3"] },
  { id: "earth", name: "Earth", mood: "Natural, food, travel", colors: ["#C8743D", "#8A9A5B", "#2F3E2E", "#EFE6D2"] },
  { id: "mono", name: "Mono", mood: "Minimal, editorial, fashion", colors: ["#FFFFFF", "#8C8C8C", "#0A0A0A", "#FF3B30"] },
];

export const defaultCustomPalette: [string, string, string, string] = ["#233D32", "#DAC898", "#171B18", "#F5F2EA"];
