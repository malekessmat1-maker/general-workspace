import type { MotionElementId } from "./motion";

/**
 * Real footage behind the motion-type samples. Mixkit clips (free licence,
 * https://mixkit.co/license/#videoFree), re-encoded to 6 s, 432×540, muted.
 * `free` is where the frame has room for graphics, so they sit beside the
 * person instead of over their face.
 */
export type Footage = { id: string; src: string; poster: string; alt: string; source: string; free: "left" | "right" | "sides" };

const f = (id: string, mixkit: number, slug: string, alt: string, free: Footage["free"]): Footage => ({
  id,
  src: `/stock/hybrid/${id}.mp4`,
  poster: `/stock/hybrid/${id}.webp`,
  alt,
  source: `https://mixkit.co/free-stock-video/${slug}-${mixkit}/`,
  free,
});

export const footage = {
  creatorStudio: f("creator-studio", 42323, "portrait-of-an-influencer-talking-to-the-camera", "Creator talking to camera in a colourful studio", "sides"),
  youtuberDesk: f("youtuber-desk", 41272, "youtuber-vlogging-in-his-studio", "YouTuber vlogging at his desk", "right"),
  vloggerGimbal: f("vlogger-gimbal", 46352, "vlogger-man-recording-video-outdoors", "Vlogger filming with a gimbal outdoors", "right"),
  phoneRecorder: f("phone-recorder", 8784, "young-woman-records-social-media-video-in-cafe", "Woman recording herself on a phone", "right"),
  selfieVlog: f("selfie-vlog", 34469, "man-being-recorded-himself-for-a-blog-on-the-street", "Young man vlogging outdoors", "right"),
  creatorPose: f("creator-pose", 42319, "happy-girl-posing-in-front-of-the-camera", "Creator posing in front of a snack wall", "sides"),
  ringlightPhone: f("ringlight-phone", 49141, "video-of-influencer-making-video-commercial-of-beauty-products", "Phone on a ring light recording a creator", "sides"),
  streetBlogger: f("street-blogger", 34487, "blogging-girl-down-the-street-with-his-cell", "Blogger filming herself on the street", "sides"),
  videoCall: f("video-call", 10442, "young-woman-talking-on-video-call-on-a-terrace", "Woman on a video call on a balcony", "sides"),
  podcastHeadphones: f("podcast-headphones", 2960, "bearded-announcer-close-up", "Podcast host with headphones at the mic", "sides"),
  radioHost: f("radio-host", 2963, "man-talking-in-front-of-a-radio-station-microphone", "Radio host talking into a microphone", "left"),
  broadcaster: f("broadcaster", 2957, "female-broadcaster-speaking-to-the-microphone", "Broadcaster speaking into a microphone", "right"),
  podcastGuest: f("podcast-guest", 52193, "a-mature-woman-smiles-and-engages-in-a-lively-and", "Podcast guest smiling", "sides"),
  podcastSpeaker: f("podcast-speaker", 44028, "portrait-of-a-man-speaking-on-a-podcast", "Podcast speaker mid-conversation", "left"),
  interviewSuit: f("interview-suit", 23009, "important-man-giving-an-interview-on-the-hall", "Executive giving an interview", "sides"),
  presenterGraphs: f("presenter-graphs", 42648, "business-man-exposing-graphs", "Presenter pointing at charts", "left"),
  rooftopSuit: f("rooftop-suit", 231, "man-on-a-rooftop", "Man in a suit on a rooftop at dusk", "left"),
  cityPhone: f("city-phone", 4805, "well-dressed-businessman-sending-messages-on-his-cell-phone", "Businessman on his phone in the city", "sides"),
  laptopResearch: f("laptop-research", 4713, "woman-researching-on-the-computer", "Laptop on a sofa", "left"),
  phoneChat: f("phone-chat", 41165, "man-answering-a-whatsapp", "Hands holding a phone with a chat", "right"),
  bedScroll: f("bed-scroll", 39773, "girl-lying-on-her-bed-chatting-on-cell-phone", "Scrolling a phone in bed", "left"),
  textingHands: f("texting-hands", 1711, "a-person-texting-on-a-smartphone", "Hands texting on a phone", "sides"),
  carNeon: f("car-neon", 44541, "young-stylish-woman-in-a-sports-car", "Woman in sunglasses in a car under neon light", "right"),
  fashionModel: f("fashion-model", 805, "woman-modeling-a-short-black-dress", "Model in a showroom", "sides"),
  gymTraining: f("gym-training", 52317, "a-young-man-training-his-muscular-physique-shaking-the-battle", "Athlete training in a gym", "left"),
  neonDance: f("neon-dance", 33906, "girl-dancing-on-a-dark-floor-under-colored-lights", "Dancer under purple neon light", "right"),
  streetDancers: f("street-dancers", 40369, "group-of-hip-hop-dancers", "Hip-hop dancer close up", "sides"),
  sunsetRooftop: f("sunset-rooftop", 4840, "woman-during-a-sunset-on-a-rooftop", "Silhouette at sunset on a rooftop", "sides"),
  openArms: f("open-arms", 2385, "man-enjoying-the-wind", "Man with open arms on a hill", "sides"),
} as const satisfies Record<string, Footage>;

export type FootageKey = keyof typeof footage;

export type FxKind = "emoji" | "callout" | "sticker" | "lower-third" | "kinetic" | "data" | "transition" | "logo" | "tracked" | "split" | "screen" | "mixed";

export type HybridSample = {
  id: string;
  /** The Style Test element it demonstrates ("mixed-media" is an extra Type 3 row). */
  element: MotionElementId | "mixed-media";
  name: string;
  fx: FxKind;
  variant: string;
  clips: readonly FootageKey[];
  t?: readonly string[];
  /** Graphic colour. */
  color?: string;
};

type Row = readonly [name: string, variant: string, clips: readonly FootageKey[], t?: readonly string[], color?: string];

const groups: { element: HybridSample["element"]; fx: FxKind; rows: readonly Row[] }[] = [
  /* ── Type 1 · Pop-ups ── */
  { element: "icon-pops", fx: "emoji", rows: [
    ["Heart burst", "hearts", ["creatorStudio"], [], "#FF4F81"],
    ["On fire", "fire", ["radioHost"], ["100"], "#FF7A1A"],
    ["Can’t stop laughing", "laugh", ["podcastGuest"], [], "#FACC15"],
    ["Big idea", "idea", ["youtuberDesk"], [], "#FDE047"],
    ["Like counter", "like", ["streetBlogger"], ["12.4K"], "#3B82F6"],
  ] },
  { element: "callouts", fx: "callout", rows: [
    ["Circle the point", "circle", ["presenterGraphs"], ["Q3 jump"], "#FF3B30"],
    ["Look here", "arrow", ["phoneChat"], ["read this"], "#FACC15"],
    ["Scribble underline", "underline", ["fashionModel"], ["the fit"], "#FF4F81"],
    ["Target lock", "target", ["gymTraining"], ["form check"], "#22C55E"],
  ] },
  { element: "stickers", fx: "sticker", rows: [
    ["Keyword pill", "pill", ["creatorPose"], ["SNACK HACK"], "#FACC15"],
    ["Ransom cut-out", "ransom", ["streetBlogger"], ["VLOG"], "#FF4F81"],
    ["Marker highlight", "marker", ["youtuberDesk"], ["setup tour"], "#A3E635"],
    ["Speech bubble", "bubble", ["phoneRecorder"], ["POV: day 1"], "#FFFFFF"],
    ["Stamp", "stamp", ["interviewSuit"], ["EXCLUSIVE"], "#E11D48"],
    ["Tape label", "tape", ["vloggerGimbal"], ["behind the scenes"], "#FDE68A"],
    ["Day counter", "badge", ["selfieVlog"], ["DAY 01"], "#FFFFFF"],
    ["Torn paper", "torn", ["sunsetRooftop"], ["golden hour"], "#F5EFE6"],
    ["Neon word", "neon", ["carNeon"], ["NIGHT DRIVE"], "#FF2E88"],
    ["Price tag", "price", ["fashionModel"], ["$49"], "#111111"],
  ] },
  { element: "lower-thirds", fx: "lower-third", rows: [
    ["Classic bar", "bar", ["interviewSuit"], ["James Carter", "CEO, Northwind"], "#3A86FF"],
    ["Glass card", "glass", ["podcastGuest"], ["Elena Ruiz", "Founder & host"], "#FFFFFF"],
    ["Minimal line", "line", ["rooftopSuit"], ["Omar Haddad", "Architect"], "#F5B700"],
    ["Podcast guest", "podcast", ["podcastSpeaker"], ["Kofi Mensah", "EP. 42 · The Long Game"], "#FF5A1F"],
    ["Social handle", "handle", ["creatorStudio"], ["@mayacreates", "1.2M followers"], "#E1306C"],
    ["Colour block", "block", ["broadcaster"], ["Dr. Sara Lin", "Behavioural scientist"], "#7C3AED"],
    ["Live host", "live", ["radioHost"], ["Leo Alvarez", "Morning Show"], "#EF4444"],
    ["Coach tag", "coach", ["gymTraining"], ["Coach Dre", "12 yrs · Strength"], "#22C55E"],
    ["News strap", "news", ["cityPhone"], ["Markets open higher", "Live from downtown"], "#0EA5E9"],
    ["Side tag", "side", ["vloggerGimbal"], ["Noah", "Travel filmmaker"], "#FACC15"],
  ] },

  /* ── Type 2 · Full motion ── */
  { element: "kinetic-type", fx: "kinetic", rows: [
    ["Echo words", "echo", ["neonDance"], ["MOVE"], "#FFFFFF"],
    ["Word by word", "words", ["openArms"], ["FREEDOM", "FEELS", "LIKE", "THIS"], "#FFFFFF"],
    ["Giant number", "number", ["gymTraining"], ["100", "reps a day"], "#FACC15"],
    ["Side marquee", "marquee", ["streetDancers"], ["HIP HOP"], "#A3E635"],
  ] },
  { element: "data-viz", fx: "data", rows: [
    ["Glass bar chart", "bars", ["presenterGraphs"], ["+48%", "Revenue"], "#22C55E"],
    ["Line chart card", "line", ["cityPhone"], ["+12.6%", "Portfolio"], "#38BDF8"],
    ["Donut stat", "donut", ["podcastGuest"], ["72%", "of listeners"], "#F472B6"],
    ["Live counter", "counter", ["creatorStudio"], ["2.4M", "views"], "#FACC15"],
    ["HUD rings", "hud", ["carNeon"], ["SCAN"], "#22D3EE"],
    ["Map pin", "map", ["sunsetRooftop"], ["Lisbon", "38.7° N"], "#FF5A1F"],
    ["Progress bars", "progress", ["laptopResearch"], ["Research", "Design", "Launch"], "#7C3AED"],
    ["Heart rate", "pulse", ["gymTraining"], ["162 bpm"], "#EF4444"],
    ["Stock ticker", "ticker", ["interviewSuit"], ["NWD +2.4%", "ERA +5.1%", "MKT +0.8%"], "#22C55E"],
    ["Poll result", "poll", ["videoCall"], ["Yes 64%", "No 36%"], "#3B82F6"],
    ["Followers chart", "growth", ["ringlightPhone"], ["+18K", "this month"], "#E1306C"],
  ] },
  { element: "shape-transitions", fx: "transition", rows: [
    ["Circle iris", "iris", ["creatorPose", "streetBlogger"], [], "#FF5A1F"],
    ["Diagonal slab", "slab", ["podcastHeadphones", "radioHost"], [], "#FACC15"],
    ["Blinds", "blinds", ["fashionModel", "carNeon"], [], "#111111"],
    ["Split doors", "doors", ["interviewSuit", "rooftopSuit"], [], "#3A86FF"],
    ["Zoom square", "zoom", ["vloggerGimbal", "openArms"], [], "#FFFFFF"],
    ["Colour stripes", "stripes", ["neonDance", "streetDancers"], [], "#FF2E88"],
    ["Triangle wipe", "triangle", ["selfieVlog", "phoneRecorder"], [], "#A3E635"],
    ["Glitch slices", "glitch", ["carNeon", "neonDance"], [], "#22D3EE"],
    ["Ink spread", "ink", ["sunsetRooftop", "openArms"], [], "#111111"],
    ["Swipe up", "swipe", ["phoneChat", "bedScroll"], [], "#7C3AED"],
    ["Paper rip", "rip", ["youtuberDesk", "laptopResearch"], [], "#F5EFE6"],
  ] },
  { element: "logo-reveal", fx: "logo", rows: [
    ["Light sweep", "sweep", ["rooftopSuit"], ["NORTHWIND"], "#FFFFFF"],
    ["Line draw", "draw", ["sunsetRooftop"], ["solace"], "#FDE68A"],
    ["Blur in", "blur", ["carNeon"], ["NOIR"], "#FF2E88"],
    ["Stamp", "stamp", ["fashionModel"], ["ATELIER"], "#FFFFFF"],
    ["Corner sting", "corner", ["podcastHeadphones"], ["THE SHOW"], "#FF5A1F"],
  ] },

  /* ── Type 3 · Hybrid ── */
  { element: "tracked-labels", fx: "tracked", rows: [
    ["Name pin", "name", ["streetDancers"], ["Ana · 21", "Lead dancer"], "#FFFFFF"],
    ["Price pin", "price", ["fashionModel"], ["Wrap dress", "$129"], "#FACC15"],
    ["Location pin", "location", ["openArms"], ["Sintra hills", "Portugal"], "#FF5A1F"],
    ["Checklist", "checks", ["gymTraining"], ["Warm-up", "Form", "Pace"], "#22C55E"],
    ["Mood tag", "mood", ["neonDance"], ["feeling: unstoppable"], "#FF2E88"],
    ["Gear specs", "specs", ["vloggerGimbal"], ["3-axis gimbal", "4K · 60 fps"], "#38BDF8"],
  ] },
  { element: "split-screen", fx: "split", rows: [
    ["Two halves", "halves", ["podcastHeadphones", "podcastGuest"]],
    ["Top and bottom", "stack", ["creatorPose", "creatorStudio"]],
    ["Three columns", "columns", ["streetDancers", "neonDance", "carNeon"]],
    ["Picture in picture", "pip", ["youtuberDesk", "laptopResearch"]],
    ["Diagonal split", "diagonal", ["rooftopSuit", "interviewSuit"]],
    ["Four grid", "grid", ["selfieVlog", "streetBlogger", "phoneRecorder", "vloggerGimbal"]],
    ["Sliding panels", "slide", ["sunsetRooftop", "openArms"]],
    ["Before / after", "beforeafter", ["broadcaster", "radioHost"], ["Before", "After"]],
    ["Frame collage", "frames", ["fashionModel", "creatorPose", "carNeon"]],
  ] },
  { element: "screen-inserts", fx: "screen", rows: [
    ["Chat on screen", "chat", ["phoneChat"], ["Can you edit this?", "On it — 10 min", "Perfect!"], "#22C55E"],
    ["Feed scroll", "feed", ["bedScroll"], [], "#E1306C"],
    ["Payment done", "pay", ["cityPhone"], ["$249.00", "Paid"], "#3B82F6"],
    ["Stats app", "stats", ["textingHands"], [], "#7C3AED"],
    ["Laptop window", "window", ["laptopResearch"], ["Campaign.final"], "#FF5A1F"],
    ["Notifications", "notify", ["videoCall"], ["New follower", "3 new comments", "Video is live"], "#FACC15"],
    ["Recording screen", "rec", ["phoneRecorder"], ["REC 00:14"], "#EF4444"],
    ["App card", "app", ["ringlightPhone"], ["Era AI", "Edit in minutes"], "#FF5A1F"],
  ] },
  { element: "mixed-media", fx: "mixed", rows: [
    ["Doodle crown", "crown", ["creatorStudio"], [], "#FACC15"],
    ["Sparkle doodles", "sparkles", ["streetBlogger"], [], "#FFFFFF"],
    ["Outline glow", "outline", ["neonDance"], [], "#FF2E88"],
    ["Polaroid frame", "polaroid", ["sunsetRooftop"], ["summer ’26"], "#FFFFFF"],
    ["Film strip", "film", ["vloggerGimbal"], [], "#111111"],
    ["Halftone frame", "halftone", ["fashionModel"], [], "#FF5A1F"],
    ["Paper cut-outs", "cutouts", ["creatorPose"], ["YUM"], "#22C55E"],
    ["Tape & notes", "notes", ["youtuberDesk"], ["to-do: post"], "#FDE68A"],
    ["Hand-drawn arrows", "arrows", ["openArms"], ["free"], "#FFFFFF"],
    ["Torn edge", "torn", ["carNeon"], ["after dark"], "#F5EFE6"],
  ] },
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const hybridSamples: readonly HybridSample[] = groups.flatMap((g) =>
  g.rows.map(([name, variant, clips, t, color]) => ({
    id: `${g.element}-${slug(name)}`,
    element: g.element,
    name,
    fx: g.fx,
    variant,
    clips,
    t,
    color,
  })),
);

export function samplesFor(element: HybridSample["element"]): readonly HybridSample[] {
  return hybridSamples.filter((s) => s.element === element);
}
