/**
 * Era "Looks": complete visual languages for motion graphics. Each has a live,
 * code-drawn 16:9 scene in components/looks/LookScene.tsx. Names are Era's own.
 */
export type LookId =
  | "single-line" | "engraved-sun" | "word-ladder" | "soft-minimal" | "desk-collage" | "creator-highlight"
  | "selection-grid" | "search-story" | "prompt-card" | "physics-lab" | "floating-deck" | "ransom-collage"
  | "red-editorial" | "route-map";

export type Look = {
  id: LookId;
  name: string;
  vibe: string;
  bestFor: string;
  /** Up to three swatches shown on the label pill. */
  dots: readonly string[];
  /** Whether the scene sits on a light or dark ground (for label contrast). */
  tone: "light" | "dark";
};

export const looks: readonly Look[] = [
  { id: "single-line", name: "Single Line", vibe: "White line-art on pure black. One shape, one number, one continuous move.", bestFor: "Thought leadership, money, mindset", dots: ["#FFFFFF", "#8C8C8C"], tone: "dark" },
  { id: "engraved-sun", name: "Engraved Sun", vibe: "Etched illustrations on warm paper, haloed in lavender with a slow sunburst.", bestFor: "History, essays, explainers", dots: ["#5B3FD9", "#C9B8FF"], tone: "light" },
  { id: "word-ladder", name: "Word Ladder", vibe: "A stack of words scrolls past; the one that matters locks in amber with an arrow.", bestFor: "Frameworks, lists, hooks", dots: ["#E3A008", "#F3E2BF"], tone: "light" },
  { id: "soft-minimal", name: "Soft Minimal", vibe: "Pale grey rooms, floating product cards and the patient cursor of a good demo.", bestFor: "SaaS, apps, feature launches", dots: ["#FFFFFF", "#D9DCE1", "#3A86FF"], tone: "light" },
  { id: "desk-collage", name: "Desk Collage", vibe: "Sketches and paper scraps on a dark desk, finished with a rubber stamp.", bestFor: "Documentary, investigations", dots: ["#C8C2B4", "#C1272D"], tone: "dark" },
  { id: "creator-highlight", name: "Creator Highlight", vibe: "Your talking head, cleanly framed, with punchy word-by-word captions.", bestFor: "Podcasts, talking-head shorts", dots: ["#FFFFFF", "#22C55E"], tone: "dark" },
  { id: "selection-grid", name: "Selection Grid", vibe: "Warm grid paper, a dashed selection box dragged by a cursor, bold black shapes.", bestFor: "Agencies, design, process", dots: ["#111111", "#9A9A9A"], tone: "light" },
  { id: "search-story", name: "Search Story", vibe: "The story starts in a search bar — typed live, results unfolding like a thread.", bestFor: "Tutorials, how-tos, curiosity hooks", dots: ["#2B2B2F", "#7BA7FF"], tone: "dark" },
  { id: "prompt-card", name: "Prompt Card", vibe: "A chat prompt typed on a clean white stage, then the result lands full-bleed.", bestFor: "AI products, launches", dots: ["#111111", "#2563EB"], tone: "light" },
  { id: "physics-lab", name: "Physics Lab", vibe: "Blueprint grids, ramps and rolling objects — ideas proven with motion.", bestFor: "Science, finance, education", dots: ["#0B1F33", "#FACC15"], tone: "dark" },
  { id: "floating-deck", name: "Floating Deck", vibe: "Dark glass cards drifting in 3D, one lit up in red as the story moves.", bestFor: "Productivity, lists, storytelling", dots: ["#4C1D95", "#EF4444"], tone: "dark" },
  { id: "ransom-collage", name: "Ransom Collage", vibe: "Cut-out ransom letters, banknotes and tape on a teal board.", bestFor: "Money, business, study", dots: ["#1E6F78", "#F5D547", "#E5484D"], tone: "dark" },
  { id: "red-editorial", name: "Red Editorial", vibe: "Magazine energy: white fields, a hard red slab and objects dropped with weight.", bestFor: "Finance, culture, news", dots: ["#E10600", "#FFFFFF"], tone: "light" },
  { id: "route-map", name: "Route Map", vibe: "Relief maps, routes that draw themselves and a city label that slams in.", bestFor: "Travel, geopolitics, logistics", dots: ["#2E7D32", "#F97316"], tone: "dark" },
];

export function getLook(id: string | null | undefined): Look | undefined {
  return looks.find((l) => l.id === id);
}
