export type MotionTypeId = "type1" | "type2" | "type3";

export type MotionElementId =
  | "icon-pops" | "callouts" | "stickers" | "lower-thirds"
  | "kinetic-type" | "data-viz" | "shape-transitions" | "logo-reveal"
  | "tracked-labels" | "split-screen" | "screen-inserts" | "text-behind";

export type MotionElement = { id: MotionElementId; name: string; description: string };

export type MotionType = {
  id: MotionTypeId;
  code: string;
  name: string;
  summary: string;
  description: string;
  goodFor: string;
  elements: readonly MotionElement[];
};

export const motionTypes: readonly MotionType[] = [
  {
    id: "type1",
    code: "Type 1",
    name: "Pop-ups",
    summary: "Simple graphics that pop on screen over your footage.",
    description:
      "Your footage stays the star. We add quick, well-timed graphics — icons, arrows, keyword stickers and name tags — that land on the beat and get out of the way.",
    goodFor: "Talking-head content, vlogs, podcasts clips, UGC ads",
    elements: [
      { id: "icon-pops", name: "Emoji & icon pops", description: "Icons that punctuate a line or a reaction." },
      { id: "callouts", name: "Arrows & circle callouts", description: "Hand-drawn style marks that point at what matters." },
      { id: "stickers", name: "Keyword stickers", description: "A key word or number lifted out of the sentence." },
      { id: "lower-thirds", name: "Lower thirds", description: "Name, title and handle tags that slide in cleanly." },
    ],
  },
  {
    id: "type2",
    code: "Type 2",
    name: "Full motion",
    summary: "Fully animated motion graphics, built frame by frame.",
    description:
      "Scenes designed and animated from scratch: kinetic typography, animated charts, shape-driven transitions and branded title sequences. For when the graphics carry the story.",
    goodFor: "Explainers, product launches, brand films, intros and outros",
    elements: [
      { id: "kinetic-type", name: "Kinetic typography", description: "Full-screen type that moves with the voiceover." },
      { id: "data-viz", name: "Animated charts & data", description: "Numbers and charts that build on screen." },
      { id: "shape-transitions", name: "Shape transitions", description: "Graphic wipes that carry one scene into the next." },
      { id: "logo-reveal", name: "Logo & title reveals", description: "Branded openers, end cards and section titles." },
    ],
  },
  {
    id: "type3",
    code: "Type 3",
    name: "Hybrid",
    summary: "Your footage and motion design, woven together.",
    description:
      "Graphics that interact with the picture: labels tracked to moving subjects, split screens, inserted screens and text placed behind people. Live action with a designed layer on top.",
    goodFor: "Ads, product demos, high-retention short-form, music and sport edits",
    elements: [
      { id: "tracked-labels", name: "Tracked labels", description: "Graphics pinned to a moving person or object." },
      { id: "split-screen", name: "Split-screen & framing", description: "Designed layouts that show two angles at once." },
      { id: "screen-inserts", name: "Screen inserts", description: "Apps, sites and screenshots placed into the shot." },
      { id: "text-behind", name: "Text behind subject", description: "Headlines that sit between the subject and the background." },
    ],
  },
];

export function getMotionType(id: MotionTypeId): MotionType {
  const type = motionTypes.find((t) => t.id === id);
  if (!type) throw new Error(`Unknown motion type: ${id}`);
  return type;
}
