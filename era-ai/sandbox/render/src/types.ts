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
export type CaptionStyle = "vu_blue" | "vu_yellow" | "vu_glow" | "clean_pop" | "karaoke" | "minimal";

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
};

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
export type MotionPrimitive = "chart" | "timeline" | "ui_card" | "terminal" | "kinetic_slam" | "standard";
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
};

export type RenderZoom = { start: number; end: number; scale: number };

/**
 * A sound effect on the output timeline, mixed under the footage's own audio: a whoosh into a cutaway
 * or section change, a hit under a text pop, a pop under a card. The sandbox synthesises them with ffmpeg.
 */
/** One sound effect: `sound` is the synthesized family (the fallback); `url` a library recording to play instead, `at` where its file starts. */
export type RenderCue = { at: number; sound: "whoosh" | "hit" | "pop"; url?: string; id?: string; gain?: number };

export type RenderSpec = {
  version: 1;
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
  voiceover?: { text: string; voice?: string; url?: string; key?: string };
  /** Fractions of the frame kept clear of captions and text. */
  safe: { top: number; bottom: number; left: number; right: number };
  /** Transcript language (e.g. "ar" switches to an Arabic-capable font and right-to-left text). */
  language: string | null;
};
