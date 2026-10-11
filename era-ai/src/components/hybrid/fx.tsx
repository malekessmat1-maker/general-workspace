import type { CSSProperties, ReactNode } from "react";
import type { Footage, HybridSample } from "@/content/hybrid";
import { cn } from "@/lib/cn";
import { a, loop } from "@/components/motion/sceneKit";

/**
 * Original motion layers drawn over real footage. Graphics sit on the side of
 * the frame that `free` says is empty, so the person stays visible. Every
 * element's base style is its finished frame; animations only run on hover.
 */
type P = { s: HybridSample; free: Footage["free"]; c: string };

const side = (free: Footage["free"]) => (free === "left" ? "left" : "right");
const at = (free: Footage["free"], inset = "5%"): CSSProperties => (side(free) === "left" ? { left: inset } : { right: inset });
const sh = "drop-shadow-[0_0.6cqw_1.2cqw_rgba(0,0,0,0.45)]";
const ink = (c: string) => (/^#(?:f|e|d)/i.test(c) ? "#111" : "#fff");

/* ── Type 1 ─────────────────────────────────────────────────────────────── */
function Emoji({ s, free, c }: P) {
  const sets: Record<string, string[]> = { hearts: ["😍", "❤️", "💖"], fire: ["🔥", "🔥", "💯"], laugh: ["😂", "🤣", "😆"], idea: ["💡", "✨", "🧠"], like: ["👍", "❤️", "💬"] };
  const icons = sets[s.variant] ?? sets.hearts;
  return (
    <>
      {icons.map((e, i) => (
        <span key={i} className={cn("absolute text-[13cqw] leading-none", sh)} style={{ ...at(free, `${4 + i * 9}%`), top: `${16 + i * 20}%`, rotate: `${(i - 1) * 12}deg`, ...a("ms-pop", "3s", 0.25 + i * 0.35) }}>
          {e}
        </span>
      ))}
      {s.t?.[0] && (
        <span className="absolute bottom-[14%] rounded-full px-[3cqw] py-[1.2cqw] font-display text-[7cqw] font-extrabold" style={{ ...at(free), background: c, color: ink(c), ...a("ms-pop", "3s", 1.2) }}>
          {s.variant === "like" ? `👍 ${s.t[0]}` : s.t[0]}
        </span>
      )}
    </>
  );
}

function Callout({ s, free, c }: P) {
  const left = side(free) === "left";
  const label = (
    <span className="absolute font-serif text-[7cqw] italic" style={{ ...at(free, "6%"), top: "14%", color: c, textShadow: "0 0.4cqw 1cqw rgba(0,0,0,.6)", ...a("ms-in-up", "4s", 1) }}>
      {s.t?.[0]}
    </span>
  );
  if (s.variant === "underline")
    return (
      <>
        <svg viewBox="0 0 100 20" className="absolute bottom-[22%] left-[20%] w-[60%]" fill="none"><path d="M2 12 C20 4 40 18 60 8 S90 6 98 12" stroke={c} strokeWidth="3" strokeLinecap="round" pathLength={100} strokeDasharray="100" style={a("ms-draw", "4s")} /></svg>
        <span className="absolute bottom-[10%] left-1/2 -translate-x-1/2 font-serif text-[7cqw] italic" style={{ color: c, textShadow: "0 0.4cqw 1cqw rgba(0,0,0,.6)", ...a("ms-in-up", "4s", 0.8) }}>{s.t?.[0]}</span>
      </>
    );
  if (s.variant === "target")
    return (
      <>
        {[0, 1].map((i) => <span key={i} className="absolute left-1/2 top-[30%] size-[44cqw] -translate-x-1/2 rounded-full border-[0.7cqw] border-dashed" style={{ borderColor: c, scale: `${1 - i * 0.3}`, ...loop("ms-spin", `${8 + i * 4}s`) }} />)}
        {label}
      </>
    );
  return (
    <>
      <svg viewBox="0 0 100 125" className="absolute inset-0 size-full" fill="none" stroke={c} strokeWidth="1.6" strokeLinecap="round">
        {s.variant === "circle" ? (
          <ellipse cx={left ? 70 : 30} cy="44" rx="20" ry="15" transform={`rotate(-8 ${left ? 70 : 30} 44)`} pathLength={100} strokeDasharray="100" style={a("ms-draw", "4s")} />
        ) : (
          <path d={left ? "M12 26 C20 40 30 46 44 50 M38 44 L44 50 L36 54" : "M88 26 C80 40 70 46 56 50 M62 44 L56 50 L64 54"} pathLength={100} strokeDasharray="100" style={a("ms-draw", "4s")} />
        )}
      </svg>
      {label}
    </>
  );
}

function Sticker({ s, free, c }: P) {
  const word = s.t?.[0] ?? "WOW";
  const pos: CSSProperties = { ...at(free), top: "18%", ...a("ms-pop", "3.5s", 0.3) };
  const base = cn("absolute max-w-[60%] font-display font-extrabold leading-none", sh);
  switch (s.variant) {
    case "ransom":
      return (
        <div className="absolute flex max-w-[50%] flex-wrap gap-[1cqw]" style={pos}>
          {word.split("").map((ch, i) => <span key={i} className="px-[1cqw] font-display text-[9cqw] font-extrabold" style={{ background: i % 2 ? "#111" : c, color: i % 2 ? "#fff" : "#111", rotate: `${((i * 7) % 11) - 5}deg` }}>{ch}</span>)}
        </div>
      );
    case "marker":
      return <span className={cn(base, "px-[1.5cqw] text-[8cqw]")} style={{ ...pos, top: undefined, bottom: "16%", color: "#fff", backgroundImage: `linear-gradient(transparent 55%, ${c} 55% 90%, transparent 90%)` }}>{word}</span>;
    case "bubble":
      return <span className={cn(base, "rounded-[4cqw] rounded-br-none bg-white px-[3.5cqw] py-[2cqw] text-[6cqw] text-black")} style={pos}>{word}</span>;
    case "stamp":
      return <span className={cn(base, "rotate-[-12deg] rounded-[1cqw] border-[1cqw] px-[2.5cqw] py-[1cqw] text-[7cqw] uppercase")} style={{ ...pos, borderColor: c, color: c, ...a("ms-slam", "3.5s", 0.3) }}>{word}</span>;
    case "tape":
      return <span className={cn(base, "rotate-[-4deg] px-[3cqw] py-[1.6cqw] font-mono text-[4.4cqw] font-medium uppercase text-black")} style={{ ...pos, top: undefined, bottom: "14%", background: c, opacity: 0.95 }}>{word}</span>;
    case "badge":
      return <span className={cn(base, "rotate-[-6deg] rounded-full bg-white px-[3.5cqw] py-[1.6cqw] font-mono text-[6cqw] text-black")} style={pos}>{word}</span>;
    case "torn":
      return <span className={cn(base, "px-[4cqw] py-[2.4cqw] font-serif text-[7cqw] italic text-black [clip-path:polygon(0_8%,10%_0,28%_6%,46%_0,64%_7%,82%_0,100%_6%,100%_92%,86%_100%,66%_94%,48%_100%,30%_93%,12%_100%,0_92%)]")} style={{ ...pos, top: undefined, bottom: "12%", background: c }}>{word}</span>;
    case "neon":
      return <span className={cn(base, "text-[9cqw] uppercase")} style={{ ...pos, color: "#fff", textShadow: `0 0 1cqw ${c}, 0 0 3cqw ${c}, 0 0 6cqw ${c}` }}>{word}</span>;
    case "price":
      return (
        <span className={cn(base, "rotate-[8deg] rounded-[1.5cqw] bg-white px-[3cqw] py-[1.5cqw] text-[8cqw] text-black")} style={pos}>
          <span className="mr-[1.5cqw] inline-block size-[2cqw] rounded-full bg-black/80 align-middle" />
          {word}
        </span>
      );
    default:
      return <span className={cn(base, "rotate-[-5deg] rounded-full px-[3.5cqw] py-[1.8cqw] text-[6.5cqw] uppercase")} style={{ ...pos, background: c, color: ink(c) }}>{word}</span>;
  }
}

function LowerThird({ s, c }: P) {
  const [name = "Name", role = "Title"] = s.t ?? [];
  const slide = a("ms-in-left", "5s", 0, "cubic-bezier(.7,0,.2,1)");
  const wrap = "absolute bottom-[8%] left-[5%] max-w-[90%]";
  switch (s.variant) {
    case "glass":
      return (
        <div className={cn(wrap, "rounded-[2.4cqw] border border-white/30 bg-white/15 px-[3.5cqw] py-[2.2cqw] text-white backdrop-blur-md")} style={slide}>
          <p className="text-[5.4cqw] font-semibold leading-tight">{name}</p>
          <p className="text-[3.4cqw] opacity-80">{role}</p>
        </div>
      );
    case "line":
      return (
        <div className={cn(wrap, "text-white")} style={a("ms-in-up", "5s")}>
          <p className="font-serif text-[6.4cqw] italic leading-tight [text-shadow:0_0.4cqw_1cqw_rgba(0,0,0,.6)]">{name}</p>
          <span className="my-[1cqw] block h-[0.5cqw] w-[60%] origin-left" style={{ background: c, ...a("ms-grow-x", "5s", 0.3) }} />
          <p className="font-mono text-[3.2cqw] uppercase tracking-[0.2em]">{role}</p>
        </div>
      );
    case "podcast":
      return (
        <div className={cn(wrap, "flex items-center gap-[2cqw] rounded-full bg-black/70 py-[1.4cqw] pl-[1.4cqw] pr-[4cqw] text-white backdrop-blur")} style={slide}>
          <span className="flex size-[9cqw] items-center justify-center rounded-full text-[5cqw]" style={{ background: c }}>🎙</span>
          <span><span className="block text-[4.8cqw] font-semibold leading-tight">{name}</span><span className="block text-[3cqw] opacity-75">{role}</span></span>
        </div>
      );
    case "handle":
      return (
        <div className={cn(wrap, "flex items-center gap-[2cqw] rounded-[2cqw] bg-white px-[3cqw] py-[1.8cqw] text-black")} style={slide}>
          <span className="size-[7cqw] rounded-[2cqw]" style={{ background: `linear-gradient(135deg, #F58529, ${c}, #8134AF)` }} />
          <span><span className="block text-[4.8cqw] font-bold leading-tight">{name}</span><span className="block text-[3cqw] text-black/60">{role}</span></span>
        </div>
      );
    case "block":
      return (
        <div className={wrap} style={slide}>
          <p className="inline-block px-[3cqw] py-[1.2cqw] text-[5.2cqw] font-bold text-white" style={{ background: c }}>{name}</p>
          <p className="block w-max bg-white px-[3cqw] py-[1cqw] text-[3.4cqw] text-black">{role}</p>
        </div>
      );
    case "live":
      return (
        <div className={cn(wrap, "flex overflow-hidden rounded-[1cqw] text-white")} style={slide}>
          <span className="flex items-center gap-[1cqw] px-[2.4cqw] font-mono text-[3.6cqw] font-bold" style={{ background: c }}><span className="size-[1.8cqw] rounded-full bg-white" style={loop("ms-pulse", "1s", "ease-in-out")} />LIVE</span>
          <span className="bg-black/75 px-[3cqw] py-[1.4cqw]"><span className="block text-[4.6cqw] font-semibold leading-tight">{name}</span><span className="block text-[3cqw] opacity-75">{role}</span></span>
        </div>
      );
    case "coach":
      return (
        <div className={cn(wrap, "text-white")} style={slide}>
          <p className="w-max rounded-t-[1cqw] px-[2.4cqw] py-[0.8cqw] font-mono text-[3cqw] font-bold uppercase text-black" style={{ background: c }}>{role}</p>
          <p className="w-max bg-black/80 px-[3cqw] py-[1.2cqw] font-display text-[7cqw] font-extrabold uppercase italic leading-none">{name}</p>
        </div>
      );
    case "news":
      return (
        <div className="absolute inset-x-0 bottom-[6%]" style={slide}>
          <p className="mx-[4%] w-max px-[2.4cqw] py-[0.8cqw] font-mono text-[3cqw] font-bold uppercase text-white" style={{ background: c }}>{role}</p>
          <p className="bg-white px-[4%] py-[1.6cqw] text-[5cqw] font-bold text-black">{name}</p>
        </div>
      );
    case "side":
      return (
        <div className="absolute right-[5%] top-[12%] flex flex-col items-end gap-[1cqw] text-right" style={a("ms-in-up", "5s")}>
          <span className="h-[12cqw] w-[0.8cqw]" style={{ background: c }} />
          <p className="font-display text-[7cqw] font-extrabold leading-none text-white [text-shadow:0_0.4cqw_1cqw_rgba(0,0,0,.5)]">{name}</p>
          <p className="font-mono text-[3cqw] uppercase tracking-[0.18em] text-white/90">{role}</p>
        </div>
      );
    default:
      return (
        <div className={cn(wrap, "flex overflow-hidden")} style={slide}>
          <span className="w-[1.6cqw]" style={{ background: c }} />
          <div className="bg-white px-[3.5cqw] py-[2cqw] text-black">
            <p className="text-[5.4cqw] font-bold leading-tight">{name}</p>
            <p className="text-[3.4cqw] opacity-70">{role}</p>
          </div>
        </div>
      );
  }
}

/* ── Type 2 ─────────────────────────────────────────────────────────────── */
function Kinetic({ s, free, c }: P) {
  const w = s.t ?? ["MOVE"];
  const display = "font-display font-extrabold uppercase leading-[0.86] tracking-[-0.03em]";
  if (s.variant === "words")
    return (
      <div className="absolute inset-x-[6%] bottom-[10%] flex flex-wrap gap-x-[2.5cqw]">
        {w.map((x, i) => <span key={i} className={cn(display, "text-[13cqw]")} style={{ color: i === w.length - 1 ? c : "#fff", textShadow: "0 0.6cqw 2cqw rgba(0,0,0,.5)", ...a("ms-slam", "4s", i * 0.35) }}>{x}</span>)}
      </div>
    );
  if (s.variant === "number")
    return (
      <div className="absolute top-[10%]" style={at(free)}>
        <p className={cn(display, "text-[30cqw]")} style={{ color: c, ...a("ms-count-in", "4s") }}>{w[0]}</p>
        <p className="font-mono text-[3.6cqw] uppercase tracking-[0.2em] text-white">{w[1]}</p>
      </div>
    );
  if (s.variant === "marquee")
    return (
      <div className="absolute inset-y-0 flex w-[18%] justify-center overflow-hidden" style={at(free, "0")}>
        <p className={cn(display, "whitespace-nowrap text-[16cqw] [writing-mode:vertical-rl]")} style={{ color: c, ...loop("ms-scroll-up", "5s") }}>{`${w[0]} · ${w[0]} · ${w[0]} · ${w[0]} ·`}</p>
      </div>
    );
  return (
    <div className="absolute inset-y-[8%] flex flex-col justify-center" style={at(free, "4%")}>
      {[0, 1, 2, 3, 4].map((i) => (
        <p key={i} className={cn(display, "text-[14cqw]")} style={{ color: i === 2 ? c : "transparent", WebkitTextStroke: i === 2 ? undefined : `0.3cqw ${c}`, opacity: i === 2 ? 1 : 0.7, ...a(i % 2 ? "ms-slide-l" : "ms-slide-r", "4s", i * 0.08, "cubic-bezier(.7,0,.2,1)") }}>
          {w[0]}
        </p>
      ))}
    </div>
  );
}

function Card({ free, children, top = "10%", w = "46%" }: { free: Footage["free"]; children: ReactNode; top?: string; w?: string }) {
  return (
    <div className="absolute rounded-[3cqw] border border-white/25 bg-black/45 p-[3cqw] text-white backdrop-blur-md" style={{ ...at(free, "5%"), top, width: w, ...a("ms-in-up", "5s") }}>
      {children}
    </div>
  );
}

function Data({ s, free, c }: P) {
  const [t0 = "", t1 = "", t2 = ""] = s.t ?? [];
  const big = <p className="font-display text-[8cqw] font-extrabold leading-none">{t0}</p>;
  const small = <p className="mt-[0.6cqw] text-[3cqw] opacity-75">{t1}</p>;
  switch (s.variant) {
    case "bars":
      return <Card free={free}>{big}{small}<div className="mt-[2cqw] flex h-[14cqw] items-end gap-[1.2cqw]">{[40, 55, 48, 72, 92].map((h, i) => <span key={i} className="flex-1 origin-bottom rounded-t-[0.6cqw]" style={{ height: `${h}%`, background: i === 4 ? c : "rgba(255,255,255,.45)", ...a("ms-grow-y", "5s", 0.2 + i * 0.1) }} />)}</div></Card>;
    case "line":
    case "growth":
      return (
        <Card free={free}>
          {big}{small}
          <svg viewBox="0 0 100 40" className="mt-[2cqw] w-full" fill="none"><path d="M0 34 L18 28 L34 30 L50 18 L66 22 L82 10 L100 4" stroke={c} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" pathLength={100} strokeDasharray="100" style={a("ms-draw", "5s", 0.3)} /></svg>
        </Card>
      );
    case "donut":
      return (
        <Card free={free} w="40%">
          <div className="relative mx-auto w-[80%]">
            <svg viewBox="0 0 100 100" className="-rotate-90"><circle cx="50" cy="50" r="38" stroke="rgba(255,255,255,.25)" strokeWidth="12" fill="none" /><circle cx="50" cy="50" r="38" stroke={c} strokeWidth="12" fill="none" pathLength={100} strokeDasharray="72 100" style={a("ms-arc", "5s", 0.3)} /></svg>
            <span className="absolute inset-0 flex items-center justify-center font-display text-[6cqw] font-extrabold">{t0}</span>
          </div>
          <p className="mt-[1cqw] text-center text-[3cqw] opacity-75">{t1}</p>
        </Card>
      );
    case "counter":
      return (
        <div className="absolute top-[10%] flex items-center gap-[2cqw] rounded-full bg-black/55 py-[1.4cqw] pl-[1.4cqw] pr-[3.5cqw] text-white backdrop-blur" style={{ ...at(free), ...a("ms-pop", "4s") }}>
          <span className="flex size-[8cqw] items-center justify-center rounded-full text-[4.4cqw]" style={{ background: c }}>▶</span>
          <span><span className="block font-display text-[6cqw] font-extrabold leading-none">{t0}</span><span className="block text-[3cqw] opacity-75">{t1}</span></span>
        </div>
      );
    case "hud":
      return (
        <>
          {[0, 1, 2].map((i) => <span key={i} className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[0.4cqw] border-dashed" style={{ width: `${44 + i * 16}cqw`, height: `${44 + i * 16}cqw`, borderColor: c, opacity: 0.8 - i * 0.2, ...loop(i % 2 ? "ms-spin" : "ms-spin", `${6 + i * 3}s`) }} />)}
          <span className="absolute top-[10%] font-mono text-[3.4cqw] tracking-[0.3em]" style={{ ...at(free), color: c }}>{t0} · 98%</span>
        </>
      );
    case "map":
      return (
        <Card free={free} w="44%">
          <svg viewBox="0 0 100 60" className="w-full"><path d="M0 40 C20 30 30 44 50 36 S80 20 100 30 L100 60 L0 60Z" fill="rgba(255,255,255,.25)" /><circle cx="54" cy="30" r="4" fill={c} style={loop("ms-pulse", "1.4s", "ease-in-out")} /></svg>
          <p className="mt-[1cqw] text-[4.6cqw] font-bold">{t0}</p>
          <p className="font-mono text-[2.8cqw] opacity-75">{t1}</p>
        </Card>
      );
    case "progress":
      return (
        <Card free={free}>
          {[t0, t1, t2].map((x, i) => (
            <div key={i} className={i ? "mt-[2cqw]" : ""}>
              <p className="text-[3.2cqw]">{x}</p>
              <span className="mt-[0.6cqw] block h-[1.4cqw] rounded-full bg-white/20"><span className="block h-full origin-left rounded-full" style={{ width: `${90 - i * 22}%`, background: c, ...a("ms-grow-x", "5s", 0.2 + i * 0.2) }} /></span>
            </div>
          ))}
        </Card>
      );
    case "pulse":
      return (
        <Card free={free} w="44%">
          <svg viewBox="0 0 100 30" className="w-full" fill="none"><path d="M0 18 H30 L36 6 L44 28 L50 12 L56 18 H100" stroke={c} strokeWidth="2.6" strokeLinejoin="round" pathLength={100} strokeDasharray="100" style={loop("ms-draw", "1.6s")} /></svg>
          <p className="mt-[1cqw] font-display text-[6.4cqw] font-extrabold">❤ {t0}</p>
        </Card>
      );
    case "ticker":
      return (
        <div className="absolute inset-x-0 bottom-[6%] flex overflow-hidden bg-black/70 py-[1.6cqw] text-white backdrop-blur">
          <div className="flex w-max gap-[6cqw] whitespace-nowrap px-[3cqw] font-mono text-[4cqw]" style={loop("ms-ticker", "8s")}>
            {[...(s.t ?? []), ...(s.t ?? [])].map((x, i) => <span key={i}>{x.split(" ")[0]} <b style={{ color: c }}>{x.split(" ")[1]}</b></span>)}
          </div>
        </div>
      );
    case "poll":
      return (
        <Card free={free}>
          <p className="text-[3.6cqw] font-semibold">Worth it?</p>
          {[t0, t1].map((x, i) => (
            <div key={i} className="relative mt-[2cqw] overflow-hidden rounded-[1.5cqw] bg-white/15 px-[2cqw] py-[1.2cqw] text-[3.4cqw]">
              <span className="absolute inset-y-0 left-0 origin-left" style={{ width: i ? "36%" : "64%", background: i ? "rgba(255,255,255,.25)" : c, ...a("ms-grow-x", "5s", 0.3) }} />
              <span className="relative">{x}</span>
            </div>
          ))}
        </Card>
      );
    default:
      return null;
  }
}

/** Wipes from clip A to clip B; the second video is layered with an animated clip-path. */
export const transitionClip: Record<string, string> = {
  iris: "ms-tr-iris", slab: "ms-tr-slab", blinds: "ms-tr-blinds", doors: "ms-tr-doors", zoom: "ms-tr-zoom", stripes: "ms-tr-slab",
  triangle: "ms-tr-triangle", glitch: "ms-tr-glitch", ink: "ms-tr-iris", swipe: "ms-tr-swipe", rip: "ms-tr-rip",
};

function Transition({ s, c }: P) {
  // The B clip itself is rendered by HybridTile; this layer adds the coloured leading edge.
  const edge: Record<string, ReactNode> = {
    stripes: [0, 1, 2].map((i) => <span key={i} className="absolute inset-y-0 w-[30%]" style={{ left: `${i * 34}%`, background: i % 2 ? c : "#fff", opacity: 0, ...a("ms-tr-bar", "4s", i * 0.12, "cubic-bezier(.7,0,.2,1)") }} />),
    slab: <span className="absolute inset-y-[-20%] w-[30%] -skew-x-12" style={{ background: c, opacity: 0, ...a("ms-tr-bar", "4s", 0, "cubic-bezier(.7,0,.2,1)") }} />,
    swipe: <span className="absolute inset-x-0 h-[12%]" style={{ background: c, opacity: 0, ...a("ms-tr-bar-y", "4s", 0, "cubic-bezier(.7,0,.2,1)") }} />,
    ink: <span className="absolute left-1/2 top-1/2 size-[20cqw] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[2cqw]" style={{ background: c, opacity: 0, ...a("ms-ink", "4s") }} />,
  };
  return (
    <>
      {edge[s.variant] ?? null}
      <span className="absolute left-[5%] top-[5%] rounded-full bg-black/55 px-[2.4cqw] py-[0.8cqw] font-mono text-[3cqw] uppercase tracking-[0.15em] text-white">{s.name}</span>
    </>
  );
}

function Logo({ s, c }: P) {
  const word = s.t?.[0] ?? "BRAND";
  if (s.variant === "corner")
    return (
      <div className="absolute right-[5%] top-[5%] flex items-center gap-[1.6cqw] rounded-full bg-black/55 py-[1.2cqw] pl-[1.2cqw] pr-[3cqw] text-white backdrop-blur" style={a("ms-pop", "4s")}>
        <span className="size-[6cqw] rounded-full" style={{ background: c }} />
        <span className="font-display text-[4.4cqw] font-extrabold tracking-[0.12em]">{word}</span>
      </div>
    );
  const anim: Record<string, CSSProperties> = {
    sweep: a("ms-fade-track", "4s"),
    draw: a("ms-in-up", "4s", 0.6),
    blur: a("ms-count-in", "4s"),
    stamp: a("ms-slam", "4s"),
  };
  return (
    <div className="absolute inset-x-0 top-[9%] flex flex-col items-center gap-[2cqw]">
      {s.variant === "draw" && (
        <svg viewBox="0 0 100 100" className="w-[22%]" fill="none"><circle cx="50" cy="50" r="40" stroke={c} strokeWidth="4" pathLength={100} strokeDasharray="100" style={a("ms-draw", "4s")} /><path d="M32 62 L50 30 L68 62" stroke={c} strokeWidth="5" strokeLinejoin="round" pathLength={100} strokeDasharray="100" style={a("ms-draw", "4s", 0.3)} /></svg>
      )}
      <span className={cn("font-display text-[9cqw] font-extrabold tracking-[0.18em]", s.variant === "stamp" && "border-[0.8cqw] px-[3cqw]")} style={{ color: c, borderColor: c, textShadow: s.variant === "blur" ? `0 0 3cqw ${c}` : "0 0.5cqw 1.5cqw rgba(0,0,0,.5)", ...anim[s.variant] }}>
        {word}
      </span>
      {s.variant === "sweep" && <span className="absolute inset-y-0 w-[20%] -skew-x-12 bg-white/30 blur-[2cqw]" style={loop("ms-sweep", "3s", "ease-in-out")} />}
    </div>
  );
}

/* ── Type 3 ─────────────────────────────────────────────────────────────── */
function Tracked({ s, free, c }: P) {
  const left = side(free) === "left";
  const [l1 = "", l2 = "", l3 = ""] = s.t ?? [];
  return (
    <div className="absolute inset-0" style={loop("ms-track-drift", "4s", "ease-in-out")}>
      <span className="absolute left-1/2 top-[38%] size-[3cqw] -translate-x-1/2 rounded-full border-[0.6cqw] bg-black/40" style={{ borderColor: c }} />
      <span className="absolute top-[39%] h-[0.4cqw] w-[24%] origin-left" style={{ left: left ? "26%" : "52%", background: c, rotate: left ? "-160deg" : "-20deg", ...a("ms-grow-x", "4s", 0.2) }} />
      <div className={cn("absolute top-[18%] rounded-[2cqw] bg-black/60 px-[3cqw] py-[1.8cqw] text-white backdrop-blur", left ? "left-[5%]" : "right-[5%]")} style={{ borderLeft: `0.8cqw solid ${c}`, ...a("ms-pop", "4s", 0.5) }}>
        {s.variant === "checks" ? (
          [l1, l2, l3].map((x, i) => <p key={i} className="text-[3.6cqw]" style={a("ms-in-up", "4s", 0.7 + i * 0.25)}><span style={{ color: c }}>✓</span> {x}</p>)
        ) : (
          <>
            <p className="text-[4.6cqw] font-semibold leading-tight">{s.variant === "location" ? `📍 ${l1}` : l1}</p>
            {l2 && <p className="text-[3.2cqw]" style={{ color: s.variant === "price" ? c : undefined, fontWeight: s.variant === "price" ? 800 : undefined, fontSize: s.variant === "price" ? "6cqw" : undefined }}>{l2}</p>}
          </>
        )}
      </div>
    </div>
  );
}

function Screen({ s, free, c }: P) {
  const left = side(free) === "left";
  const lines = s.t ?? [];
  const body: Record<string, ReactNode> = {
    chat: lines.map((m, i) => <span key={i} className={cn("max-w-[86%] rounded-[2cqw] px-[2cqw] py-[1.2cqw] text-[2.8cqw]", i % 2 ? "self-end text-white" : "self-start bg-black/10 text-black")} style={{ background: i % 2 ? c : undefined, ...a("ms-pop", "5s", 0.3 + i * 0.5) }}>{m}</span>),
    feed: [0, 1].map((i) => <span key={i} className="aspect-[4/5] w-full rounded-[1.5cqw]" style={{ background: i ? "#ddd" : `linear-gradient(135deg, ${c}, #FACC15)`, ...a("ms-in-up", "5s", i * 0.3) }} />),
    pay: (
      <>
        <span className="mx-auto mt-[3cqw] flex size-[12cqw] items-center justify-center rounded-full text-[6cqw] text-white" style={{ background: c, ...a("ms-pop", "5s", 0.4) }}>✓</span>
        <p className="mt-[2cqw] text-center text-[5cqw] font-bold text-black">{lines[0]}</p>
        <p className="text-center text-[3cqw] text-black/60">{lines[1]}</p>
      </>
    ),
    stats: <div className="mt-[2cqw] flex h-[20cqw] items-end gap-[1cqw]">{[30, 50, 40, 70, 90].map((h, i) => <span key={i} className="flex-1 origin-bottom rounded-t-[0.6cqw]" style={{ height: `${h}%`, background: c, ...a("ms-grow-y", "5s", i * 0.1) }} />)}</div>,
    rec: (
      <>
        <span className="mt-[2cqw] flex items-center gap-[1cqw] font-mono text-[3cqw] font-bold" style={{ color: c }}><span className="size-[2cqw] rounded-full" style={{ background: c, ...loop("ms-pulse", "1s", "ease-in-out") }} />{lines[0]}</span>
        <span className="mx-auto mt-[4cqw] size-[10cqw] rounded-full border-[1cqw] border-black/20" style={{ background: c }} />
      </>
    ),
    app: (
      <>
        <span className="mx-auto mt-[2cqw] size-[12cqw] rounded-[3cqw]" style={{ background: c, ...a("ms-pop", "5s", 0.3) }} />
        <p className="mt-[2cqw] text-center text-[4cqw] font-bold text-black">{lines[0]}</p>
        <p className="text-center text-[2.8cqw] text-black/60">{lines[1]}</p>
        <span className="mx-auto mt-[2cqw] block w-max rounded-full px-[3cqw] py-[1cqw] text-[2.8cqw] font-semibold text-white" style={{ background: c }}>Get</span>
      </>
    ),
  };
  if (s.variant === "notify")
    return (
      <div className={cn("absolute top-[8%] flex w-[56%] flex-col gap-[1.6cqw]", left ? "left-[4%]" : "right-[4%]")}>
        {lines.map((m, i) => (
          <div key={i} className="flex items-center gap-[1.6cqw] rounded-[2.4cqw] bg-white/85 px-[2cqw] py-[1.4cqw] text-[3cqw] text-black shadow-lg backdrop-blur" style={a("ms-in-up", "5s", i * 0.45)}>
            <span className="size-[5cqw] shrink-0 rounded-[1.2cqw]" style={{ background: c }} />
            {m}
          </div>
        ))}
      </div>
    );
  if (s.variant === "window")
    return (
      <div className={cn("absolute top-[10%] w-[58%] overflow-hidden rounded-[2cqw] bg-white shadow-2xl", left ? "left-[4%]" : "right-[4%]")} style={a("ms-in-up", "5s")}>
        <div className="flex gap-[1cqw] bg-black/10 px-[2cqw] py-[1.4cqw]">{[0, 1, 2].map((i) => <span key={i} className="size-[1.8cqw] rounded-full bg-black/25" />)}<span className="ml-[2cqw] text-[2.6cqw] text-black/60">{lines[0]}</span></div>
        <div className="grid grid-cols-3 gap-[1.4cqw] p-[2cqw]">{Array.from({ length: 6 }, (_, i) => <span key={i} className="aspect-video rounded-[1cqw]" style={{ background: i === 1 ? c : "#e5e5e5", ...a("ms-pop", "5s", 0.2 + i * 0.1) }} />)}</div>
      </div>
    );
  return (
    <div className={cn("absolute top-[8%] h-[64%] w-[36%] rounded-[4cqw] border-[1cqw] border-black bg-white p-[2cqw] shadow-2xl", left ? "left-[5%] rotate-[-6deg]" : "right-[5%] rotate-[6deg]")} style={a("ms-in-up", "5s")}>
      <span className="mx-auto mb-[2cqw] block h-[1.4cqw] w-[30%] rounded-full bg-black/80" />
      <div className="flex flex-col gap-[1.6cqw]">{body[s.variant]}</div>
    </div>
  );
}

function Mixed({ s, free, c }: P) {
  const stroke = { stroke: c, strokeWidth: 1.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  const draw = (d = 0) => a("ms-draw", "4s", d);
  switch (s.variant) {
    case "crown":
      return <svg viewBox="0 0 100 125" className="absolute inset-0 size-full"><path d="M36 22 L40 8 L48 18 L54 6 L60 18 L68 8 L66 22 Z" {...stroke} pathLength={100} strokeDasharray="100" style={draw()} /></svg>;
    case "sparkles":
      return (
        <svg viewBox="0 0 100 125" className="absolute inset-0 size-full">
          {[[16, 22], [84, 30], [12, 70], [88, 78], [78, 12]].map(([x, y], i) => <path key={i} d={`M${x} ${y - 6} L${x} ${y + 6} M${x - 6} ${y} L${x + 6} ${y} M${x - 3} ${y - 3} L${x + 3} ${y + 3} M${x + 3} ${y - 3} L${x - 3} ${y + 3}`} {...stroke} pathLength={100} strokeDasharray="100" style={draw(i * 0.2)} />)}
        </svg>
      );
    case "outline":
      return <svg viewBox="0 0 100 125" className="absolute inset-0 size-full"><path d="M50 8 C66 8 70 24 66 36 C80 44 84 70 82 125 M50 8 C34 8 30 24 34 36 C20 44 16 70 18 125" {...stroke} strokeWidth={1.2} style={{ filter: `drop-shadow(0 0 1.5cqw ${c})`, ...draw() }} pathLength={100} strokeDasharray="100" /></svg>;
    case "polaroid":
      return (
        <>
          <div className="pointer-events-none absolute inset-[5%] border-[3cqw] border-b-[14cqw] border-white shadow-xl" style={a("ms-drop", "4s")} />
          <span className="absolute bottom-[8%] left-1/2 -translate-x-1/2 font-serif text-[6cqw] italic text-black" style={a("ms-in-up", "4s", 0.6)}>{s.t?.[0]}</span>
        </>
      );
    case "film":
      return (
        <>
          {["left-0", "right-0"].map((p) => (
            <div key={p} className={cn("absolute inset-y-0 flex w-[8%] flex-col justify-around overflow-hidden bg-black py-[2cqw]", p)}>
              <div className="flex flex-col gap-[3cqw]" style={loop("ms-scroll-up", "3s")}>{Array.from({ length: 24 }, (_, i) => <span key={i} className="mx-auto h-[3cqw] w-[4cqw] rounded-[0.6cqw] bg-white/85" />)}</div>
            </div>
          ))}
        </>
      );
    case "halftone":
      return <div className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(60%_50%_at_50%_40%,transparent_55%,#000_75%)]" style={{ backgroundImage: `radial-gradient(${c} 0.6cqw, transparent 0.7cqw)`, backgroundSize: "3cqw 3cqw", ...a("ms-in-up", "4s") }} />;
    case "cutouts":
      return (
        <>
          {[["8%", "14%", "-10deg", "rounded-full"], ["70%", "10%", "8deg", ""], ["74%", "62%", "-6deg", "rounded-[2cqw]"]].map(([l, t, r, cls], i) => (
            <span key={i} className={cn("absolute size-[18cqw] border-[1cqw] border-white shadow-lg", cls)} style={{ left: l, top: t, rotate: r, background: i === 1 ? "#FACC15" : c, ...a("ms-drop", "4s", i * 0.25) }} />
          ))}
          <span className="absolute left-[8%] top-[60%] rotate-[-8deg] bg-white px-[2cqw] font-display text-[9cqw] font-extrabold text-black" style={a("ms-slam", "4s", 0.8)}>{s.t?.[0]}</span>
        </>
      );
    case "notes":
      return (
        <div className="absolute top-[8%] w-[38%] rotate-[4deg] p-[3cqw] font-serif text-[4.4cqw] italic text-black shadow-lg" style={{ ...at(free), background: c, ...a("ms-drop", "4s") }}>
          <span className="absolute -top-[2cqw] left-1/2 h-[4cqw] w-[40%] -translate-x-1/2 rotate-[-4deg] bg-white/60" />
          {s.t?.[0]}
        </div>
      );
    case "arrows":
      return (
        <>
          <svg viewBox="0 0 100 125" className="absolute inset-0 size-full">
            <path d="M10 20 C20 34 26 40 34 44 M28 38 L34 44 L26 46" {...stroke} pathLength={100} strokeDasharray="100" style={draw()} />
            <path d="M90 20 C80 34 74 40 66 44 M72 38 L66 44 L74 46" {...stroke} pathLength={100} strokeDasharray="100" style={draw(0.3)} />
          </svg>
          <span className="absolute left-1/2 top-[6%] -translate-x-1/2 font-serif text-[8cqw] italic" style={{ color: c, ...a("ms-in-up", "4s", 0.6) }}>{s.t?.[0]}</span>
        </>
      );
    case "torn":
      return (
        <>
          <div className="absolute inset-x-0 bottom-0 h-[18%] [clip-path:polygon(0_20%,8%_8%,18%_18%,30%_4%,44%_16%,58%_2%,72%_14%,86%_4%,100%_16%,100%_100%,0_100%)]" style={{ background: c, ...a("ms-in-up", "4s") }} />
          <span className="absolute bottom-[4%] left-[6%] font-serif text-[7cqw] italic text-black" style={a("ms-in-up", "4s", 0.4)}>{s.t?.[0]}</span>
        </>
      );
    default:
      return null;
  }
}

/* ── Split screens (layout only; HybridTile renders the videos into slots) ── */
export const splitSlots: Record<string, string[]> = {
  halves: ["inset-y-0 left-0 w-1/2", "inset-y-0 right-0 w-1/2"],
  stack: ["inset-x-0 top-0 h-1/2", "inset-x-0 bottom-0 h-1/2"],
  columns: ["inset-y-0 left-0 w-1/3", "inset-y-0 left-1/3 w-1/3", "inset-y-0 right-0 w-1/3"],
  pip: ["inset-0", "bottom-[6%] right-[6%] h-[34%] w-[34%] rounded-[2cqw] border-[0.8cqw] border-white shadow-xl"],
  diagonal: ["inset-0", "inset-0 [clip-path:polygon(60%_0,100%_0,100%_100%,30%_100%)]"],
  grid: ["left-0 top-0 h-1/2 w-1/2", "right-0 top-0 h-1/2 w-1/2", "bottom-0 left-0 h-1/2 w-1/2", "bottom-0 right-0 h-1/2 w-1/2"],
  slide: ["inset-0", "inset-y-0 right-0 w-1/2"],
  beforeafter: ["inset-0", "inset-0"],
  frames: ["left-[6%] top-[6%] h-[44%] w-[56%] rotate-[-3deg] border-[1cqw] border-white shadow-xl", "right-[6%] top-[30%] h-[40%] w-[50%] rotate-[4deg] border-[1cqw] border-white shadow-xl", "bottom-[6%] left-[14%] h-[34%] w-[46%] rotate-[-2deg] border-[1cqw] border-white shadow-xl"],
};

export const splitAnim: Record<string, string | undefined> = { slide: "ms-in-left", beforeafter: "ms-reveal" };

function SplitDecor({ s }: P) {
  if (s.variant === "beforeafter")
    return (
      <>
        <span className="absolute left-[5%] top-[5%] rounded-full bg-black/60 px-[2.4cqw] py-[0.8cqw] font-mono text-[3cqw] uppercase text-white">{s.t?.[0]}</span>
        <span className="absolute right-[5%] top-[5%] rounded-full bg-white px-[2.4cqw] py-[0.8cqw] font-mono text-[3cqw] uppercase text-black">{s.t?.[1]}</span>
      </>
    );
  if (s.variant === "halves" || s.variant === "columns" || s.variant === "stack")
    return <span className={cn("absolute bg-white", s.variant === "stack" ? "inset-x-0 top-1/2 h-[0.8cqw] -translate-y-1/2" : "inset-y-0 left-1/2 w-[0.8cqw] -translate-x-1/2", s.variant === "columns" && "hidden")} />;
  return null;
}

export function FxLayer({ s, free }: { s: HybridSample; free: Footage["free"] }) {
  const c = s.color ?? "#FF5A1F";
  const p = { s, free, c };
  switch (s.fx) {
    case "emoji": return <Emoji {...p} />;
    case "callout": return <Callout {...p} />;
    case "sticker": return <Sticker {...p} />;
    case "lower-third": return <LowerThird {...p} />;
    case "kinetic": return <Kinetic {...p} />;
    case "data": return <Data {...p} />;
    case "transition": return <Transition {...p} />;
    case "logo": return <Logo {...p} />;
    case "tracked": return <Tracked {...p} />;
    case "screen": return <Screen {...p} />;
    case "mixed": return <Mixed {...p} />;
    case "split": return <SplitDecor {...p} />;
  }
}
