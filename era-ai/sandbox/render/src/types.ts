/**
 * The render spec: everything the renderer needs, worked out by Era (src/lib/render/spec.ts) from a
 * VIVI plan before the sandbox starts. The sandbox does no planning: it cuts the footage with ffmpeg
 * (`segments`) and draws everything else with Remotion on the output timeline.
 *
 * All times are seconds. `srcIn`/`srcOut` are times in the uploaded footage; every other time is on
 * the output timeline (after cuts), already snapped to whole frames.
 *
 * This file has no imports: it is copied into the sandbox as-is.
 */

export type RenderAspect = "9:16" | "16:9" | "1:1" | "4:5";
export type RenderKind = "caption_only" | "full_motion" | "hybrid" | "other";
export type CaptionStyle = "vu_blue" | "vu_yellow" | "vu_glow" | "clean_pop" | "karaoke" | "minimal"
  // Rushes 5.1 Caption Studio styles: a pill of colour on the word being said, a calm phrase on a dark block, a highlighter.
  | "word_pill" | "clean_block" | "highlighter"
  // Rushes "Behind-Subject 3D Depth": big capitals up high, the speaker in front of them (spec.depthMattes).
  | "depth"
  // Placed, moving words: behind the speaker, round the head, stacked, boxed (kinetic.ts). One caption is one beat.
  | "kinetic";

/** One piece of footage in the cut, in output order. ffmpeg renders each at `zoom` (1 = no punch-in). */
export type RenderSegment = {
  srcIn: number;
  srcOut: number;
  /** Output frames this piece fills (srcOut − srcIn = frames ÷ fps). */
  frames: number;
  /** First output frame of this piece. */
  startFrame: number;
  zoom: number;
  /**
   * Which of the main clips this piece is cut from (0-based; absent: the only one). With several clips `srcIn` and
   * `srcOut` are times in that clip.
   */
  src?: number;
  /** Playback speed (0.25–4; absent: 1). With a speed, srcOut − srcIn = frames ÷ fps × speed. Set in the manual editor. */
  speed?: number;
  /** A colour look for this piece instead of the default light grade (manual editor). */
  look?: SegmentLook;
  /** The piece's own sound level, 0 (muted) to 2 (absent: 1). */
  volume?: number;
  /**
   * The picture, when it isn't simply this piece's own footage from `srcIn` (the sound always is): runs of frames,
   * in order, filling `frames`. A J/L cut borrows a few frames from the next or previous shot (the picture leads or
   * trails the sound), and speaker switching shows each run cropped to whoever is talking. Speed 1 only.
   */
  pic?: PicturePart[];
};

/** A run of picture frames: `frames` frames from clip `src` (absent: the piece's own) starting at `srcIn` (seconds in
 * that clip), `crop` = fractions cut off the left, top, right and bottom before it fills the frame. */
export type PicturePart = { srcIn: number; frames: number; src?: number; crop?: [number, number, number, number] };

/** Colour looks the manual editor offers for a piece of footage. */
export type SegmentLook = "natural" | "vivid" | "warm" | "cool" | "mono" | "film" | "fade";
export const SEGMENT_LOOKS: readonly SegmentLook[] = ["natural", "vivid", "warm", "cool", "mono", "film", "fade"];

/** A transition drawn over a cut (output seconds), from the manual editor: the overlay covers the cut for a few frames. */
export type CutTransitionKind = "flash" | "dip_black" | "glitch" | "film_burn" | "whip" | "zoom_blur";
export const CUT_TRANSITIONS: readonly CutTransitionKind[] = ["flash", "dip_black", "glitch", "film_burn", "whip", "zoom_blur"];
export type RenderCutTransition = { at: number; kind: CutTransitionKind };

export type RenderWord = { text: string; start: number; end: number };

export type RenderCaption = {
  start: number;
  end: number;
  text: string;
  style: CaptionStyle;
  /** Word timings for highlight/pop styles (from the transcript when it lines up, else spread evenly). */
  words: RenderWord[];
  /** Kinetic captions: the colour of the key words (#RRGGBB), and which beat of the video this is (it picks the look). */
  accent?: string;
  beat?: number;
};

export type SceneIcon = "phone" | "megaphone" | "heart" | "tag" | "burst" | "arrow" | "star" | "box";

/** What VIVI asked to show: real footage, a photo, or a brand's logo, found by search terms (English). */
export type SceneMediaRequest = { kind: "video" | "photo" | "logo"; query: string };

/**
 * The media Era found for a request (src/lib/render/media.ts), downloaded by the sandbox before drawing.
 * `color` is the brand colour behind a logo; `credit` names the source and licence. An image Era generated
 * (src/lib/render/generate.ts) has no public URL: `key` is its private Blob key, and Era hands the file to
 * the sandbox with the spec (as a file:// URL).
 */
export type SceneMedia = { kind: "video" | "photo" | "logo"; url: string; key?: string; color?: string; credit: string; file?: string };

export type TransitionKind = "film_burn" | "glitch" | "whip_pan" | "flash" | "zoom_punch" | "dissolve";
export type MotionPrimitive = "chart" | "timeline" | "ui_card" | "terminal" | "kinetic_slam" | "standard"
  // Pro short-form moves (ProShort.tsx): word cards on paper, an idea map, a counting figure, the speaker cut out.
  | "word_cards" | "node_map" | "big_number" | "cutout"
  // Over the footage, above the captions (Pops.tsx): a figure counting up with what it counts, a line's key words.
  | "stat_pop" | "key_phrase";
export type CameraMove = "crash_zoom" | "dolly_in" | "dutch_tilt" | "handheld" | "parallax_3d" | "speed_ramp";
export type VfxLook = "halation" | "chromatic" | "anamorphic" | "crt_vhs";

export type RenderScene = {
  start: number;
  end: number;
  /** graphic: an animated scene (full frame in full_motion, a card in hybrid); text: a text pop; broll: a cutaway card. */
  type: "graphic" | "text" | "broll";
  /** Words quoted in the plan's description ('Apple', "70%"): shown as kinetic type. */
  keywords: string[];
  icons: SceneIcon[];
  palette: { bg: string; fg: string; accent: string };
  /** A section change: the scene enters with a big transition. */
  transition: boolean;
  /** Named visual transition effect (film_burn, glitch, whip_pan, flash, zoom_punch, dissolve). */
  transitionType?: TransitionKind;
  /** Era Motion procedural motion graphic primitive (chart, timeline, ui_card, terminal, kinetic_slam). */
  primitive?: MotionPrimitive;
  /** VIVI cinematic camera movement rig. */
  cameraMove?: CameraMove;
  /** VIVI optical VFX shader look. */
  vfx?: VfxLook;
  /** Optional SFX cue override for this scene. */
  sfx?: string;
  /** Full frame (covers the footage, the audio keeps playing) or a card over the footage. A scene with `media` is always full frame. */
  fullFrame: boolean;
  /** The plan's request for real media, if any. */
  want?: SceneMediaRequest;
  /** The media found for `want`. Without it the scene falls back to icons and kinetic type. */
  media?: SceneMedia;
  /** The plan's description, for logs and debugging only. Never drawn. */
  detail: string;
  /**
   * One of the 76 motion templates (kit/rushes-kit.js, from Rushes 7.3), drawn full frame instead of the scene's own
   * look: `id` from KIT_IDS, `props` over the template's defaults (texts, numbers, colours). Manual editor only.
   */
  template?: { id: string; props?: Record<string, unknown> };
};

export type RenderZoom = { start: number; end: number; scale: number };

/**
 * A sound effect on the output timeline, mixed under the footage's own audio: a whoosh into a cutaway
 * or section change, a hit under a text pop, a pop under a card. The sandbox synthesises them with ffmpeg.
 */
/** One sound effect: `sound` is the synthesized family (the fallback); `url` a library recording to play instead, `at` where its file starts. */
export type RenderCue = { at: number; sound: "whoosh" | "hit" | "pop"; url?: string; id?: string; gain?: number };

/**
 * A launch / promo film, composed entirely from motion templates (no footage): Epoch writes it from a prompt and the
 * brand (src/epoch/launch in Epoch), Era renders it. Every scene is one of LAUNCH_SCENE_KINDS; times are seconds on the
 * output timeline, already snapped to the music's beat grid.
 */
export type LaunchSceneKind =
  | "kinetic_title" | "word_stack" | "type_on" | "split_reveal" | "glitch_title" | "marquee" | "spotlight"
  | "big_number" | "stat_counter" | "chart_bars" | "chart_line" | "countdown"
  | "feature_card" | "feature_grid" | "checklist" | "comparison" | "timeline_steps" | "problem_cross"
  | "ui_zoom" | "ui_dashboard" | "browser_mockup" | "phone_mockup" | "chat_bubbles" | "terminal"
  | "logo_build" | "logo_end" | "testimonial" | "badge_burst" | "cta"
  // Kinetic reel
  | "word_slam" | "hud_status" | "grid_tunnel" | "strobe_words" | "token_swap"
  // Keynote
  | "keynote_stage" | "glass_slab" | "statement" | "bento_grid" | "two_sizes" | "availability" | "one_more_thing"
  // Cinematic hook
  | "hourglass" | "count_hits" | "blackout"
  // Brand film
  | "serif_statement" | "value_triptych"
  // Making-of
  | "editor_timeline" | "layers_explode" | "before_after" | "waveform_collapse" | "prompt_generate"
  // Endings
  | "logo_lockup" | "url_endcard";

export type LaunchTransition = "cut" | "whip" | "zoom" | "flash" | "wipe" | "glitch" | "dip" | "slide_up";
export type LaunchCamera = "none" | "push" | "pull" | "pan_left" | "pan_right" | "orbit" | "drift";

export type LaunchScene = {
  kind: LaunchSceneKind;
  start: number;
  end: number;
  title?: string;
  subtitle?: string;
  /** Bullet points, feature names, chart labels, chat lines, words of a stack: what the kind lists. */
  items?: string[];
  /** A number to count to (stat_counter, big_number, chart values come from `values`). */
  value?: number;
  values?: number[];
  prefix?: string;
  suffix?: string;
  /** A unit for each of `values` ("%", "K", "+"), when they differ. */
  units?: string[];
  /** A product screenshot or other image (https or file://), for ui_zoom / browser_mockup / phone_mockup. */
  image?: string;
  /** A video (https or file://) played muted inside a device, slab or before/after scene. */
  video?: string;
  /** Background for this scene only (kinetic reels flash between dark and light). */
  bg?: "dark" | "light" | "accent";
  enter?: LaunchTransition;
  camera?: LaunchCamera;
  /** The voiceover line spoken as this scene starts. */
  say?: string;
};

export type LaunchSpec = {
  version: 1;
  brand: {
    name: string;
    tagline?: string;
    /** The logo (https or file://). Without one, a mark is drawn from the name. Only Era sets it (the brand kit's). */
    logo?: string;
    /** The logo downloaded into the bundle's public folder by the renderer (drawn instead of `logo`). */
    logoFile?: string;
    /** The logo's width over its height: a wide one is a wordmark and stands in for the name. */
    logoAspect?: number;
    /** The brand kit's headline font, for the name (the style's own font stays on everything else). */
    wordmarkFont?: "inter" | "anton" | "montserrat" | "archivo" | "serif";
    /** A small logo in the corner of the scenes between the opening and the end card. */
    watermark?: boolean;
    /** A domain shown in browser mockups ("era.ai"); made from the name when absent. */
    domain?: string;
    colors: { bg: string; fg: string; accent: string; accent2: string; muted: string };
    font: "inter" | "anton" | "montserrat" | "archivo" | "serif";
  };
  look: { grain: number; glow: number; vignette: number; grid: boolean; theme: "dark" | "light"; letterbox?: boolean };
  /** The launch style it was written in (product_launch, kinetic_reel, keynote, hook_3s, logo_sting, brand_film, making_of). */
  style?: string;
  /** The film's language; Arabic films are laid out right to left (`dir`). */
  lang?: "en" | "ar" | "es" | "fr" | "de" | "it" | "pt" | "ru" | "ja" | "ko" | "zh";
  dir?: "ltr" | "rtl";
  /** The music's tempo and first downbeat (seconds): accents pulse on the beat. */
  bpm: number;
  beat0: number;
  scenes: LaunchScene[];
};

export type RenderSpec = {
  version: 1;
  /** Layers the plan asked for that this render goes without, and why (set by the app, ignored by the renderer). */
  droppedLayers?: { layer: string; reason: string }[];
  title: string;
  kind: RenderKind;
  aspect: RenderAspect;
  width: number;
  height: number;
  fps: number;
  durationInFrames: number;
  /** Seconds (durationInFrames ÷ fps). */
  duration: number;
  /** Whether there is footage to cut. A full-motion plan without footage renders animation only. */
  hasFootage: boolean;
  /** How many main clips the footage is (absent: one). The sandbox downloads each (MEDIA_URL?clip=<n>). */
  sources?: number;
  segments: RenderSegment[];
  captions: RenderCaption[];
  scenes: RenderScene[];
  /** Punch-ins on the output timeline (already applied to the footage by ffmpeg; Remotion applies them to full-frame scenes). */
  zooms: RenderZoom[];
  /** Sound design (absent in specs made before it existed). */
  sfx?: RenderCue[];
  /**
   * Background music: `query` is the mood VIVI asked for; `url` and `credit` are the Creative Commons track
   * Era found for it (src/lib/render/media.ts), looped to the video's length and ducked under the voice.
   */
  music?: { query: string; url?: string; credit?: string; volume?: number };
  /** Transitions over cuts (manual editor; absent in AI plans). */
  transitions?: RenderCutTransition[];
  /** Zero-cost AI neural voiceover track (mixed at -14 LUFS when hasFootage is false or narration is requested). */
  /**
   * The voiceover: synthesised from `text`, or the customer's own recording. `key` is a private storage key (a
   * voiceover Era made for this edit); Era hands the file to the sandbox and points `url` at it (file://).
   */
  voiceover?: { text: string; voice?: string; url?: string; key?: string; words?: { word: string; start: number; end: number }[] };
  /** Fractions of the frame kept clear of captions and text. */
  safe: { top: number; bottom: number; left: number; right: number };
  /** Transcript language (e.g. "ar" switches to an Arabic-capable font and right-to-left text). */
  language: string | null;
  /** A launch film: drawn entirely by the launch templates (LaunchFilm.tsx) instead of footage and scenes. */
  launch?: LaunchSpec;
  /**
   * How the render masters the soundtrack: absent, the single-pass level it always used; "six_bus", Rushes' six buses
   * with two-pass loudness checked after AAC (src/master.mjs). Set by the server only (lib/engines/flags.ts "sixbus").
   */
  audioMaster?: "six_bus";
  /** One of the ten editing archetypes (lib/engines: hormozi, documentary, essay, tech, collage, mrbeast, talking, cinematic, kinetic, lofi). */
  archetype?: string;
  /** The loudness target with the six-bus master: standard -14 LUFS (absent), or competitive -12. */
  audioLoudness?: "standard" | "competitive";
  /**
   * A colour look over the whole cut (Rushes 6.0): one 33-point LUT with a skin-tone guardrail (src/lut.mjs). A
   * piece's own `look` from the manual editor still wins. Absent: the light grade it always had.
   */
  grade?: { look: ColorLook };
  /**
   * Rushes arrange rule 2: text pops are lifted clear of the captions on screen with them. Set by the server only
   * (lib/engines/flags.ts "arrange"). Absent: text pops sit where they always did.
   */
  clearCaptions?: boolean;
  /**
   * Keep text pops and cards off faces (Rushes arrange rule). Set by the server only (lib/engines/flags.ts "faces");
   * the renderer then finds the faces in the cut (src/faces.mjs) and fills `faces`. Absent: placed as always.
   */
  avoidFaces?: boolean;
  /** The faces in the cut, filled by the renderer: boxes[i] are those seen at i / fps s, [x0, y0, x1, y1] in fractions. */
  faces?: { fps: number; boxes: [number, number, number, number][][] };
  /**
   * Filled by the renderer for "depth" captions: the person's matte (u2netp, src/cutout.mjs) at `fps`, as
   * public/depth/m-<k>.png for k in each [from, to] of `spans` (k = output seconds × fps). Transparent where the
   * person is, so the caption is drawn behind them. Absent (or no model): depth captions are drawn in front.
   */
  depthMattes?: { fps: number; spans: [number, number][] };
  /** Measure the finished file against the Stage B rules (src/qa.mjs) and report them. Set by the server only ("qa"). */
  qa?: boolean;
};

export type ColorLook = "teal_orange" | "moody_documentary" | "clean_high_contrast" | "vintage_film";
export const COLOR_LOOKS: readonly ColorLook[] = ["teal_orange", "moody_documentary", "clean_high_contrast", "vintage_film"];
