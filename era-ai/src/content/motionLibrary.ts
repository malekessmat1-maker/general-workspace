/**
 * Motion library: original, code-drawn motion styles grouped by the field they
 * suit. Each style is inspired by a reference the client approved (see
 * _progress/motion-references.md) but every frame is drawn by Era in code —
 * no third-party artwork is copied or shipped.
 */

export type SceneKind =
  | "kinetic-swap" | "kinetic-stack" | "marquee" | "bar-chart" | "line-chart" | "donut"
  | "phone-ui" | "product-spin" | "map-route" | "lower-third" | "logo-sting" | "shape-wipe"
  | "geo-grid" | "countdown" | "sale-burst" | "versus" | "breaking" | "collage"
  | "character" | "blob-3d" | "title-card" | "caption-hook" | "before-after" | "waveform"
  | "building" | "money" | "lyric" | "ui-cursor" | "scoreboard" | "whiteboard" | "steps" | "splash";

/** bg, ink, accent, second accent. */
export type SceneColors = readonly [string, string, string, string];

/** `v` picks a variant of the scene kind (a named variant, or an index) so styles sharing a kind still look different. */
export type SceneSpec = { kind: SceneKind; c: SceneColors; t?: readonly string[]; v?: string };

export type MotionCategoryId =
  | "general" | "youtubers" | "creators" | "editing" | "podcasts"
  | "marketing" | "agencies" | "ads" | "tech" | "beauty" | "fashion" | "food" | "fitness"
  | "realestate" | "finance" | "corporate" | "events" | "education"
  | "documentary" | "news" | "music" | "sports" | "gaming" | "film" | "abstract3d" | "characters";

export type MotionCategory = { id: MotionCategoryId; name: string; group: string; blurb: string };

export type MotionStyle = { id: string; category: MotionCategoryId; name: string; vibe: string; scene: SceneSpec };

export const motionCategories: readonly MotionCategory[] = [
  { id: "general", name: "General", group: "Works for everyone", blurb: "Versatile styles that suit any field — a safe, polished starting point." },
  { id: "youtubers", name: "YouTubers", group: "Creators", blurb: "Explainer graphics, B-roll inserts and channel intros." },
  { id: "creators", name: "Creators & short-form", group: "Creators", blurb: "Reels and TikTok edits: hooks, cut-outs, before/after, money shots." },
  { id: "editing", name: "Video editing", group: "Creators", blurb: "Transitions and edit tricks that make footage feel designed." },
  { id: "podcasts", name: "Podcasts", group: "Creators", blurb: "Clip packaging: captions, guest cards, waveforms and covers." },
  { id: "marketing", name: "Social marketing", group: "Brands & ads", blurb: "Scroll-stopping product posts and paid social ads." },
  { id: "agencies", name: "Agencies & showreels", group: "Brands & ads", blurb: "Showreel openers, brand-in-motion and studio identities." },
  { id: "ads", name: "Professional ads", group: "Brands & ads", blurb: "Hero product films: splashes, turntables, studio light." },
  { id: "tech", name: "Apps & SaaS", group: "Brands & ads", blurb: "Phone mockups, UI walkthroughs and feature reveals." },
  { id: "beauty", name: "Beauty & skincare", group: "Brands & ads", blurb: "Soft product moments and ingredient stories." },
  { id: "fashion", name: "Fashion & retail", group: "Brands & ads", blurb: "Sale typography, drops and lookbook motion." },
  { id: "food", name: "Food & drink", group: "Brands & ads", blurb: "Ingredient bursts, menu reveals and delivery promos." },
  { id: "fitness", name: "Fitness", group: "Brands & ads", blurb: "High-energy gym promos and athletic type." },
  { id: "realestate", name: "Real estate", group: "Business", blurb: "Property launches, floor plans and agent intros." },
  { id: "finance", name: "Finance & fintech", group: "Business", blurb: "Money, charts and banking-app motion." },
  { id: "corporate", name: "Corporate & B2B", group: "Business", blurb: "Brand films, presentations and pitch openers." },
  { id: "events", name: "Events & launches", group: "Business", blurb: "Conference promos, countdowns and save-the-dates." },
  { id: "education", name: "Education", group: "Business", blurb: "Friendly explainers for courses and onboarding." },
  { id: "documentary", name: "Documentary & maps", group: "Media & entertainment", blurb: "Map flights, routes and history explainers." },
  { id: "news", name: "News", group: "Media & entertainment", blurb: "Breaking-news packages, headline collages and tickers." },
  { id: "music", name: "Music & lyrics", group: "Media & entertainment", blurb: "Lyric typography, release promos and visualisers." },
  { id: "sports", name: "Sports", group: "Media & entertainment", blurb: "Match-day graphics, goal moments and team packages." },
  { id: "gaming", name: "Gaming & esports", group: "Media & entertainment", blurb: "Tournament packages, versus screens and stream graphics." },
  { id: "film", name: "Film titles", group: "Media & entertainment", blurb: "Title sequences and trailer typography." },
  { id: "abstract3d", name: "3D & abstract", group: "Styles", blurb: "Loops for intros, backgrounds and brand worlds." },
  { id: "characters", name: "Character animation", group: "Styles", blurb: "Mascots and characters that carry a story." },
];

type Row = readonly [name: string, vibe: string, kind: SceneKind, c: SceneColors, t?: readonly string[], v?: string];

const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const rows: Record<MotionCategoryId, readonly Row[]> = {
  general: [
    ["Clean Kinetic", "Big confident words that swap on the beat. Works on any topic.", "kinetic-swap", ["#0E0E10", "#FFFFFF", "#FF5A1F", "#2B2B30"], ["Plan", "Build", "Launch", "Step"]],
    ["Name Tag", "A tidy lower third that slides in and out of the way.", "lower-third", ["#1A1D24", "#FFFFFF", "#3A86FF", "#0F1115"], ["Alex Morgan", "Founder, Studio North"]],
    ["Logo Sting", "Your mark draws itself, glows once and settles.", "logo-sting", ["#08080A", "#FFFFFF", "#7C5CFF", "#2A1F66"], ["northwind"]],
    ["Chart Build", "Bars rise, the headline number lands.", "bar-chart", ["#F5F4F0", "#111111", "#FF5A1F", "#D9D5CC"], ["+48%", "Growth this year"]],
    ["Shape Wipe", "Colour panels carry one scene into the next.", "shape-wipe", ["#FFD23F", "#111111", "#3A86FF", "#FF5A5F"], ["Next"]],
    ["Hook Captions", "Short-form hook with a progress bar and a pop sticker.", "caption-hook", ["#121212", "#FFFFFF", "#FACC15", "#FF3D57"], ["Wait for", "the end"]],
    ["Route Map", "A route draws across a clean map with two pins.", "map-route", ["#E9E4D8", "#1F2937", "#E4572E", "#C9D8C5"], ["Lisbon", "Tokyo"]],
    ["Three Steps", "Numbered steps appear one by one, joined by a line.", "steps", ["#F7F7F5", "#16161A", "#2563EB", "#E2E8F0"], ["Plan", "Shoot", "Post"]],
    ["App Showcase", "A phone floats in and the interface builds itself.", "phone-ui", ["#EEF1F5", "#0F172A", "#2563EB", "#FFFFFF"], ["Today"]],
    ["Glass Orbit", "Soft glossy shapes orbiting in the dark. A calm intro loop.", "blob-3d", ["#0B0B12", "#FFFFFF", "#8B5CF6", "#22D3EE"], undefined, "blob"],
  ],
  youtubers: [
    ["Idea Bulb", "Marker-drawn bulb and arrows for a big-idea intro.", "whiteboard", ["#FBFAF7", "#151515", "#F43F5E", "#FDE68A"], ["ideas → content"]],
    ["Halftone Diagram", "Sun-ray diagram on black with halftone cut-outs.", "collage", ["#111111", "#F5F0E6", "#FACC15", "#3F3F46"], ["FOCUS"]],
    ["Who Owns It", "Documentary collage: buildings, stamps and red marks.", "collage", ["#ECE8E1", "#1B1B1B", "#B91C1C", "#C9C2B4"], ["WHO OWNS", "IT?"]],
    ["Desk Explainer", "Flat character at a desk, charts popping beside them.", "character", ["#F1E9DD", "#1F2937", "#F97316", "#38BDF8"], ["Here’s why"], "desk"],
    ["Yellow Story", "Bold yellow and black panels for punchy chapters.", "shape-wipe", ["#FFD400", "#111111", "#111111", "#FFFFFF"], ["Chapter 2"]],
    ["Big Number", "One statistic rolling up, full screen.", "money", ["#0F172A", "#F8FAFC", "#22C55E", "#1E293B"], ["2,400,000", "views"]],
    ["Late-Night Study", "Moody blue character scene for storytime videos.", "character", ["#1E2A5A", "#E0E7FF", "#FBBF24", "#3B4A8C"], ["3:00 AM"], "laptop"],
    ["3-Step Strategy", "Dark cards revealing a numbered framework.", "steps", ["#0B1020", "#F1F5F9", "#38BDF8", "#1E293B"], ["Hook", "Value", "Ask"]],
  ],
  creators: [
    ["Brain Modes", "Minimal white with one bold word and a wiggle line.", "kinetic-swap", ["#F7F7F7", "#111111", "#E11D48", "#D4D4D8"], ["brains", "focus", "flow", "MODE"]],
    ["Audience Counter", "Dark red stat card with a live-ticking counter.", "money", ["#140808", "#FFFFFF", "#EF4444", "#3F0D0D"], ["458,790", "their audience"]],
    ["Gallery Frame", "A framed cut-out with a sweeping black band.", "collage", ["#EDEDED", "#111111", "#111111", "#FFFFFF"], ["The truth"]],
    ["Neon Scale", "Glowing green type with plus-signs on deep black.", "kinetic-stack", ["#05140D", "#B6F5C8", "#22C55E", "#0A2A1A"], ["SCALE"]],
    ["Money Drop", "Bills flying past a clean headline.", "money", ["#EFEFEC", "#141414", "#16A34A", "#C7D2C1"], ["$1,000,000", "you’re making"]],
    ["City Flow", "Grainy black and white with huge stacked words.", "marquee", ["#111111", "#F2F2F2", "#F2F2F2", "#2A2A2A"], ["CITY", "FLOW"]],
    ["Time Spent", "Clock and slab type for a ‘how long it took’ hook.", "countdown", ["#F2EFEA", "#111111", "#DC2626", "#D6D0C4"], ["2", "YEARS", "spent on it"]],
    ["Mood Poster", "Torn-paper poster type, set the mood fast.", "lyric", ["#ECE6DA", "#151515", "#C81E1E", "#B8AE9C"], ["LET", "ME", "GET", "THE", "MOOD"]],
  ],
  editing: [
    ["Transition Called", "Text tracked into the cut as the shot changes.", "before-after", ["#7A8B99", "#FFFFFF", "#F59E0B", "#34495E"], ["this", "transition"]],
    ["Orbit Transition", "The title orbits into frame and whips out.", "kinetic-stack", ["#14261C", "#FFFFFF", "#FF7A1A", "#2F4A3A"], ["ORBIT"]],
    ["Coffee Cut", "Tutorial-style title over a warm graded shot.", "caption-hook", ["#3B2A20", "#FFF7E6", "#FDBA3B", "#7C4A2D"], ["coffee", "effect"]],
    ["Parallax Ball", "A shape flies through layers, parallax style.", "blob-3d", ["#BFD6A0", "#1F2D10", "#D9F99D", "#7FA65A"], undefined, "spheres"],
    ["Paper Rip", "Green-screen paper tear reveals the next scene.", "shape-wipe", ["#2BDE3B", "#111111", "#F1EFEA", "#0F7A1E"], ["rip"]],
    ["One-Shot", "A long take with a title that rides the move.", "title-card", ["#6B8FB5", "#FFFFFF", "#FBCFE8", "#2C4058"], ["One Shot", "transition"]],
    ["Elevator Cut", "Floors counting as the scene drops into the next.", "countdown", ["#1C1C1C", "#F5F5F5", "#FACC15", "#3A3A3A"], ["3", "2", "1", "floor"]],
    ["Timeline Collage", "Editor timeline with clips snapping into place.", "ui-cursor", ["#18181B", "#E4E4E7", "#22C55E", "#27272A"], ["Export"]],
  ],
  podcasts: [
    ["Mic Badge", "Round cover badge with a pulsing mic.", "waveform", ["#1D2B3A", "#F5E6C8", "#F5E6C8", "#2E4155"], ["The Show"]],
    ["The One Question", "Guest hook with a highlighted keyword.", "caption-hook", ["#171717", "#FFFFFF", "#38BDF8", "#0EA5E9"], ["the one", "question"]],
    ["Quality > Quantity", "Guest card with a two-word callout.", "lower-third", ["#262626", "#FFFFFF", "#F97316", "#111111"], ["Quality", "> quantity"]],
    ["Hard Truth", "Big red keyword landing under the speaker.", "caption-hook", ["#0F0F10", "#FFFFFF", "#F43F5E", "#7F1D1D"], ["it isn’t", "hard?"]],
    ["Podcast Stamp", "Chunky black-and-white show logo slam.", "logo-sting", ["#0D0D0D", "#FFFFFF", "#FFFFFF", "#333333"], ["the point"]],
    ["Business Podcast", "Warm serif title card over a soft wave.", "waveform", ["#3A2F2A", "#F3E9DC", "#D4A373", "#5A4A40"], ["Business Podcast"]],
    ["Coming Soon", "Neon sign flicker for an episode teaser.", "title-card", ["#0E0E14", "#FFFFFF", "#F472B6", "#1F1F2E"], ["Coming soon", "new episode"]],
    ["Hey Hey", "Pink bold type with a voice waveform.", "waveform", ["#F472B6", "#111111", "#111111", "#FBCFE8"], ["HEY, HEY!"]],
  ],
  marketing: [
    ["Drink Drink", "Repeating headline stack behind a hero bottle.", "kinetic-stack", ["#3B82F6", "#FFFFFF", "#DBEAFE", "#1D4ED8"], ["DRINK"]],
    ["Are You Ready", "Fruit slices burst around a bold question.", "splash", ["#16A34A", "#FFFFFF", "#F43F5E", "#FDE68A"], ["Are you ready?"], "ball"],
    ["Try Something New", "Hot-pink headline with a product pop.", "sale-burst", ["#EC4899", "#FFFFFF", "#FDE047", "#BE185D"], ["NEW", "try it"]],
    ["No Sugar Grid", "A grid of packs flipping with a claim.", "geo-grid", ["#F97316", "#FFFFFF", "#DC2626", "#FDE68A"], ["NO SUGAR"]],
    ["Citrus Pop", "Orange slices orbiting a can, juicy colour.", "splash", ["#FB923C", "#FFFFFF", "#FACC15", "#EA580C"], ["Fresh"], "can"],
    ["Notification", "A phone buzzes on a desk with your offer.", "phone-ui", ["#2A2522", "#F5F5F4", "#22C55E", "#57534E"], ["New offer"]],
    ["Can Character", "Illustrated can bouncing in a flat colour world.", "product-spin", ["#F9A8D4", "#1E1B4B", "#6366F1", "#F59E0B"], ["SPARK"], "can"],
    ["Tiled Promo", "Tiles slide to reveal a product and a price.", "sale-burst", ["#F5D0C5", "#3F1D1D", "#E11D48", "#FFF1EB"], ["-20%", "today"]],
  ],
  agencies: [
    ["Floating Cards", "Glass cards drifting in 3D, case studies inside.", "phone-ui", ["#101418", "#E5E7EB", "#A3E635", "#1F2937"], ["Case 04"]],
    ["Brand In Motion", "Wide horizon with a confident title.", "title-card", ["#2B3A4A", "#FFFFFF", "#FCD34D", "#506274"], ["OUR BRAND.", "IN MOTION."]],
    ["Design Brands", "Coloured slabs flipping through a portfolio.", "shape-wipe", ["#0B0B0B", "#FFFFFF", "#6366F1", "#F43F5E"], ["design"]],
    ["Horizon Glow", "A dark planet edge lighting up for a reel opener.", "logo-sting", ["#05050A", "#FFFFFF", "#6D28D9", "#1E1B4B"], ["showreel"]],
    ["Services List", "Stacked service words scrolling past a reel.", "kinetic-stack", ["#0E0E0E", "#F5F5F5", "#FACC15", "#262626"], ["BRANDING"]],
    ["Logo Orbit", "Client marks circling a central word.", "geo-grid", ["#F4F4F5", "#111111", "#111111", "#D4D4D8"], ["Push"]],
    ["Showreel Neon", "Bold reel type with a neon underline.", "marquee", ["#0F0F12", "#FFFFFF", "#A3E635", "#1A1A20"], ["SHOW", "REEL"]],
    ["Year in Reel", "Big year numerals with work flashing behind.", "title-card", ["#0E3B2E", "#E7F8EE", "#34D399", "#0A2A20"], ["Showreel", "2026"]],
  ],
  ads: [
    ["Perfume Hero", "Golden bottle on a mirrored floor, slow light sweep.", "product-spin", ["#3A2E22", "#F5E7C9", "#C8A15A", "#7A5C33"], ["S"], "perfume"],
    ["Serum Splash", "Dropper bottle with liquid bursting around it.", "product-spin", ["#151515", "#F5F5F5", "#D97706", "#78350F"], ["SERUM"], "dropper"],
    ["Water Burst", "Can twisting through a water splash.", "splash", ["#0B1A24", "#E0F2FE", "#38BDF8", "#0EA5E9"], ["ICE COLD"], "can"],
    ["Studio Turntable", "Product turning under soft studio light.", "product-spin", ["#2B2B2B", "#F2F2F2", "#9CA3AF", "#525252"], ["NOIR"], "bottle"],
    ["Frost Can", "Icy can with sparkles in a cool spotlight.", "product-spin", ["#1E293B", "#F8FAFC", "#93C5FD", "#334155"], ["FROST"], "can"],
    ["Candy Cans", "Colourful cans tumbling in a pop world.", "geo-grid", ["#E879F9", "#1E1B4B", "#22D3EE", "#FDE047"], ["POP"]],
    ["Snack Swirl", "A jar spinning on a hypnotic blue swirl.", "product-spin", ["#2563EB", "#FFFFFF", "#F97316", "#93C5FD"], ["CRUNCH"], "jar"],
    ["Headphone Reveal", "Tech product rising out of teal darkness.", "product-spin", ["#0F2A2E", "#E6FFFA", "#2DD4BF", "#134E4A"], ["AIR"], "headphones"],
  ],
  tech: [
    ["Card Fan", "Phone with cards fanning out of the screen.", "phone-ui", ["#F5F5F7", "#111827", "#EC4899", "#FFFFFF"], ["Wallet"]],
    ["Dark Feed", "Dark-mode app in acid green on black.", "phone-ui", ["#0A0A0A", "#E5E5E5", "#A3E635", "#171717"], ["Activity"]],
    ["Hand Held", "A hand holds the phone, UI pops out in colour.", "phone-ui", ["#FDE047", "#111111", "#EF4444", "#FFFFFF"], ["Order"]],
    ["Manage Anything", "Vertical type beside a scrolling app.", "kinetic-swap", ["#E5E5E5", "#111111", "#111111", "#BDBDBD"], ["Manage", "Plan", "Ship", "Track"]],
    ["Invest Flow", "Gradient promo with a chart inside the app.", "line-chart", ["#7C3AED", "#FFFFFF", "#F472B6", "#4C1D95"], ["+18.4%", "your portfolio"]],
    ["Hello Screen", "Friendly greeting UI on a soft glow.", "ui-cursor", ["#4338CA", "#EEF2FF", "#F59E0B", "#312E81"], ["Hello, Julian"]],
    ["Wallet Hand", "Real-hand feel with a balance counting up.", "money", ["#1F2937", "#F9FAFB", "#A78BFA", "#374151"], ["$4,210", "balance"]],
    ["Purple Launch", "App icon popping out of a purple stage.", "logo-sting", ["#5B21B6", "#FFFFFF", "#C4B5FD", "#2E1065"], ["launch"]],
  ],
  beauty: [
    ["Lipstick Bloom", "Pink petals drifting around a lipstick.", "product-spin", ["#F9D5E5", "#4A1D35", "#DB2777", "#FBCFE8"], ["ROUGE"], "lipstick"],
    ["Serum Row", "Rows of droppers sliding into focus.", "product-spin", ["#3C4A3E", "#EEF2EA", "#A3B18A", "#59665A"], ["SERUM"], "dropper"],
    ["Sweet Toner", "Pastel pack with bubbly type.", "sale-burst", ["#FCE7F3", "#831843", "#F472B6", "#FFFFFF"], ["HYDRATE", "toner"]],
    ["Juicy Tint", "Fruit pieces bouncing around a lip tint.", "splash", ["#FDA4AF", "#4C0519", "#E11D48", "#FED7AA"], ["JUICY"], "ball"],
    ["Ingredient Story", "Bottle with ingredients labelled one by one.", "steps", ["#F2E8DF", "#3D2B1F", "#B45309", "#E7D7C9"], ["Niacin", "Zinc", "Aloe"]],
    ["Natural Glass", "Amber glass bottle with soft botanicals.", "product-spin", ["#FBEFE3", "#3A2412", "#C2410C", "#FED7AA"], ["PURE"], "pump"],
    ["Garden Shot", "Product in grass under a slow sun.", "product-spin", ["#C7D9B7", "#1F3A1A", "#F5F5DC", "#7FA36B"], ["GREEN"], "tube"],
    ["Only Type", "Huge word stacked behind a jar.", "kinetic-stack", ["#0F3D35", "#E7F5EF", "#E7F5EF", "#14524A"], ["ONLY"]],
  ],
  fashion: [
    ["Sale Stack", "Cut-out model on a loud repeating SALE.", "sale-burst", ["#EF4444", "#FFFFFF", "#FACC15", "#991B1B"], ["SALE", "up to 50%"]],
    ["Orange Repeat", "SALE stacked in orange behind a figure.", "kinetic-stack", ["#FFEDD5", "#C2410C", "#FB923C", "#FED7AA"], ["SALE"]],
    ["Black Friday Ring", "Type spinning in a ring around a duo.", "lyric", ["#0B0B0B", "#D9F99D", "#A3E635", "#1F1F1F"], ["BLACK", "FRIDAY", "SALE", "NOW"]],
    ["Number Cut", "A giant numeral with a figure stepping through.", "kinetic-swap", ["#F5F5F4", "#111111", "#111111", "#D6D3D1"], ["8", "9", "10", "drop"]],
    ["Split Letters", "S-A-L-E split on a clean grid.", "geo-grid", ["#FFFFFF", "#111111", "#111111", "#E5E5E5"], ["SALE"]],
    ["Type Halo", "Circular text orbiting a model shot.", "lyric", ["#E5E7EB", "#1E3A8A", "#2563EB", "#FFFFFF"], ["NEW", "SEASON", "OUT", "NOW"]],
    ["On The Move", "Huge outlined words behind motion blur.", "marquee", ["#D4D4D4", "#111111", "#111111", "#A3A3A3"], ["ON THE", "MOVE"]],
    ["Grid Lookbook", "Red editorial frames cycling outfits.", "shape-wipe", ["#DC2626", "#FFFFFF", "#FFFFFF", "#7F1D1D"], ["Lookbook"]],
  ],
  food: [
    ["Crispy Crunch", "Repeated headline behind a stacked burger.", "kinetic-stack", ["#7C2D12", "#FDE68A", "#F59E0B", "#9A3412"], ["CRISPY"]],
    ["Stacked Burger", "Layers dropping into a perfect stack.", "splash", ["#16A34A", "#FFFFFF", "#F97316", "#FACC15"], ["Stacked"], "burger"],
    ["Floating Build", "Burger parts floating apart and back.", "splash", ["#FDBA74", "#431407", "#DC2626", "#FED7AA"], ["BIG"], "burger"],
    ["Wrap Spin", "A wrap spinning with ingredients flying.", "splash", ["#BBF7D0", "#14532D", "#F97316", "#FDE047"], ["Fresh"], "plate"],
    ["Sizzle Plate", "Steam and heat over a hot plate.", "splash", ["#EA580C", "#FFFFFF", "#FACC15", "#9A3412"], ["Sizzle"], "bowl"],
    ["Bakery Ride", "Hand-drawn character delivering a pastry.", "character", ["#FAF3E3", "#2F2A23", "#2563EB", "#E9D8B4"], ["Delivery"], "scooter"],
    ["Dessert Drop", "A slice dropping onto a cream background.", "sale-burst", ["#FEF3C7", "#422006", "#F59E0B", "#FFFFFF"], ["It’s back"]],
    ["Ice Cream Tub", "Tub with toppings orbiting around it.", "splash", ["#FB923C", "#FFFFFF", "#7C2D12", "#FEF3C7"], ["Scoop"], "bowl"],
  ],
  fitness: [
    ["Drive Fitness", "Tape-type banners crossing a bold mark.", "marquee", ["#111111", "#FFFFFF", "#DC2626", "#1F1F1F"], ["DRIVE", "FITNESS"]],
    ["Ring of Words", "Circular motivational type on black.", "lyric", ["#0A0A0A", "#F5F5F5", "#FACC15", "#262626"], ["NO", "DAYS", "OFF", "GO"]],
    ["Pastel Mover", "Flat character stretching on soft pink.", "character", ["#FBE4E4", "#3F1D2B", "#E11D48", "#F9A8D4"], ["Stretch"], "wave"],
    ["Pull-Up Count", "Rep counter ticking beside a figure.", "countdown", ["#FCE7F3", "#831843", "#DB2777", "#FBCFE8"], ["10", "9", "8", "reps"]],
    ["Energy Glow", "Yellow glow and slab type for intensity.", "kinetic-swap", ["#111111", "#FACC15", "#FACC15", "#262626"], ["ENERGY", "POWER", "SPEED", "FOCUS"]],
    ["Chase", "Motion-blurred runner with one word.", "title-card", ["#94A3B8", "#FFFFFF", "#F8FAFC", "#475569"], ["CHASE", "every mile"]],
    ["On Repeat", "Teal stacked type for class schedules.", "kinetic-stack", ["#0D9488", "#ECFEFF", "#ECFEFF", "#115E59"], ["ON REPEAT"]],
    ["Kettle On", "Big playful type on red for a promo.", "sale-burst", ["#EF4444", "#FFFFFF", "#111111", "#B91C1C"], ["KETTLE", "ON!"]],
  ],
  realestate: [
    ["Tower Launch", "Line-drawn tower rising with a price tag.", "building", ["#F1F5F9", "#0F172A", "#C2A15A", "#CBD5E1"], ["Marvella", "from $450k"]],
    ["Golden Hour", "A tower lit by a sunset ring.", "building", ["#1E1B2E", "#FDE68A", "#F59E0B", "#3B2F4A"], ["Skyline", "now selling"]],
    ["Modern Villa", "Clean villa facade with floors highlighting.", "building", ["#E7E5E4", "#1C1917", "#57534E", "#D6D3D1"], ["Villa 21", "4 bed · 3 bath"]],
    ["Floor Plan", "Plan view drawing room by room.", "whiteboard", ["#FFFFFF", "#111827", "#0EA5E9", "#E5E7EB"], ["Living room"]],
    ["68 Units", "Big number counting over the building.", "money", ["#E7DCCB", "#2A2118", "#8B5E34", "#CDBBA0"], ["68", "units left"]],
    ["Vision", "Warm-dusk card with a tagline.", "title-card", ["#2D2A26", "#F5EFE6", "#D6A75C", "#4A453E"], ["Great spaces", "begin with a vision"]],
    ["City In Hand", "Paper-cut skyline held in one hand.", "collage", ["#F4EFE6", "#1F2937", "#3B82F6", "#D6CFC2"], ["Invest"]],
    ["Masterplan Map", "A site plan with plots lighting up.", "map-route", ["#EEF2E6", "#14532D", "#16A34A", "#BBD8A3"], ["Phase 1", "Phase 2"]],
  ],
  finance: [
    ["Progress Bar", "A savings bar filling to a goal.", "bar-chart", ["#000000", "#E5E5E5", "#22C55E", "#171717"], ["$53,818", "saved"]],
    ["Candle Chart", "Trading candles flickering in purple.", "line-chart", ["#0F0A1F", "#EDE9FE", "#A78BFA", "#1E1B2E"], ["+3.2%", "today"]],
    ["Start Saving", "Collage coins and a call to action.", "collage", ["#F5F1EA", "#1C1917", "#16A34A", "#D6CFC2"], ["START", "SAVING"]],
    ["Coil Glow", "Sculpted coil lit in orange.", "blob-3d", ["#18181B", "#FAFAFA", "#F97316", "#3F3F46"], undefined, "rings"],
    ["Percent Card", "One clean percentage on graphite.", "line-chart", ["#1F1F1F", "#FFFFFF", "#22C55E", "#2E2E2E"], ["+13.52%", "return"]],
    ["Coin Phone", "Coins floating out of a banking app.", "phone-ui", ["#EEF2F7", "#0F172A", "#16A34A", "#FFFFFF"], ["Savings"]],
    ["Billion Build", "Big money number rising up a tower.", "money", ["#F3F4F6", "#111827", "#7C3AED", "#D1D5DB"], ["$1,163,684,337", "and counting"]],
    ["Money Bag", "Bold red bag with a dollar sign pop.", "sale-burst", ["#DC2626", "#FFFFFF", "#111111", "#7F1D1D"], ["$", "get paid"]],
  ],
  corporate: [
    ["Brand Film", "Wide landscape with a calm statement.", "title-card", ["#3B4C5C", "#FFFFFF", "#93C5FD", "#1E2A36"], ["Our brand.", "In motion."]],
    ["Welcome Type", "Blue headline typing into the conversation.", "kinetic-swap", ["#1D4ED8", "#FFFFFF", "#BFDBFE", "#1E3A8A"], ["Welcome", "to the", "conversation", "Hello"]],
    ["People First", "Icon of a team glowing on deep blue.", "logo-sting", ["#0B1640", "#FFFFFF", "#60A5FA", "#1E3A8A"], ["for teams"]],
    ["Dashboard Tiles", "Green tiles flipping with metrics.", "geo-grid", ["#0F5132", "#ECFDF5", "#86EFAC", "#14713F"], ["Q3"]],
    ["Strategy Stack", "Isometric block with service labels.", "steps", ["#E5E7EB", "#111827", "#3B82F6", "#FFFFFF"], ["Strategy", "Design", "Data"]],
    ["Into Focus", "Lines converging on one word.", "logo-sting", ["#E9EDE7", "#1F2937", "#1F2937", "#C9D1C4"], ["into"]],
    ["Let’s Talk", "Bold blue title with a client success list.", "steps", ["#1E40AF", "#FFFFFF", "#93C5FD", "#1E3A8A"], ["Brief", "Build", "Grow"]],
    ["Make It Alive", "A thin wave tracing across navy.", "line-chart", ["#0A1A4F", "#E0E7FF", "#60A5FA", "#13246B"], ["make it alive", ""]],
  ],
  events: [
    ["Con Typography", "Huge cropped letters for a summit.", "marquee", ["#111111", "#F43F5E", "#F43F5E", "#2A2A2A"], ["CON", "2026"]],
    ["Fired Up", "Cutlery and type bursting for a food fest.", "sale-burst", ["#F97316", "#FFFFFF", "#FDE047", "#C2410C"], ["FIRED", "UP"]],
    ["Save The Date", "Deep red card with a stamped date.", "countdown", ["#7F1D1D", "#FEE2E2", "#FCA5A5", "#991B1B"], ["26", "APR", "save the date"]],
    ["Residents Night", "Lineup poster stacking names.", "kinetic-stack", ["#EA580C", "#111111", "#111111", "#FDBA74"], ["RESIDENTS"]],
    ["What We Do", "Colour blocks shuffling behind a slogan.", "shape-wipe", ["#2563EB", "#FFFFFF", "#F59E0B", "#EF4444"], ["This is", "what we do"]],
    ["Coming Soon Timer", "Live countdown on a warm photo tone.", "countdown", ["#3F3A34", "#FFFFFF", "#FCD34D", "#57534E"], ["02", "08", "45", "starts in"]],
    ["4 Days To Go", "Big number with a ticking dial.", "countdown", ["#0F172A", "#F8FAFC", "#38BDF8", "#1E293B"], ["4", "3", "2", "days to go"]],
    ["Postcard Date", "Aerial postcard with a date stamp.", "title-card", ["#5C6B57", "#FFFFFF", "#FDE68A", "#3F4A3B"], ["26.04.2026", "stay tuned"]],
  ],
  education: [
    ["Classroom Chat", "Flat student with floating app icons.", "character", ["#F3F4F6", "#1F2937", "#EC4899", "#60A5FA"], ["Ask me"], "wave"],
    ["Lab Teacher", "Science teacher at a chalkboard.", "whiteboard", ["#1F3D2B", "#ECFDF5", "#FDE68A", "#2F5A40"], ["E = mc²"]],
    ["Big Idea Map", "Concept map lighting up on black and yellow.", "collage", ["#111111", "#F5F5F4", "#FACC15", "#3F3F46"], ["THINK"]],
    ["Bookworm", "A character reading as words fly out.", "character", ["#E9D79B", "#2B2112", "#7C3AED", "#C9B26A"], ["Chapter 1"], "book"],
    ["Maker Desk", "Busy teal workshop scene.", "character", ["#14B8A6", "#042F2E", "#FDE047", "#0F766E"], ["Build it"], "desk"],
    ["Network Nodes", "People linked by drawing lines.", "map-route", ["#1C1C1E", "#F4F4F5", "#22C55E", "#3F3F46"], ["You", "Mentor"]],
    ["Open Mind", "Profile head opening with shapes.", "character", ["#FFFFFF", "#1F2937", "#F59E0B", "#38BDF8"], ["Curious?"], "walk"],
    ["Night Study", "Student at a desk under the stars.", "character", ["#1E1B4B", "#E0E7FF", "#F472B6", "#312E81"], ["Focus"], "laptop"],
  ],
  documentary: [
    ["Ship Route", "Vintage chart with a ship sailing a dotted line.", "map-route", ["#EADFC8", "#3B2A17", "#9A3412", "#D4C4A5"], ["Lisbon", "Goa"]],
    ["Country Glow", "A country lifts off a dark map with a red rim.", "map-route", ["#1F2326", "#E5E7EB", "#EF4444", "#3A4046"], ["Delhi", "Mumbai"]],
    ["Red Territory", "Region fills red with leader-line labels.", "map-route", ["#2B2B2B", "#F5F5F5", "#DC2626", "#4B4B4B"], ["North", "South"]],
    ["Green Atlas", "Clean green map with a pulsing pin.", "map-route", ["#15803D", "#F0FDF4", "#FDE047", "#22C55E"], ["Capital", "Coast"]],
    ["Desert Relief", "Warm relief map with dusty routes.", "map-route", ["#B88746", "#2A1A0A", "#7C2D12", "#D6A86A"], ["Cairo", "Riyadh"]],
    ["Night Lights", "Dark globe with city lights connecting.", "map-route", ["#0B1220", "#E0E7FF", "#60A5FA", "#1E293B"], ["London", "New York"]],
    ["Bold Label", "Huge country label over satellite tones.", "title-card", ["#1E3A5F", "#FFFFFF", "#EF4444", "#2C5282"], ["EMPIRE", "a history"]],
    ["Relief Route", "Mountain terrain with a red path.", "map-route", ["#9CA3AF", "#111827", "#DC2626", "#D1D5DB"], ["Base", "Summit"]],
  ],
  news: [
    ["Globe Package", "Spinning rings and a breaking banner.", "breaking", ["#0B1A3A", "#FFFFFF", "#DC2626", "#1E3A8A"], ["BREAKING NEWS", "Markets rally as rates hold"]],
    ["Newspaper Spin", "A paper spinning in and landing.", "collage", ["#E5E5E5", "#111111", "#111111", "#BDBDBD"], ["EXTRA"]],
    ["Hold The Front Page", "Reader behind a paper, headline pops.", "collage", ["#F5D0E0", "#1F1F1F", "#DB2777", "#FFFFFF"], ["TODAY"]],
    ["Torn Headlines", "Collage of torn headlines and red marks.", "collage", ["#F1EFEA", "#1B1B1B", "#DC2626", "#CFCAC0"], ["REPORT"]],
    ["World Mono", "Monochrome texture with a red strike.", "breaking", ["#2B2B2B", "#F5F5F5", "#EF4444", "#3F3F3F"], ["WORLD", "Live coverage continues"]],
    ["Red Alert", "Glowing red symbol in blue light.", "logo-sting", ["#0A1430", "#FFFFFF", "#EF4444", "#1E2A5A"], ["alert"]],
    ["Market Ticker", "Breaking bar over a stock chart.", "breaking", ["#0B1B2B", "#E2E8F0", "#22C55E", "#12324A"], ["MARKETS", "S&P +1.2% · NASDAQ +0.9%"]],
    ["Planet Open", "Cool blue planet with orbit rings.", "breaking", ["#020617", "#E0F2FE", "#38BDF8", "#0C4A6E"], ["WORLD NEWS", "Tonight at nine"]],
  ],
  music: [
    ["Knock Ring", "Words spinning in a ring.", "lyric", ["#0A0F1F", "#FFFFFF", "#60A5FA", "#1E293B"], ["KNOCK", "KNOCK", "WHO’S", "THERE"]],
    ["Out Of My Mind", "Stacked lyrics with one word flipped.", "lyric", ["#0B0B0B", "#FFFFFF", "#EF4444", "#262626"], ["I WAS", "OUT", "OF MY", "MIND"]],
    ["Talkin’ Again", "Big brutal lyric type on a portrait.", "kinetic-stack", ["#1C1C1C", "#FFFFFF", "#FFFFFF", "#333333"], ["AGAIN"]],
    ["Rumble", "Letters bouncing out of place.", "lyric", ["#000000", "#FFFFFF", "#FFFFFF", "#1A1A1A"], ["RUM", "BLE", "RUM", "BLE"]],
    ["River Stole", "Heavy lyric slab on white.", "kinetic-swap", ["#FFFFFF", "#111111", "#111111", "#E5E5E5"], ["THE RIVER", "STOLE", "THE GOODS", "AGAIN"]],
    ["Wake Up", "Warped red letters over line art.", "lyric", ["#3B0A0A", "#FCA5A5", "#EF4444", "#7F1D1D"], ["WAKE", "UP", "WAKE", "UP"]],
    ["3D Pop Type", "Extruded purple letters bouncing.", "kinetic-stack", ["#FDE047", "#7E22CE", "#C026D3", "#FEF08A"], ["I’M"]],
    ["Burn Baby", "Colour-shifting lyric poster.", "marquee", ["#111111", "#FDE047", "#EC4899", "#22D3EE"], ["BURN", "BABY"]],
  ],
  sports: [
    ["Goal Repeat", "GOAL! stacked with a slam.", "scoreboard", ["#F97316", "#111111", "#FFFFFF", "#C2410C"], ["GOAL!", "2 – 1"]],
    ["Motion Runner", "Sprinter streaking past giant type.", "kinetic-stack", ["#F3F4F6", "#111111", "#F97316", "#D1D5DB"], ["MOTION"]],
    ["Hoop Net", "Wire hoop spinning in the dark.", "blob-3d", ["#0B1220", "#E2E8F0", "#60A5FA", "#1E293B"], undefined, "hoop"],
    ["Stakes Up", "Green type with a bouncing ball.", "scoreboard", ["#FFFFFF", "#16A34A", "#16A34A", "#DCFCE7"], ["STAKES UP", "match day"]],
    ["Goal Doodle", "Hand-drawn goal word with a scribble ball.", "whiteboard", ["#F5F1E6", "#14532D", "#16A34A", "#D9D2BF"], ["GOAL"]],
    ["Club Block", "Red block type for a club announcement.", "versus", ["#DC2626", "#FFFFFF", "#111111", "#7F1D1D"], ["HOME", "AWAY"]],
    ["Basket Swish", "Ball dropping into a red hoop.", "scoreboard", ["#2563EB", "#FFFFFF", "#F97316", "#1D4ED8"], ["SWISH", "+3"]],
    ["Hoop Minimal", "Orange ball and net on black.", "scoreboard", ["#0A0A0A", "#FFFFFF", "#F97316", "#262626"], ["GAME DAY", "7:30 PM"]],
  ],
  gaming: [
    ["1 vs 5", "Red silhouettes lining up for a clutch.", "versus", ["#0A0A0A", "#FFFFFF", "#DC2626", "#1F1F1F"], ["1", "5"]],
    ["Victory", "Blue victory banner for tournament wins.", "kinetic-swap", ["#1E3A8A", "#FFFFFF", "#60A5FA", "#172554"], ["VICTORY", "GG", "WIN", "MVP"]],
    ["Fearless", "Purple masked hero with glitch type.", "title-card", ["#2E1065", "#F5F3FF", "#A78BFA", "#4C1D95"], ["SANS PEUR", "season 3"]],
    ["Poster Wall", "A wall of team graphics flipping.", "geo-grid", ["#111111", "#F5F5F5", "#A3E635", "#EF4444"], ["GG"]],
    ["Game Day", "Neon pink game-day poster.", "versus", ["#2A0A1E", "#FFFFFF", "#EC4899", "#4A0F35"], ["TEAM A", "TEAM B"]],
    ["Neon Swipe", "Cyan and violet light swiping a hero.", "shape-wipe", ["#1E1B4B", "#FFFFFF", "#22D3EE", "#A855F7"], ["ROUND 2"]],
  ],
  film: [
    ["Red Slashes", "Orange-red title cut by slashes.", "title-card", ["#C2410C", "#FFF7ED", "#111111", "#7C2D12"], ["Cinematic", "a short film"]],
    ["Green Valley", "Classic serif title over landscape.", "title-card", ["#2F4A3A", "#F0FDF4", "#FDE68A", "#1F3328"], ["Cinematic Title", "in cinemas"]],
    ["The Faroes", "Bold red title over a misty coast.", "title-card", ["#A8B5B8", "#B91C1C", "#B91C1C", "#6B7B80"], ["THE FAROES", "a travel film"]],
    ["A Day In A Life", "Red grid title cards cycling.", "geo-grid", ["#111111", "#EF4444", "#EF4444", "#1F1F1F"], ["A DAY"]],
    ["Sorry Type", "70s yellow serif over a road.", "title-card", ["#2D6E8E", "#FDE047", "#FDE047", "#1E4A60"], ["Sorry", "all over the place"]],
    ["Slumberland", "Gold art-deco frame with a title.", "logo-sting", ["#1A1208", "#F5D58A", "#D4A017", "#3A2A10"], ["Slumberland"]],
    ["Taste", "Warm-graded title in a round vignette.", "title-card", ["#3A2A1A", "#FDE7C8", "#F59E0B", "#5A4026"], ["TASTE", "director’s cut"]],
    ["Silhouette", "Hero silhouette with wide-tracked credits.", "title-card", ["#E5E5E5", "#111111", "#111111", "#BDBDBD"], ["KRISTINA", "a film by"]],
  ],
  abstract3d: [
    ["Glass Petals", "Blue glass discs swirling in space.", "blob-3d", ["#05060A", "#FFFFFF", "#6366F1", "#22D3EE"], undefined, "crystal"],
    ["Cube Field", "Pearl spheres drifting on soft grey.", "blob-3d", ["#E5E5E5", "#111111", "#A3A3A3", "#FFFFFF"], undefined, "spheres"],
    ["Ribbon Flow", "Soft pink and green ribbon folding.", "blob-3d", ["#BFDBFE", "#1E293B", "#F9A8D4", "#86EFAC"], undefined, "ribbon"],
    ["Chrome Star", "Iridescent four-point star turning.", "logo-sting", ["#000000", "#FFFFFF", "#2DD4BF", "#A78BFA"], [""]],
    ["Light Beam", "A beam of pink light hitting a slab.", "blob-3d", ["#09090B", "#FFFFFF", "#F472B6", "#F59E0B"], undefined, "beam"],
    ["Spectrum Fold", "Fiery spectrum mirrored like wings.", "blob-3d", ["#1C1917", "#FFFFFF", "#F97316", "#3B82F6"], undefined, "wings"],
    ["Ember Drop", "Glowing glass droplet in darkness.", "blob-3d", ["#0A0A0A", "#FFFFFF", "#EF4444", "#F59E0B"], undefined, "drop"],
    ["Pin Field", "A wire sphere turning in clean light.", "blob-3d", ["#E5E7EB", "#1E3A8A", "#3B82F6", "#FFFFFF"], undefined, "hoop"],
  ],
  characters: [
    ["Skate Courier", "Character skating with a parcel.", "character", ["#1E3A8A", "#FDE68A", "#F59E0B", "#3B82F6"], ["On my way"], "skate"],
    ["Night Hiker", "Explorer with a torch in purple dusk.", "character", ["#2E1065", "#F5D0FE", "#F472B6", "#4C1D95"], ["Explore"], "torch"],
    ["Good Dog", "A happy dog trotting in place.", "character", ["#FDE7D6", "#5B3A1E", "#F59E0B", "#F5C9A6"], ["Walkies"], "dog"],
    ["Commuter", "Flat commuter walking to work.", "character", ["#F5EFE6", "#1F2937", "#2563EB", "#E5DCCB"], ["Monday"], "walk"],
    ["Robot Buddy", "Friendly robot waving on lilac.", "character", ["#C7D2FE", "#1E1B4B", "#F59E0B", "#A5B4FC"], ["Hi!"], "robot"],
    ["Scooter Ride", "Character on a scooter, sky behind.", "character", ["#38BDF8", "#0C4A6E", "#F97316", "#7DD3FC"], ["Zoom"], "scooter"],
    ["Flower Pal", "A flower mascot playing tennis.", "character", ["#FDE68A", "#1F2937", "#22C55E", "#FBBF24"], ["Serve!"], "flower"],
    ["Avocado Gym", "Avocado lifting tiny weights.", "character", ["#D9F99D", "#1A2E05", "#65A30D", "#BEF264"], ["Gains"], "avocado"],
  ],
};

const seen = new Map<SceneKind, number>();

export const motionStyles: readonly MotionStyle[] = motionCategories.flatMap((cat) =>
  rows[cat.id].map(([name, vibe, kind, c, t, v]) => {
    const n = seen.get(kind) ?? 0;
    seen.set(kind, n + 1);
    return { id: `${cat.id}-${slug(name)}`, category: cat.id, name, vibe, scene: { kind, c, t, v: v ?? String(n) } };
  }),
);

export const motionStyleIds = motionStyles.map((s) => s.id) as [string, ...string[]];

export function getMotionStyle(id: string | undefined): MotionStyle | undefined {
  return id ? motionStyles.find((s) => s.id === id) : undefined;
}

export function getMotionCategory(id: MotionCategoryId): MotionCategory {
  return motionCategories.find((c) => c.id === id)!;
}

export function stylesIn(category: MotionCategoryId): readonly MotionStyle[] {
  return motionStyles.filter((s) => s.category === category);
}
