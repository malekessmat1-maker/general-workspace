/**
 * Licensed footage used in Era's own previews. Every clip is from Mixkit under
 * the Mixkit Stock Video Free License (commercial use and modification allowed,
 * attribution not required — we credit anyway on /legal/credits). Clips were
 * trimmed, cropped and colour-graded for the site; nothing here was generated
 * by Era. Sources are listed per clip so the asset list stays auditable.
 */
export type StockClip = { id: string; src: string; poster: string; alt: string; source: string; hasWebm?: boolean };

const mixkit = (n: number, slug: string) => `https://mixkit.co/free-stock-video/${slug}-${n}/`;

export const mediaClips = {
  /** Same shot behind every caption style and animation, so they compare like for like. */
  captionTest: {
    id: "caption-test",
    src: "/media/caption-test.mp4",
    poster: "/media/caption-test.jpg",
    alt: "Podcast host talking into a studio microphone",
    source: mixkit(44028, "portrait-of-a-man-speaking-on-a-podcast"),
    hasWebm: true,
  },
  presenterClose: {
    id: "presenter-b",
    src: "/media/presenter-b.mp4",
    poster: "/media/presenter-b.jpg",
    alt: "Podcast guest laughing beside a microphone",
    source: mixkit(44036, "close-shot-of-a-man-speaking-for-a-podcast"),
    hasWebm: true,
  },
  presenterWide: {
    id: "presenter-wide",
    src: "/media/presenter-wide.mp4",
    poster: "/media/presenter-wide.jpg",
    alt: "Wide shot of a recording studio with a host at the desk",
    source: mixkit(44050, "recording-a-video-podcast"),
    hasWebm: true,
  },
  podcastEdit: {
    id: "podcast-edit",
    src: "/media/podcast-edit.mp4",
    poster: "/media/podcast-edit.jpg",
    alt: "Vertical podcast clip cut across three camera angles",
    hasWebm: true,
    source: [mixkit(44028, "portrait-of-a-man-speaking-on-a-podcast"), mixkit(44036, "close-shot-of-a-man-speaking-for-a-podcast"), mixkit(44031, "face-of-a-man-talking-while-recording-a-podcast")].join(" "),
  },
  hero: {
    id: "hero",
    src: "/media/hero-1080.mp4",
    poster: "/media/hero-poster.jpg",
    alt: "A filmmaker frames a shot with a vintage film camera beside a lake",
    hasWebm: true,
    source: [mixkit(49643, "young-filmaker-with-a-retro-film-camera-on-a-sunny"), mixkit(49646, "a-young-man-adjust-the-lens-of-an-old-film")].join(" "),
  },
} as const satisfies Record<string, StockClip>;

/** Every licensed source, for the credits page and the asset list. */
export const footageCredits: readonly { label: string; url: string; usedFor: string }[] = [
  { label: "Young filmmaker with a retro film camera (Mixkit 49643)", url: mixkit(49643, "young-filmaker-with-a-retro-film-camera-on-a-sunny"), usedFor: "Homepage hero" },
  { label: "Young man adjusts the lens of an old film camera (Mixkit 49646)", url: mixkit(49646, "a-young-man-adjust-the-lens-of-an-old-film"), usedFor: "Homepage hero (second shot), Contact Sheet look" },
  { label: "Young man with a retro film camera filming (Mixkit 49644)", url: mixkit(49644, "a-young-man-with-a-retro-film-camera-filming-the"), usedFor: "Contact Sheet look" },
  { label: "Portrait of a man speaking on a podcast (Mixkit 44028)", url: mixkit(44028, "portrait-of-a-man-speaking-on-a-podcast"), usedFor: "Podcast demo, caption previews" },
  { label: "Close shot of a man speaking for a podcast (Mixkit 44036)", url: mixkit(44036, "close-shot-of-a-man-speaking-for-a-podcast"), usedFor: "Podcast demo, motion previews" },
  { label: "Face of a man talking while recording a podcast (Mixkit 44031)", url: mixkit(44031, "face-of-a-man-talking-while-recording-a-podcast"), usedFor: "Podcast demo" },
  { label: "Recording a video podcast (Mixkit 44050)", url: mixkit(44050, "recording-a-video-podcast"), usedFor: "Motion previews, Contact Sheet look" },
];
