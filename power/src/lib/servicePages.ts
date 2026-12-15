// Service landing pages (/services/[slug]): one focused page per service so search engines can match
// "POWER Studios <service>" searches. Copy is POWER's own; prices live on the pricing / Try us out pages.

export interface ServicePage {
  slug: string;
  name: string;
  /** <title> — brand first. */
  metaTitle: string;
  description: string;
  h1: string;
  intro: string[];
  includes: string[];
  forWho: string[];
  /** Where the "Start" button goes. */
  cta: { label: string; href: string };
  tryHref?: string;
  faq: { q: string; a: string }[];
}

export const SERVICE_PAGES: ServicePage[] = [
  {
    slug: "youtube-video-editing",
    name: "YouTube video editing",
    metaTitle: "POWER Studios — YouTube & Long-Form Video Editing",
    description:
      "POWER Studios edits long-form YouTube videos, documentaries, interviews and vlogs: story, pacing, captions, color, sound and motion graphics. First edit in 24 hours.",
    h1: "YouTube & long-form video editing",
    intro: [
      "POWER Studios turns long recordings into videos people finish. We shape the story, tighten the pacing, and finish every detail — captions in the style you pick, color grading, audio cleanup and motion graphics where they help.",
      "You send the footage (or a Drive / Dropbox link) through your private BOOSTER portal, choose your editing style, and follow every step live. Your first edit arrives within 24 hours.",
    ],
    includes: [
      "Story structure, pacing and polished cuts",
      "Captions in the style you choose",
      "Color grading and audio cleanup",
      "Graphics and motion elements as needed",
      "Delivery optimized for YouTube",
      "Revisions included (unlimited on Growth and Full Power)",
    ],
    forWho: ["YouTubers and creators", "Podcasters filming video", "Educators and interview channels", "Brands with long-form content"],
    cta: { label: "See long-form plans", href: "/#pricing" },
    tryHref: "/try",
    faq: [
      { q: "How fast is the first edit?", a: "Your first edit arrives within 24 hours of receiving your footage and style choices." },
      { q: "Can POWER write the script too?", a: "Yes. Growth and Full Power include scripting for clients who need to record new content." },
      { q: "How do I send my footage?", a: "Upload it in your private BOOSTER portal or paste a Google Drive or Dropbox link." },
    ],
  },
  {
    slug: "short-form-video-editing",
    name: "Short-form video editing",
    metaTitle: "POWER Studios — Short-Form Editing for TikTok, Reels & Shorts",
    description:
      "POWER Studios edits vertical short-form videos for TikTok, Instagram Reels and YouTube Shorts — new edits or repurposed clips, with captions, motion graphics and color.",
    h1: "Short-form editing for TikTok, Reels and Shorts",
    intro: [
      "Vertical edits designed to hold attention from the first second. POWER Studios creates new short-form pieces or repurposes the best moments of your long-form content into clips that travel.",
      "Every edit comes with captions and motion graphics in the style you pick, color grading, and delivery in the right format for each platform. Full Power adds managed posting and scheduling on your accounts.",
    ],
    includes: [
      "Hooks that hold attention in the first second",
      "Captions and motion graphics in your style",
      "Repurposing of your long-form content",
      "Color grading and sound",
      "Vertical delivery for TikTok, Reels and Shorts",
      "Posting and scheduling on Full Power",
    ],
    forWho: ["Creators growing on TikTok and Reels", "Podcasts turning episodes into clips", "Brands posting daily", "Coaches and educators"],
    cta: { label: "See short-form plans", href: "/#pricing" },
    tryHref: "/try",
    faq: [
      { q: "Can you repurpose my podcast or YouTube videos?", a: "Yes — we find the strongest moments in your long-form content and turn them into short-form clips." },
      { q: "Do you post the videos for me?", a: "Short-form Full Power includes account setup, posting and scheduling with your authorization." },
    ],
  },
  {
    slug: "motion-graphics",
    name: "Motion graphics",
    metaTitle: "POWER Studios — Motion Graphics & Animated Explainers",
    description:
      "POWER Studios designs motion graphics: kinetic captions, animated explainers, channel intros, subscribe moments, end screens, stream overlays and logo animations.",
    h1: "Motion graphics that make content move",
    intro: [
      "The motion layer of a channel or brand: subscribe and follow moments, end screens that keep viewers watching, stream alerts and overlays, kinetic captions, animated explainers and logo animations — all in your style.",
      "Order a single motion graphic through Try us out, add motion to any editing package, or order business motion graphics and logo animations on the For businesses page.",
    ],
    includes: ["Kinetic captions and titles", "Animated explainers", "Channel intros and end screens", "Stream alerts and overlays", "Logo animations with sound", "Delivered in every aspect ratio you need"],
    forWho: ["Creators building a recognizable style", "Streamers", "Product and SaaS brands", "Businesses launching something new"],
    cta: { label: "Order a motion graphic", href: "/try" },
    faq: [
      { q: "Can I order just one motion graphic?", a: "Yes — pick a single motion graphic on the Try us out page, no package needed." },
      { q: "Do you animate logos?", a: "Yes — logo animation, logo design, or both, on the For businesses page." },
    ],
  },
  {
    slug: "blender-3d-animation",
    name: "Blender 3D animation",
    metaTitle: "POWER Studios — Blender 3D Animation & 3D Product Videos",
    description:
      "POWER Studios creates Blender 3D animation: 3D intros, product animations, photoreal product renders and 3D elements for videos and ads — no photo shoot needed.",
    h1: "Blender 3D animation and product renders",
    intro: [
      "POWER Studios builds 3D in Blender: cinematic intros, 3D elements inside your videos, and photoreal product animations that show your product from every angle — without a photo shoot.",
      "3D is scoped together at the start so every element serves the story. Full Power long-form packages include advanced Blender work; single 3D animations and 3D product videos are available on their own.",
    ],
    includes: ["3D models of your product or logo", "Lighting, materials and camera moves", "3D intros and titles", "Product animations and stills for ads", "3D elements inside your edits"],
    forWho: ["Product brands and e-commerce", "Creators who want premium intros", "Agencies and startups", "Launch campaigns"],
    cta: { label: "Order 3D animation", href: "/try" },
    faq: [
      { q: "Do I need a photo shoot for a 3D product video?", a: "No — we build a 3D model of your product and render it with studio lighting and camera moves." },
      { q: "Which packages include 3D?", a: "Long-form Full Power includes advanced Blender motion graphics and 3D. You can also order single 3D animations." },
    ],
  },
  {
    slug: "podcast-video-editing",
    name: "Podcast video editing",
    metaTitle: "POWER Studios — Podcast Video Editing & Clips",
    description:
      "POWER Studios edits video podcasts: multi-camera cuts, clean audio, captions and graphics — plus short-form clips from every episode for TikTok, Reels and Shorts.",
    h1: "Podcast video editing — full episodes and clips",
    intro: [
      "POWER Studios edits video podcasts end to end: clean multi-camera cuts, balanced audio, captions, lower thirds and graphics — then turns the strongest moments into short-form clips so every episode reaches further.",
      "Upload each episode to your BOOSTER portal, follow the edit live, and request changes right on the timeline.",
    ],
    includes: ["Multi-camera cutting", "Audio cleanup and leveling", "Captions, lower thirds and graphics", "Short-form clips from each episode"],
    forWho: ["Video podcasts", "Interview shows", "Company and brand podcasts"],
    cta: { label: "See plans", href: "/#pricing" },
    tryHref: "/try",
    faq: [
      { q: "Can you make clips from each episode?", a: "Yes — combine a long-form plan with short-form editing, or order short-form videos on their own." },
      { q: "How do revisions work?", a: "Request changes with a timestamp in your portal. Starter includes up to 3 revisions per video; Growth and Full Power include unlimited revisions." },
    ],
  },
];

export const getServicePage = (slug: string) => SERVICE_PAGES.find((s) => s.slug === slug) ?? null;
