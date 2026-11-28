"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, Check, CloudLightning, Droplets, Flower2, ImagePlus, Languages, Lightbulb, Loader2, Orbit, PenLine, Scroll, Smile, Snowflake,
  SunMoon, Trash2, User, UserRound, Users, Wand2, Wind, Zap,
} from "lucide-react"; // prettier-ignore
import { cn } from "@/lib/cn";
import { AI_GENERATED_LABEL } from "@/lib/premium/ai-video";
import { uploadReferenceImage } from "@/lib/upload-footage";
import { humanError } from "@/lib/ui/human-error";
import { EngineNotice, SoonBadge } from "./EngineNotice";

/**
 * /motion/ai: three AI video tools for a non-technical creator, one plain question per step (progress dots, one big
 * next button, 44 px targets, English or Arabic with right-to-left layout). The safety rules are the server's
 * (lib/premium/characters.ts, ai-video-routes.ts): this page only explains them in plain words. Prices come from the
 * server's availability answer (the premium shot price); nothing is priced here.
 */

type Tool = "sketch_footage" | "ai_effects" | "ai_characters";
type Lang = "en" | "ar";
type Tier = { id: "premium" | "ultra"; label: string; allowed: boolean; upgrade: string | null; aspects: string[]; durations: { seconds: number; credits: number }[] };
type Availability = {
  tools: Tool[];
  pictures: boolean;
  characters: "ready" | "storage_pending" | "off";
  tiers: Tier[];
  effects: { id: string; label: string; hint: string }[];
  maxReferences: number;
  consent: Record<"me" | "someone_else", { en: string; ar: string }>;
};
type Shot = { id: string; status: "preparing" | "running" | "succeeded" | "failed"; error: string | null; fileUrl: string | null };
type Character = { id: string; name: string; kind: "fictional" | "real_person" };

// ── words ──────────────────────────────────────────────────────────────────

const T = {
  en: {
    title: "AI video", lead: "Pick what you want to make. We'll ask one simple question at a time.",
    back: "Back", next: "Next", motion: "Motion", lang: "العربية",
    tools: { sketch_footage: ["Sketch to video", "Turn a drawing into a video that looks real."], ai_effects: ["Add an effect", "Make a photo snow, glow, shatter and more."], ai_characters: ["Characters", "Make videos starring a character you describe."] },
    soon: "AI video is coming soon to your account.", down: "AI video isn't available right now. Nothing was charged. Please try again later.",
    upload: "Add a photo", uploadSketch: "Add a photo of your drawing", uploadHint: "Tap to choose a picture.", sketchHint: "Dark lines on plain paper work best.",
    pickEffect: "Pick an effect", sketchWhat: "What does your drawing show?", optional: "Optional",
    howLong: "How long?", seconds: (s: number) => `${s} seconds`, better: "Best quality", standard: "Standard quality",
    makeIt: "Make it", making: "Making your video… this takes a few minutes. You can leave this page.", uses: (n: number) => (n ? `This video uses ${n.toLocaleString("en-US")} credits.` : "This video is included for your account."),
    refunded: "If it doesn't work, you get the credits back.", again: "Make another", download: "Download",
    looks: "What should your character look like?", nameLabel: "Their name", lookLabel: "Describe them", lookPh: "A cheerful robot with a round blue body and orange lights",
    addPhotos: "Add photos (optional)", photosNote: "Photos of a real face need permission. We'll ask next.",
    whose: "Whose face is this?", me: ["Me", "It's my own face."], someone: ["Someone else", "A friend, client or family member."], madeUp: ["Made up", "Not a real person. We'll use your description only."],
    meConfirm: "Is this your face? Tick to confirm you're 18 or older and agree we can use it.", yourName: "Your name",
    theirName: "Their name", permission: "Using someone else's face? Upload a photo of their signed permission.", permissionBtn: "Add their signed permission",
    theyAgree: "Tick to confirm they're 18 or older and agreed we can use their face.", fullWording: "Read the full wording",
    madeUpNote: "Your photos won't be used. The character is made from your description.",
    doWhat: "What should they do?", doPh: "Walking through a rainy street at night, smiling at the camera",
    yours: "Your characters", useThis: "Use", delete: "Delete", deleteAsk: (n: string) => `Delete ${n}? We'll stop using their face and no new videos can be made with them.`,
    newChar: "New character", refusedPeople: "We can't make videos of famous people or anyone under 18.", refusedContent: "We can't make that video. Try describing something else.",
    aiMade: AI_GENERATED_LABEL, ready: "Your video is ready.", upgrade: "Your plan doesn't include this yet.",
  },
  ar: {
    title: "فيديو بالذكاء الاصطناعي", lead: "اختر ما تريد صنعه. سنسألك سؤالًا بسيطًا واحدًا في كل خطوة.",
    back: "رجوع", next: "التالي", motion: "الحركة", lang: "English",
    tools: { sketch_footage: ["من رسمة إلى فيديو", "حوّل رسمتك إلى فيديو يبدو حقيقيًا."], ai_effects: ["أضف تأثيرًا", "اجعل صورتك تتساقط عليها الثلوج أو تتوهج أو تتحطم والمزيد."], ai_characters: ["الشخصيات", "اصنع فيديوهات بطلها شخصية تصفها."] },
    soon: "الفيديو بالذكاء الاصطناعي قادم قريبًا إلى حسابك.", down: "الفيديو بالذكاء الاصطناعي غير متاح الآن. لم يُخصم شيء. حاول مرة أخرى لاحقًا.",
    upload: "أضف صورة", uploadSketch: "أضف صورة لرسمتك", uploadHint: "اضغط لاختيار صورة.", sketchHint: "الخطوط الداكنة على ورق أبيض هي الأفضل.",
    pickEffect: "اختر تأثيرًا", sketchWhat: "ماذا تُظهر رسمتك؟", optional: "اختياري",
    howLong: "كم المدة؟", seconds: (s: number) => `${s} ثوانٍ`, better: "أفضل جودة", standard: "جودة عادية",
    makeIt: "اصنعه", making: "نصنع الفيديو الآن… يستغرق ذلك بضع دقائق. يمكنك مغادرة الصفحة.", uses: (n: number) => (n ? `يستخدم هذا الفيديو ${n.toLocaleString("ar-EG")} رصيد.` : "هذا الفيديو مشمول في حسابك."),
    refunded: "إذا لم ينجح، يعود إليك الرصيد.", again: "اصنع فيديو آخر", download: "تنزيل",
    looks: "كيف تبدو شخصيتك؟", nameLabel: "اسمها", lookLabel: "صِفها", lookPh: "روبوت مرح بجسم أزرق دائري وأضواء برتقالية",
    addPhotos: "أضف صورًا (اختياري)", photosNote: "صور الوجوه الحقيقية تحتاج إلى إذن. سنسألك في الخطوة التالية.",
    whose: "وجه من هذا؟", me: ["أنا", "إنه وجهي."], someone: ["شخص آخر", "صديق أو عميل أو أحد أفراد العائلة."], madeUp: ["شخصية خيالية", "ليست شخصًا حقيقيًا. سنستخدم وصفك فقط."],
    meConfirm: "هل هذا وجهك؟ ضع علامة لتؤكد أن عمرك 18 عامًا أو أكثر وأنك توافق على استخدامه.", yourName: "اسمك",
    theirName: "اسمه", permission: "تستخدم وجه شخص آخر؟ ارفع صورة لإذنه الموقّع.", permissionBtn: "أضف إذنه الموقّع",
    theyAgree: "ضع علامة لتؤكد أن عمره 18 عامًا أو أكثر وأنه وافق على استخدام وجهه.", fullWording: "اقرأ النص الكامل",
    madeUpNote: "لن نستخدم صورك. ستُصنع الشخصية من وصفك.",
    doWhat: "ماذا تفعل الشخصية؟", doPh: "تمشي في شارع ممطر ليلًا وتبتسم للكاميرا",
    yours: "شخصياتك", useThis: "استخدم", delete: "حذف", deleteAsk: (n: string) => `حذف ${n}؟ سنتوقف عن استخدام وجهه ولن يمكن صنع فيديوهات جديدة به.`,
    newChar: "شخصية جديدة", refusedPeople: "لا يمكننا صنع فيديوهات للمشاهير أو لأي شخص دون 18 عامًا.", refusedContent: "لا يمكننا صنع هذا الفيديو. جرّب وصف شيء آخر.",
    aiMade: "مصنوع بالذكاء الاصطناعي", ready: "الفيديو جاهز.", upgrade: "خطتك لا تشمل هذا بعد.",
  },
} as const;
type Words = (typeof T)[Lang];

/** The effects in Arabic (the server sends English names and lines). */
const EFFECTS_AR: Record<string, [string, string]> = {
  dust_away: ["يتلاشى كالغبار", "يتفتت الشيء إلى غبار يطير بعيدًا"], shatter: ["تحطّم", "تنكسر الصورة مثل الزجاج"], portal: ["بوابة", "تنفتح بوابة مضيئة في المشهد"],
  day_to_night: ["من النهار إلى الليل", "يمر الوقت من ضوء النهار إلى الليل"], snowfall: ["تساقط الثلج", "يبدأ الثلج في التساقط"], neon_glow: ["توهج نيون", "تضيء الحواف بألوان النيون"],
  liquid_metal: ["معدن سائل", "يتحول شيء إلى كروم سائل"], bloom: ["تفتّح الزهور", "تنمو الزهور في أنحاء الصورة"], storm_rolls_in: ["عاصفة قادمة", "غيوم داكنة وبرق"], paper_fold: ["طيّ الورق", "تنطوي الصورة مثل الورق"],
}; // prettier-ignore
const EFFECT_ICON: Record<string, ReactNode> = {
  dust_away: <Wind />, shatter: <Zap />, portal: <Orbit />, day_to_night: <SunMoon />, snowfall: <Snowflake />, neon_glow: <Lightbulb />,
  liquid_metal: <Droplets />, bloom: <Flower2 />, storm_rolls_in: <CloudLightning />, paper_fold: <Scroll />,
}; // prettier-ignore

// ── calls ──────────────────────────────────────────────────────────────────

type ApiError = Error & { status?: number; code?: string };
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api/premium/ai-video${path}`, { cache: "no-store", ...init, headers: init?.body ? { "Content-Type": "application/json" } : undefined });
  const data = (await res.json().catch(() => null)) as (T & { error?: string; code?: string }) | null;
  if (!res.ok || !data) throw Object.assign(new Error(humanError(new Error(data?.error ?? "That didn't work. Please try again."))), { status: res.status, code: data?.code }) as ApiError;
  return data;
}

/** A refusal in plain, friendly words (the same rules, never which word matched). */
function friendly(e: unknown, w: Words): string {
  const code = (e as ApiError)?.code;
  if (code === "minor_refused" || code === "public_figure_refused") return w.refusedPeople;
  if (code === "content_refused") return w.refusedContent;
  if (code === "plan_upgrade_required") return w.upgrade;
  return humanError(e);
}

/** A drawing photo cleaned in the browser (paper whitened, lines kept black) before it is sent. */
async function cleanSketch(file: File): Promise<File> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext("2d")!;
  g.drawImage(bmp, 0, 0, c.width, c.height);
  const img = g.getImageData(0, 0, c.width, c.height);
  const px = img.data;
  let sum = 0;
  for (let i = 0; i < px.length; i += 4) sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  const paper = sum / (px.length / 4);
  for (let i = 0; i < px.length; i += 4) px[i] = px[i + 1] = px[i + 2] = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] < paper * 0.72 ? 0 : 255;
  g.putImageData(img, 0, 0);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) throw new Error("That picture couldn't be read. Try a PNG or JPEG.");
  return new File([blob], "sketch.png", { type: "image/png" });
}

// ── pieces ─────────────────────────────────────────────────────────────────

function Dots({ n, at }: { n: number; at: number }) {
  return (
    <div className="flex items-center gap-2" aria-label={`${at + 1} / ${n}`} role="img">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={cn("h-2 rounded-full transition-all duration-[var(--dur-base)]", i === at ? "w-6 bg-accent" : i < at ? "w-2 bg-ink" : "w-2 bg-line-strong")} />
      ))}
    </div>
  );
}

/** A step: progress dots, one question, its answer, one big button (and a quiet way back). */
function Step({ n, at, question, children, next, nextLabel, nextDisabled, busy, onBack, backLabel }: {
  n: number; at: number; question: string; children: ReactNode; next: () => void; nextLabel: string; nextDisabled?: boolean; busy?: boolean; onBack?: () => void; backLabel: string;
}) {
  return (
    <section className="grid gap-6" aria-label={question}>
      <Dots n={n} at={at} />
      <h2 className="font-display text-2xl font-semibold leading-tight tracking-[-0.01em] sm:text-3xl" dir="auto">{question}</h2>
      <div className="grid gap-4">{children}</div>
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
        {onBack && (
          <button type="button" onClick={onBack} className="inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-ink hover:bg-surface">
            <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {backLabel}
          </button>
        )}
        <button type="button" onClick={next} disabled={nextDisabled || busy} aria-busy={busy || undefined}
          className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-accent px-8 text-base font-medium text-on-accent transition-colors hover:bg-[color-mix(in_oklab,var(--accent)_88%,white)] disabled:opacity-40 sm:w-auto sm:min-w-56">
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
          {nextLabel}
          {!busy && <ArrowRight className="size-5 rtl:-scale-x-100" aria-hidden />}
        </button>
      </div>
    </section>
  ); // prettier-ignore
}

function BigCard({ on, onClick, icon, title, text }: { on: boolean; onClick: () => void; icon: ReactNode; title: string; text: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on}
      className={cn("flex min-h-24 w-full items-start gap-4 rounded-[var(--radius-lg)] border-2 p-4 text-start transition-colors", on ? "border-accent bg-raised" : "border-line bg-surface hover:border-line-strong")}>
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl border [&>svg]:size-5", on ? "border-accent text-accent-ink" : "border-line text-ink-2")}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-medium">{title}</span>
        <span className="mt-0.5 block text-sm text-muted">{text}</span>
      </span>
      {on && <Check className="mt-1 size-5 shrink-0 text-accent-ink" aria-hidden />}
    </button>
  ); // prettier-ignore
}

function PhotoPick({ files, onFiles, label, hint, multiple = false, max = 1 }: { files: File[]; onFiles: (f: File[]) => void; label: string; hint: string; multiple?: boolean; max?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  return (
    <div className="grid gap-3">
      {urls.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {urls.map((u, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file
            <img key={u} src={u} alt={`${i + 1}`} className="size-28 rounded-[var(--radius-md)] border border-line object-cover sm:size-36" />
          ))}
        </div>
      )}
      <button type="button" onClick={() => input.current?.click()} className="flex min-h-14 w-full items-center gap-3 rounded-[var(--radius-lg)] border-2 border-dashed border-line-strong bg-surface px-4 py-3 text-start hover:border-accent">
        <ImagePlus className="size-6 shrink-0 text-accent-ink" aria-hidden />
        <span><span className="block font-medium">{label}</span><span className="block text-sm text-muted">{hint}</span></span>
      </button>
      <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" multiple={multiple} className="sr-only" tabIndex={-1} aria-hidden
        onChange={(e) => { const f = [...(e.target.files ?? [])].slice(0, max); e.target.value = ""; if (f.length) onFiles(f); }} />
    </div>
  ); // prettier-ignore
}

function Check44({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className={cn("flex min-h-14 cursor-pointer items-start gap-3 rounded-[var(--radius-lg)] border-2 p-4", checked ? "border-accent bg-raised" : "border-line bg-surface")}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-6 shrink-0 accent-[var(--accent)]" />
      <span className="text-[0.9375rem] leading-relaxed">{children}</span>
    </label>
  );
}

const fieldCls = "min-h-12 w-full rounded-[var(--radius-md)] border border-line-strong bg-surface px-4 py-3 text-base text-ink placeholder:text-muted focus:border-ink";

/** "How long?": the lengths of the standard quality (and of the best one when the plan has it), with the price of the pick. */
function Lengths({ a, w, value, onChange }: { a: Availability; w: Words; value: { tier: Tier["id"]; seconds: number }; onChange: (v: { tier: Tier["id"]; seconds: number }) => void }) {
  const tier = a.tiers.find((t) => t.id === value.tier) ?? a.tiers[0];
  const best = a.tiers.find((t) => t.id === "ultra" && t.allowed);
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-3" role="group" aria-label={w.howLong}>
        {tier.durations.map((d) => (
          <button key={d.seconds} type="button" aria-pressed={d.seconds === value.seconds} onClick={() => onChange({ ...value, seconds: d.seconds })}
            className={cn("h-14 min-w-28 rounded-full border-2 px-6 text-lg font-medium", d.seconds === value.seconds ? "border-accent bg-raised" : "border-line bg-surface hover:border-line-strong")}>
            {w.seconds(d.seconds)}
          </button>
        ))}
      </div>
      {best && (
        <Check44 checked={value.tier === "ultra"} onChange={(on) => { const t = a.tiers.find((x) => x.id === (on ? "ultra" : "premium"))!; onChange({ tier: t.id, seconds: t.durations[0].seconds }); }}>
          {w.better}
        </Check44>
      )}
    </div>
  ); // prettier-ignore
}

const creditsFor = (a: Availability, o: { tier: Tier["id"]; seconds: number }) => a.tiers.find((t) => t.id === o.tier)?.durations.find((d) => d.seconds === o.seconds)?.credits ?? 0;

/** Follows the video until it's ready; the result is always labelled AI-made. */
function Result({ shot, setShot, w, onAgain }: { shot: Shot; setShot: (s: Shot) => void; w: Words; onAgain: () => void }) {
  useEffect(() => {
    if (shot.status === "succeeded" || shot.status === "failed") return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/premium/shots/${shot.id}`, { cache: "no-store" }).catch(() => null);
      const d = r?.ok ? ((await r.json()) as { shot: Shot }) : null;
      setShot(d?.shot ?? { ...shot });
    }, 4_000);
    return () => clearTimeout(t);
  }, [shot, setShot]);
  return (
    <section className="grid gap-4" aria-live="polite">
      {shot.status === "failed" ? (
        <p role="alert" className="text-lg">{shot.error ?? w.refunded}</p>
      ) : shot.status !== "succeeded" || !shot.fileUrl ? (
        <p role="status" className="flex items-center gap-3 text-lg"><Loader2 className="size-6 animate-spin text-accent-ink" aria-hidden /> {w.making}</p>
      ) : (
        <figure className="grid gap-3">
          <p className="text-lg font-medium">{w.ready}</p>
          <div className="relative w-full max-w-sm">
            <video src={shot.fileUrl} controls playsInline className="w-full rounded-[var(--radius-lg)] bg-black" />
            <span className="absolute start-2 top-2 rounded-full bg-black/75 px-3 py-1 text-xs text-white">{w.aiMade}</span>
          </div>
          <a href={`${shot.fileUrl}?download=1`} className="inline-flex h-12 w-fit items-center rounded-full border border-line-strong px-5 font-medium">{w.download}</a>
        </figure>
      )}
      <button type="button" onClick={onAgain} className="inline-flex h-12 w-fit items-center rounded-full px-5 text-ink underline underline-offset-4">{w.again}</button>
    </section>
  );
}

// ── the page ───────────────────────────────────────────────────────────────

export function AiVideoStudio({ initial }: { initial: Tool | null }) {
  const [lang, setLang] = useState<Lang>("en");
  const w = T[lang];
  const [a, setA] = useState<Availability | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "soon" | "down">("loading");
  const [tool, setTool] = useState<Tool | null>(initial);
  useEffect(() => {
    api<Availability>("")
      .then((d) => (setA(d), setState("ready"), setTool((t) => (t && d.tools.includes(t) ? t : d.tools.length === 1 ? d.tools[0] : null))))
      .catch((e: ApiError) => setState(e.status === 404 ? "soon" : "down"));
  }, []);

  return (
    <div className="stage-dark min-h-[calc(100dvh-69px)] bg-bg px-4 py-8 text-ink sm:px-8 sm:py-10" dir={lang === "ar" ? "rtl" : "ltr"} lang={lang}>
      <div className="mx-auto grid max-w-2xl gap-8">
        <div className="flex items-center justify-between gap-3">
          <Link href="/motion" className="inline-flex h-11 items-center gap-1.5 text-sm text-muted hover:text-ink"><ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {w.motion}</Link>
          <button type="button" onClick={() => setLang(lang === "en" ? "ar" : "en")} className="inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-sm">
            <Languages className="size-4" aria-hidden /> {w.lang}
          </button>
        </div>
        <header>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">{w.title}</h1>
          {!tool && <p className="mt-2 text-lg text-muted">{w.lead}</p>}
        </header>
        {state === "loading" && <p role="status" aria-busy="true" className="flex items-center gap-2 text-muted"><Loader2 className="size-5 animate-spin" aria-hidden /></p>}
        {state === "soon" && <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line bg-surface p-5"><SoonBadge /> {w.soon}</div>}
        {state === "down" && <EngineNotice title={w.title}>{w.down}</EngineNotice>}
        {state === "ready" && a && !tool && (
          <div className="grid gap-3">
            {a.tools.map((t) => (
              <BigCard key={t} on={false} onClick={() => setTool(t)} title={w.tools[t][0]} text={w.tools[t][1]}
                icon={t === "sketch_footage" ? <PenLine /> : t === "ai_effects" ? <Wand2 /> : <UserRound />} />
            ))}
          </div>
        )}
        {state === "ready" && a && tool && (
          <>
            {a.tools.length > 1 && (
              <button type="button" onClick={() => setTool(null)} className="-mt-4 inline-flex h-11 w-fit items-center gap-1.5 text-sm text-muted hover:text-ink">
                <ArrowLeft className="size-4 rtl:-scale-x-100" aria-hidden /> {w.tools[tool][0]}
              </button>
            )}
            {tool === "ai_characters" ? <CharacterFlow key={lang} a={a} w={w} lang={lang} /> : <PictureFlow key={`${tool}-${lang}`} a={a} w={w} lang={lang} mode={tool === "sketch_footage" ? "sketch" : "effect"} />}
          </>
        )}
      </div>
    </div>
  );
}

/** Sketch to video and effects: add a photo → pick (an effect, or what the drawing shows) → how long → make it. */
function PictureFlow({ a, w, lang, mode }: { a: Availability; w: Words; lang: Lang; mode: "sketch" | "effect" }) {
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<File[]>([]);
  const [effect, setEffect] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [len, setLen] = useState({ tier: a.tiers[0].id, seconds: a.tiers[0].durations[0].seconds });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const reset = () => (setShot(null), setStep(0), setFiles([]), setEffect(null), setText(""));
  if (shot) return <Result shot={shot} setShot={setShot} w={w} onAgain={reset} />;
  if (!a.pictures) return <EngineNotice title={w.title}>{w.down}</EngineNotice>;

  async function make() {
    setBusy(true);
    setError(null);
    try {
      const pic = mode === "sketch" ? await cleanSketch(files[0]) : files[0];
      const imageKey = await uploadReferenceImage(pic);
      const tier = a.tiers.find((t) => t.id === len.tier)!;
      const body = { imageKey, prompt: text, tier: len.tier, durationS: len.seconds, aspect: tier.aspects[0], requestId: crypto.randomUUID(), ...(mode === "effect" ? { effect } : {}) };
      setShot((await api<{ shot: Shot }>(mode === "sketch" ? "/sketch" : "/effects", { method: "POST", body: JSON.stringify(body) })).shot);
    } catch (e) {
      setError(friendly(e, w));
    } finally {
      setBusy(false);
    }
  }

  const n = 4;
  const common = { n, at: step, backLabel: w.back, onBack: step ? () => setStep(step - 1) : undefined };
  if (step === 0) {
    return (
      <Step {...common} question={mode === "sketch" ? w.uploadSketch : w.upload} next={() => setStep(1)} nextLabel={w.next} nextDisabled={!files.length}>
        <PhotoPick files={files} onFiles={setFiles} label={mode === "sketch" ? w.uploadSketch : w.upload} hint={mode === "sketch" ? w.sketchHint : w.uploadHint} />
      </Step>
    );
  }
  if (step === 1) {
    return mode === "effect" ? (
      <Step {...common} question={w.pickEffect} next={() => setStep(2)} nextLabel={w.next} nextDisabled={!effect}>
        <div className="grid grid-cols-2 gap-3">
          {a.effects.map((e) => {
            const [label, hint] = lang === "ar" && EFFECTS_AR[e.id] ? EFFECTS_AR[e.id] : [e.label, e.hint];
            const on = effect === e.id;
            return (
              <button key={e.id} type="button" aria-pressed={on} onClick={() => setEffect(e.id)}
                className={cn("flex min-h-32 flex-col items-start gap-3 rounded-[var(--radius-lg)] border-2 p-4 text-start", on ? "border-accent bg-raised" : "border-line bg-surface hover:border-line-strong")}>
                <span className={cn("flex size-11 items-center justify-center rounded-xl border [&>svg]:size-5", on ? "border-accent text-accent-ink" : "border-line text-ink-2")}>{EFFECT_ICON[e.id] ?? <Wand2 />}</span>
                <span><span className="block font-medium">{label}</span><span className="mt-0.5 block text-sm text-muted">{hint}</span></span>
              </button>
            ); // prettier-ignore
          })}
        </div>
      </Step>
    ) : (
      <Step {...common} question={w.sketchWhat} next={() => setStep(2)} nextLabel={w.next}>
        <label className="grid gap-2"><span className="text-sm text-muted">{w.optional}</span>
          <textarea dir="auto" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} className={fieldCls} placeholder={lang === "ar" ? "كوخ خشبي بجانب بحيرة عند الشروق" : "A wooden cabin by a lake at sunrise"} />
        </label>
      </Step>
    );
  }
  if (step === 2) {
    return (
      <Step {...common} question={w.howLong} next={() => setStep(3)} nextLabel={w.next}>
        <Lengths a={a} w={w} value={len} onChange={setLen} />
      </Step>
    );
  }
  return (
    <Step {...common} question={w.makeIt} next={() => void make()} nextLabel={w.makeIt} busy={busy}>
      <p className="text-lg">{w.uses(creditsFor(a, len))}</p>
      <p className="text-muted">{w.refunded}</p>
      {error && <p role="alert" className="text-lg text-[var(--danger)]">{error}</p>}
    </Step>
  );
}

type Face = "me" | "someone_else" | "made_up" | null;

/**
 * Characters: what they look like (and optional photos) → whose face (only with photos) → what they do → how long →
 * make it. Or pick one of your saved characters and go straight to "What should they do?".
 */
function CharacterFlow({ a, w, lang }: { a: Availability; w: Words; lang: Lang }) {
  const [list, setList] = useState<Character[]>([]);
  const [picked, setPicked] = useState<Character | null>(null);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [look, setLook] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [face, setFace] = useState<Face>(null);
  const [personName, setPersonName] = useState("");
  const [agreed, setAgreed] = useState(false);
  const [permission, setPermission] = useState<File[]>([]);
  const [action, setAction] = useState("");
  const [len, setLen] = useState({ tier: a.tiers[0].id, seconds: a.tiers[0].durations[0].seconds });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const ready = a.characters === "ready";
  useEffect(() => {
    if (ready) api<{ characters: Character[] }>("/characters").then((d) => setList(d.characters)).catch(() => undefined);
  }, [ready]);

  if (!ready) return <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-line bg-surface p-5"><SoonBadge /> {w.soon}</div>;
  if (shot) return <Result shot={shot} setShot={setShot} w={w} onAgain={() => (setShot(null), setStep(picked ? 2 : 0), setAction(""))} />;

  // the steps: 0 look, 1 whose face (only with photos), 2 what they do, 3 how long, 4 make it
  const withPhotos = photos.length > 0 && !picked;
  const order = picked ? [2, 3, 4] : withPhotos ? [0, 1, 2, 3, 4] : [0, 2, 3, 4];
  const at = Math.max(0, order.indexOf(step));
  const go = (d: 1 | -1) => setStep(order[Math.min(order.length - 1, Math.max(0, at + d))]);
  const common = { n: order.length, at, backLabel: w.back, onBack: at ? () => go(-1) : picked ? () => (setPicked(null), setStep(0)) : undefined };
  const faceOk = face === "made_up" || (face === "me" && agreed && personName.trim()) || (face === "someone_else" && agreed && personName.trim() && permission.length > 0);

  async function make() {
    setBusy(true);
    setError(null);
    try {
      let c = picked;
      if (!c) {
        const usePhotos = withPhotos && face !== "made_up";
        const referenceKeys: string[] = [];
        if (usePhotos) for (const p of photos) referenceKeys.push(await uploadReferenceImage(p));
        const attestationKey = usePhotos && face === "someone_else" ? await uploadReferenceImage(permission[0]) : null;
        const consent = usePhotos ? { subject: face, subjectName: personName.trim(), adult: agreed, agree: agreed, attestationKey } : null;
        c = (await api<{ character: Character }>("/characters", { method: "POST", body: JSON.stringify({ name: name.trim(), description: look.trim(), referenceKeys, consent }) })).character;
        setList((l) => [c!, ...l]);
        setPicked(c);
      }
      const tier = a.tiers.find((t) => t.id === len.tier)!;
      setShot((await api<{ shot: Shot }>(`/characters/${c.id}/shots`, { method: "POST", body: JSON.stringify({ prompt: action.trim(), tier: len.tier, durationS: len.seconds, aspect: tier.aspects[0], requestId: crypto.randomUUID() }) })).shot);
    } catch (e) {
      setError(friendly(e, w));
    } finally {
      setBusy(false);
    }
  }

  async function remove(c: Character) {
    if (!confirm(w.deleteAsk(c.name))) return;
    const r = await fetch(`/api/premium/ai-video/characters/${c.id}`, { method: "DELETE" }).catch(() => null);
    if (r?.ok) setList((l) => l.filter((x) => x.id !== c.id));
  }

  return (
    <div className="grid gap-10">
      {step === 0 && list.length > 0 && (
        <section className="grid gap-3" aria-label={w.yours}>
          <h2 className="text-sm font-medium text-muted">{w.yours}</h2>
          {list.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-line bg-surface p-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-line">{c.kind === "real_person" ? <User className="size-5" aria-hidden /> : <Smile className="size-5" aria-hidden />}</span>
              <span className="min-w-0 flex-1 truncate font-medium" dir="auto">{c.name}</span>
              <button type="button" onClick={() => (setPicked(c), setStep(2))} className="inline-flex h-11 items-center rounded-full bg-ink px-5 text-sm font-medium text-bg">{w.useThis}</button>
              <button type="button" onClick={() => void remove(c)} aria-label={`${w.delete} ${c.name}`} className="inline-flex size-11 items-center justify-center rounded-full border border-line-strong"><Trash2 className="size-4" aria-hidden /></button>
            </div>
          ))}
          <h2 className="mt-4 text-sm font-medium text-muted">{w.newChar}</h2>
        </section>
      )}

      {step === 0 && (
        <Step {...common} question={w.looks} next={() => go(1)} nextLabel={w.next} nextDisabled={!name.trim()}>
          <label className="grid gap-2"><span className="text-sm text-muted">{w.nameLabel}</span><input dir="auto" className={fieldCls} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder={lang === "ar" ? "كابتن نوفا" : "Captain Nova"} /></label>
          <label className="grid gap-2"><span className="text-sm text-muted">{w.lookLabel}</span><textarea dir="auto" rows={3} className={fieldCls} value={look} maxLength={600} onChange={(e) => setLook(e.target.value)} placeholder={w.lookPh} /></label>
          <PhotoPick files={photos} onFiles={(f) => (setPhotos(f), setFace(null))} label={w.addPhotos} hint={w.photosNote} multiple max={a.maxReferences} />
        </Step>
      )}

      {step === 1 && (
        <Step {...common} question={w.whose} next={() => go(1)} nextLabel={w.next} nextDisabled={!faceOk}>
          <BigCard on={face === "me"} onClick={() => (setFace("me"), setAgreed(false))} icon={<User />} title={w.me[0]} text={w.me[1]} />
          <BigCard on={face === "someone_else"} onClick={() => (setFace("someone_else"), setAgreed(false))} icon={<Users />} title={w.someone[0]} text={w.someone[1]} />
          <BigCard on={face === "made_up"} onClick={() => setFace("made_up")} icon={<Smile />} title={w.madeUp[0]} text={w.madeUp[1]} />
          {(face === "me" || face === "someone_else") && (
            <div className="grid gap-4 border-t border-line pt-4">
              <label className="grid gap-2"><span className="text-sm text-muted">{face === "me" ? w.yourName : w.theirName}</span><input dir="auto" className={fieldCls} value={personName} maxLength={80} onChange={(e) => setPersonName(e.target.value)} /></label>
              {face === "someone_else" && <PhotoPick files={permission} onFiles={setPermission} label={w.permissionBtn} hint={w.permission} />}
              <Check44 checked={agreed} onChange={setAgreed}>{face === "me" ? w.meConfirm : w.theyAgree}</Check44>
              <details className="text-sm text-muted">
                <summary className="inline-flex min-h-11 cursor-pointer items-center">{w.fullWording}</summary>
                <p className="mt-2" dir={lang === "ar" ? "rtl" : "ltr"}>{a.consent[face][lang]}</p>
              </details>
            </div>
          )}
          {face === "made_up" && <p className="text-muted">{w.madeUpNote}</p>}
        </Step>
      )}

      {step === 2 && (
        <Step {...common} question={picked ? `${w.doWhat} (${picked.name})` : w.doWhat} next={() => go(1)} nextLabel={w.next} nextDisabled={!action.trim()}>
          <textarea dir="auto" rows={3} className={fieldCls} value={action} maxLength={1000} onChange={(e) => setAction(e.target.value)} placeholder={w.doPh} aria-label={w.doWhat} />
        </Step>
      )}

      {step === 3 && (
        <Step {...common} question={w.howLong} next={() => go(1)} nextLabel={w.next}>
          <Lengths a={a} w={w} value={len} onChange={setLen} />
        </Step>
      )}

      {step === 4 && (
        <Step {...common} question={w.makeIt} next={() => void make()} nextLabel={w.makeIt} busy={busy}>
          <p className="text-lg">{w.uses(creditsFor(a, len))}</p>
          <p className="text-muted">{w.refunded}</p>
          {error && <p role="alert" className="text-lg text-[var(--danger)]">{error}</p>}
        </Step>
      )}
    </div>
  );
}
