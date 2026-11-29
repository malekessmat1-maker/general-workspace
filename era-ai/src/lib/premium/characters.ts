import { namesRealPerson } from "./moderation.ts";

/**
 * AI characters and the likeness / consent rules around them, ported from Era's engine's proposal (Epoch ADR-0029,
 * gen/ai_video/characters.py) to Era's premium AI video. Pure (no storage, no network) so node:test covers it.
 *
 * A character is a reusable look: a name, a description and up to four reference pictures used for every shot made
 * with it. Before anything is stored:
 *   - Public figures are refused by name (the premium real-person rule, plus Arabic names and titles), in the name,
 *     the description, the consent's subject name and every shot prompt.
 *   - Minors are refused: words that say or imply under 18, in English and Arabic, anywhere in those texts; and every
 *     real-person consent must state the person is 18 or older.
 *   - A real face needs consent. Era's server can't check pictures for faces, so every character with pictures counts
 *     as a real person (fail closed, as the engine does when it can't check). That needs the account owner's
 *     attestation: "this is me" (with the adult confirmation), or "someone else" with the person's signed release
 *     uploaded as one of the owner's own files.
 *   - The consent is kept with its provenance: the statement's version and SHA-256, the release file's SHA-256, the
 *     reference pictures' SHA-256s, the subject, who and when. Deleting the character revokes the consent; no shot can
 *     be made with it after that.
 *   - Every output is marked AI-generated (ai-video.ts AI_GENERATED_LABEL).
 */

export const CONSENT_VERSION = "era-character-consent-1";
export type ConsentSubject = "me" | "someone_else";
export type CharacterKind = "fictional" | "real_person";
export const MAX_REFERENCES = 4;
/** Below this, a "signed release" is almost certainly a blank/trivial image, not a real document or photo. */
export const MIN_ATTESTATION_BYTES = 8 * 1024;

/** The statement the owner agrees to, shown in English and Arabic; its English text is what is hashed. */
export const CONSENT_TEXT: Readonly<Record<ConsentSubject, { en: string; ar: string }>> = {
  me: {
    en: "I am the person in these pictures. I am 18 or older, and I agree to AI video being made with my likeness in this account. I can withdraw this at any time by deleting the character.",
    ar: "أنا الشخص الظاهر في هذه الصور. عمري 18 عامًا أو أكثر، وأوافق على إنشاء فيديو بالذكاء الاصطناعي بملامحي في هذا الحساب. يمكنني سحب هذه الموافقة في أي وقت بحذف الشخصية.",
  },
  someone_else: {
    en: "The person in these pictures is 18 or older and has given me their informed, written consent, attached, to AI video being made with their likeness in this account. I will delete the character if they withdraw it.",
    ar: "الشخص الظاهر في هذه الصور عمره 18 عامًا أو أكثر، وقد أعطاني موافقته المكتوبة والمستنيرة، المرفقة، على إنشاء فيديو بالذكاء الاصطناعي بملامحه في هذا الحساب. سأحذف الشخصية إذا سحب موافقته.",
  },
};

export class CharacterRefused extends Error {
  readonly status: number;
  readonly code: "minor_refused" | "public_figure_refused" | "consent_required" | "attestation_required" | "invalid_character" | "character_revoked";
  readonly messageAr: string;
  constructor(status: number, code: CharacterRefused["code"], message: string, messageAr: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.messageAr = messageAr;
  }
}

const MINOR_EN =
  /\b(?:child|children|kid|kids|kiddo|toddler|baby|babies|infant|newborn|preteen|pre-teen|tween|teen|teens|teenager|teenaged|minor|minors|underage|under-age|schoolgirl|schoolboy|school ?kid|juvenile|youngster|loli|lolita|shota|(?:little|young|small) (?:girl|boy)|(?:[1-9]|1[0-7]) ?(?:-|\s)?(?:yo|y\/o|years? ?old|year-old))\b/i;
const MINOR_AR = /طفل|طفلة|اطفال|أطفال|رضيع|رضيعة|مراهق|مراهقة|قاصر|قاصرة|بنت صغيرة|بنت صغيره|ولد صغير|عيل|عيال|تلميذ|تلميذة/;

/** Arabic names of public figures most often asked for, and a title followed by a name. Not exhaustive. */
const PUBLIC_AR = /ترامب|بايدن|أوباما|اوباما|بوتين|نتنياهو|زيلينسكي|ماكرون|إيلون ماسك|ايلون ماسك|محمد صلاح|عمرو دياب|ميسي|رونالدو|نانسي عجرم|تامر حسني|أم كلثوم|ام كلثوم|السيسي|محمد بن سلمان/;
const TITLE_AR = /(?:الرئيس|الملك|الملكة|الأمير|الامير|الأميرة|الشيخ|الوزير|البابا)\s+\S{2,}/;

export function minorIn(text: string): boolean {
  return MINOR_EN.test(text) || MINOR_AR.test(text);
}

export function publicFigureIn(text: string): boolean {
  return namesRealPerson(text) || PUBLIC_AR.test(text) || TITLE_AR.test(text);
}

const MINOR_MSG = ["AI characters and their videos can't show anyone under 18.", "لا يمكن أن تُظهر الشخصيات ومقاطعها أي شخص دون 18 عامًا."] as const;
const PUBLIC_MSG = ["AI characters can't be public figures or other named real people.", "لا يمكن أن تكون الشخصيات شخصيات عامة أو أشخاصًا حقيقيين معروفين بالاسم."] as const;

/** Refuses public figures and anything about minors, before any other check or call. */
export function checkPeople(...texts: (string | null | undefined)[]): void {
  for (const t of texts) {
    if (!t || !t.trim()) continue;
    if (minorIn(t)) throw new CharacterRefused(422, "minor_refused", ...MINOR_MSG);
    if (publicFigureIn(t)) throw new CharacterRefused(422, "public_figure_refused", ...PUBLIC_MSG);
  }
}

export async function sha256Hex(data: Uint8Array | string): Promise<string> {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : data;
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type ConsentInput = { subject: ConsentSubject; subjectName: string; adult: boolean; agree: boolean; attestationKey?: string | null };

export type ConsentRecord = {
  id: string;
  subject: ConsentSubject;
  subjectName: string;
  adult: true;
  statementVersion: string;
  statementSha256: string;
  attestationKey: string | null;
  attestationSha256: string | null;
  referenceSha256: string[];
  createdAt: string;
  revokedAt: string | null;
};

export type CharacterReference = { key: string; sha256: string };

export type Character = {
  id: string;
  userId: string;
  name: string;
  description: string;
  kind: CharacterKind;
  references: CharacterReference[];
  consent: ConsentRecord | null;
  createdAt: string;
  deletedAt: string | null;
};

/** Where characters live. Deleting revokes: the record and its consent stay (with revokedAt) as the audit trail. */
export type CharacterStore = {
  create(c: Character): Promise<void>;
  /** Only the owner's, and not deleted. */
  get(id: string, userId: string): Promise<Character | null>;
  list(userId: string): Promise<Character[]>;
  /** Marks the character deleted and its consent revoked (same time); false when it isn't the owner's. */
  revoke(id: string, userId: string, at: string): Promise<boolean>;
};

/** In memory: for tests. Production needs a durable table (consents must outlive any one server): see HANDOVER §15. */
export function createMemoryCharacterStore(): CharacterStore & { all: Map<string, Character> } {
  const all = new Map<string, Character>();
  return {
    all,
    async create(c) {
      all.set(c.id, structuredClone(c));
    },
    async get(id, userId) {
      const c = all.get(id);
      return c && c.userId === userId && !c.deletedAt ? structuredClone(c) : null;
    },
    async list(userId) {
      return [...all.values()].filter((c) => c.userId === userId && !c.deletedAt).map((c) => structuredClone(c));
    },
    async revoke(id, userId, at) {
      const c = all.get(id);
      if (!c || c.userId !== userId || c.deletedAt) return false;
      c.deletedAt = at;
      if (c.consent) c.consent.revokedAt = at;
      return true;
    },
  };
}

export type CharacterDraft = {
  userId: string;
  name: string;
  description: string;
  /** The reference pictures, already the owner's own stored images, with their bytes (for the hashes). */
  references: { key: string; bytes: Uint8Array }[];
  consent: ConsentInput | null;
  /** The signed release ("someone_else"), one of the owner's own stored files, with its bytes. */
  attestation: { key: string; bytes: Uint8Array } | null;
  newId: () => string;
  now: () => string;
};

/**
 * The consent a real face needs: agreed, an adult, the person's name, and (someone else) their release. Run before any
 * picture is read, and again when the character is built.
 */
export function checkConsent(c: ConsentInput | null | undefined, hasRelease: boolean): void {
  if (!c || !c.agree) throw new CharacterRefused(422, "consent_required", "Pictures of a real person need their consent: agree to the statement.", "صور شخص حقيقي تحتاج إلى موافقته: وافق على الإقرار.");
  if (!c.adult) throw new CharacterRefused(422, "minor_refused", ...MINOR_MSG);
  const subjectName = c.subjectName.trim();
  if (!subjectName || subjectName.length > 80) throw new CharacterRefused(400, "invalid_character", "Write the person's name as on the consent.", "اكتب اسم الشخص كما في الموافقة.");
  if (c.subject === "someone_else" && !hasRelease) {
    throw new CharacterRefused(422, "attestation_required", "Upload the person's signed release to use their face.", "ارفع الموافقة الموقّعة من الشخص لاستخدام ملامحه.");
  }
}

/** Checks every rule and builds the character (with its consent record) to store. Throws CharacterRefused. */
export async function buildCharacter(d: CharacterDraft): Promise<Character> {
  const name = d.name.trim();
  const description = d.description.trim();
  if (!name || name.length > 60) throw new CharacterRefused(400, "invalid_character", "Give the character a name (up to 60 characters).", "اكتب اسمًا للشخصية (حتى 60 حرفًا).");
  if (description.length > 600) throw new CharacterRefused(400, "invalid_character", "Keep the description under 600 characters.", "اجعل الوصف أقل من 600 حرف.");
  if (d.references.length > MAX_REFERENCES) throw new CharacterRefused(400, "invalid_character", `Up to ${MAX_REFERENCES} pictures.`, `حتى ${MAX_REFERENCES} صور.`);
  checkPeople(name, description, d.consent?.subjectName);
  const references: CharacterReference[] = [];
  for (const r of d.references) references.push({ key: r.key, sha256: await sha256Hex(r.bytes) });
  // pictures can't be checked for faces here: any picture means a real person, who must have consented
  const kind: CharacterKind = references.length ? "real_person" : "fictional";
  let consent: ConsentRecord | null = null;
  if (kind === "real_person") {
    checkConsent(d.consent, Boolean(d.attestation));
    const c = d.consent!;
    const subjectName = c.subjectName.trim();
    let attestationSha256: string | null = null;
    if (c.subject === "someone_else") {
      attestationSha256 = await sha256Hex(d.attestation!.bytes);
      // SECURITY (part-C finding C-1b): the attestation hash used to be computed and stored but never
      // checked against anything — a pure, inert record. The one thing we CAN check without a human in
      // the loop is that the "signed release" is an actual, distinct file: reject it if it's the same
      // bytes as one of the reference pictures (the trivial bypass of re-uploading the same photo as
      // both the face reference and its own "release") or is implausibly small to be a real document/photo.
      if (references.some((r) => r.sha256 === attestationSha256)) {
        throw new CharacterRefused(422, "attestation_required", "The signed release must be a different file from the reference pictures.", "يجب أن تكون الموافقة الموقّعة ملفًا مختلفًا عن صور المرجع.");
      }
      if (d.attestation!.bytes.byteLength < MIN_ATTESTATION_BYTES) {
        throw new CharacterRefused(422, "attestation_required", "The signed release doesn't look like a real document or photo. Upload the person's actual signed release.", "الموافقة الموقّعة المرفوعة لا تبدو مستندًا أو صورة حقيقية. ارفع الموافقة الموقّعة الفعلية من الشخص.");
      }
    }
    consent = {
      id: d.newId(), subject: c.subject, subjectName, adult: true, statementVersion: CONSENT_VERSION,
      statementSha256: await sha256Hex(CONSENT_TEXT[c.subject].en),
      attestationKey: c.subject === "someone_else" ? d.attestation!.key : null,
      attestationSha256,
      referenceSha256: references.map((r) => r.sha256), createdAt: d.now(), revokedAt: null,
    }; // prettier-ignore
  }
  return { id: d.newId(), userId: d.userId, name, description, kind, references, consent, createdAt: d.now(), deletedAt: null };
}

/**
 * True only if some non-deleted character of this user's was built with this exact stored key as one of
 * its reference pictures — i.e. a consent record (see `buildCharacter`) was recorded for this picture and
 * hasn't been revoked.
 *
 * SECURITY: this is the gate that must run before ANY start image reaches a provider outside the
 * character-creation flow itself (shots, sketch, AI effects). Those routes used to accept any of the
 * caller's own uploaded photos with no consent check at all (part-C finding C-1a) — `ownImageKey`/`stillOk`
 * only prove the caller owns the file, never that anyone consented to it being animated. With no character
 * store configured (`characters === null`), nothing has ever been consented to, so this fails closed (false)
 * rather than silently allowing unconsented use.
 */
export async function imageHasConsent(characters: CharacterStore | null, userId: string, key: string): Promise<boolean> {
  if (!characters) return false;
  const all = await characters.list(userId);
  return all.some((c) => c.consent && !c.consent.revokedAt && c.references.some((r) => r.key === key));
}

/** A shot of a character: refused once revoked; the prompt is checked like the character's own words. */
export function characterShotPrompt(c: Character, prompt: string): string {
  if (c.deletedAt || c.consent?.revokedAt) throw new CharacterRefused(410, "character_revoked", "This character was deleted, so its consent is withdrawn.", "حُذفت هذه الشخصية، لذا سُحبت موافقتها.");
  checkPeople(prompt);
  const look = c.description ? ` (${c.description})` : "";
  const who = c.kind === "real_person" ? "the same person as in the reference picture, keeping their face and look" : `the character ${c.name}${look}`;
  return `Featuring ${who}. ${prompt.trim()}`.slice(0, 1_500);
}

/** What the owner sees: no storage keys beyond their own pictures' count, the consent's provenance. */
export function publicCharacter(c: Character) {
  return {
    id: c.id,
    name: c.name,
    description: c.description,
    kind: c.kind,
    pictures: c.references.length,
    consent: c.consent
      ? { subject: c.consent.subject, subjectName: c.consent.subjectName, adult: true, statementVersion: c.consent.statementVersion, statementSha256: c.consent.statementSha256,
          attestationSha256: c.consent.attestationSha256, referenceSha256: c.consent.referenceSha256, createdAt: c.consent.createdAt } // prettier-ignore
      : null,
    createdAt: c.createdAt,
  };
}
