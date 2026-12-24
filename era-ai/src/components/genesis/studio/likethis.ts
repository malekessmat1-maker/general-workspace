/** "Edit my video like this." points at a film that has to be chosen first, and a link points at one Era cannot open. */

const FILM = "(?:video|film|clip|edit|one|reel|short|ad|example|reference|style|look|post|podcast)";
const THIS = `(?:this|that|these|those)(?: ${FILM}s?)?`;
const HERE = "(?=\\s*(?:$|[.!?,;:)\\n]|(?:here|please|pls|thanks|too|but|and|with|though)\\b))";

const POINTS: RegExp[] = [
  new RegExp(`\\b(?:just |exactly |similar |same |edited |looks? )?(?:like|to|as) ${THIS}${HERE}`),
  new RegExp(`\\b(?:in|with|use|copy|follow|match|recreate|imitate|steal) (?:the )?(?:exact |exactly )?(?:same )?(?:style|look|vibe|edit|editing)? ?(?:as |of |from |like )?${THIS}${HERE}`),
  new RegExp(`\\b(?:like|as|to|match|follow|copy|use) (?:the|my) (?:attached |uploaded |other |second )?(?:example|reference|inspo|inspiration|sample)\\b`),
  /\b(?:the|this) (?:attached|linked) (?:video|film|clip|edit|reel|one)\b|\bas (?:a|my|the) reference\b/,
  /(?:^|\s)(?:زي|مثل|شبه|كيف|بنفس (?:ستايل|شكل|طريقه)|نفس (?:ستايل|شكل|طريقه))(?: (?:ال)?(?:فيديو|فيلم|ريل|كليب|مقطع|ستايل|شكل|اعلان|مثال|بودكاست))? (?:ده|دي|دا|هذا|هذه|كده|كدا)(?=\s*(?:$|[.!?؟،,;:\n]|(?:لو|بس|من فضلك)(?:\s|$)))/,
  /(?:^|\s)(?:بنفس|نفس|قلد|انسخ) (?:ال)?(?:ستايل|شكل|طريقه|فيديو|فيلم|ريل|مونتاج)(?: ده| دي| دا| بتاع (?:الفيديو|الفيلم) ده)(?=\s*(?:$|[.!?؟،,;:\n]))/,
  /(?:^|\s)(?:زي|مثل|حسب) (?:ال)?(?:مثال|ريفرنس|مرجع)(?:\s|$|[.!?؟،])/,
];
/** What says that "this" is one's own video. */
const OWN = /\b(?:i|we) (?:really )?(?:like|love|hate) (?:this|that|it)\b/;
/** "Make it like this: fast cuts, big captions": what is meant is said right after it. */
const SAID_NEXT = /^\s*(?:[:\n]|\s[-–—]\s)\s*\S+\s+\S+/;
const LINK = /(?:\bhttps?:\/\/|\bwww\.)\S+|\b(?:youtu\.be|(?:youtube|tiktok|instagram|vimeo|facebook|drive\.google|x)\.com|fb\.watch)\/\S+/i;
/** An address that leads to a film, wherever it stands; another one may be an address they want to see on the screen. */
const A_FILM_THERE = /youtu\.be\/|watch\?v=|\/shorts\/|\/reels?\/|\/videos?\/|\/v\/|\/p\/|v[mt]\.tiktok|vimeo\.com\/\d|fb\.watch|drive\.google|\/status\//i;
const LIKE_IT = new RegExp(`(?:\\b(?:like|as|copy|match|follow|use)|(?:^|\\s)(?:زي|مثل|ب?نفس))(?: \\S+){0,2}?\\s*[:,(\\-–]?\\s*(?:${LINK.source})`, "i");
const ARABIC = /[\u0600-\u06ff]/;

/** The way the engine reads words: small letters, Arabic without vowel signs and with one kind of alef. */
const plain = (text: string) =>
  text.toLowerCase().replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[’‘]/g, "'").replace(/[ \t]+/g, " ").trim();

/** Which film is meant: "link" for one behind an address, "film" for one that is not there, null when nothing is pointed at. */
export function pointsAt(text: string): "link" | "film" | null {
  if (LINK.test(text) && (A_FILM_THERE.test(text) || LIKE_IT.test(text) || !/[\p{L}\d]/u.test(text.replace(new RegExp(LINK, "gi"), "")))) return "link";
  const said = plain(text).replace(new RegExp(OWN, "g"), "");
  return POINTS.some((rx) => {
    const at = rx.exec(said);
    return at !== null && !SAID_NEXT.test(said.slice(at.index + at[0].length));
  }) ? "film" : null;
}

/** The question to the customer, in the language they write in. ``offered``: an example film can be added here. */
export function whichFilm(text: string, offered: boolean): { arabic: boolean; ask: string; add: string; without: string } | null {
  const points = pointsAt(text);
  if (!points) return null;
  const arabic = ARABIC.test(text);
  if (arabic) {
    const start = points === "link" ? "إيرا مش بتقدر تفتح لينكات." : "زي أنهي فيديو؟ لسه مفيش مثال متضاف.";
    const way = offered ? "ضيف الفيديو نفسه كمثال، أو اكتب إيه اللي عاجبك فيه." : "اكتب إيه اللي عاجبك فيه: السرعة، الكتابة، الألوان، المزيكا.";
    return { arabic, ask: `${start} ${way}`, add: "ضيف الفيديو المثال", without: "كمّل من غير مثال" };
  }
  const start = points === "link" ? "Era cannot open links." : "Like which video? No example is added yet.";
  const way = offered ? "Add the video itself as an example, or write what you like about it." : "Write what you like about it: the pace, the lettering, the colours, the music.";
  return { arabic, ask: `${start} ${way}`, add: "Add the example video", without: "Go on without an example" };
}
