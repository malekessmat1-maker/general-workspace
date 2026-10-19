import type { ReactNode } from "react";
import type { SceneSpec } from "@/content/motionLibrary";
import { cn } from "@/lib/cn";
import { Grain, a, display, loop, pick } from "./sceneKit";

/** Scene kinds that appear many times get variants so no two styles look alike. */
type P = { t: readonly string[]; c: SceneSpec["c"]; v?: string };

/* ── Characters ─────────────────────────────────────────────────────────── */
const skin = "color-mix(in srgb, var(--ac2) 45%, #f1c8a6)";

function Person({ hair = "cap", children }: { hair?: "cap" | "bun" | "long" | "curly"; children?: ReactNode }) {
  return (
    <>
      {hair === "long" && <span className="absolute left-1/2 top-[-3%] h-[46%] w-[34cqw] -translate-x-1/2 rounded-t-full rounded-b-[3cqw] bg-[var(--fg)]" />}
      <span className="absolute bottom-0 left-[14%] h-[52%] w-[72%] rounded-t-[16cqw] bg-[var(--ac)]" />
      <span className="absolute left-1/2 top-0 size-[28cqw] -translate-x-1/2 rounded-full" style={{ background: skin }} />
      {hair === "cap" && <span className="absolute left-1/2 top-[-3%] h-[14%] w-[30cqw] -translate-x-1/2 rounded-t-full bg-[var(--fg)]" />}
      {hair === "bun" && (
        <>
          <span className="absolute left-1/2 top-[-12%] size-[12cqw] -translate-x-1/2 rounded-full bg-[var(--fg)]" />
          <span className="absolute left-1/2 top-[-2%] h-[12%] w-[29cqw] -translate-x-1/2 rounded-t-full bg-[var(--fg)]" />
        </>
      )}
      {hair === "curly" &&
        [0, 1, 2, 3, 4].map((i) => <span key={i} className="absolute top-[-6%] size-[10cqw] rounded-full bg-[var(--fg)]" style={{ left: `${14 + i * 15}%` }} />)}
      <span className="absolute left-[38%] top-[20%] h-[4cqw] w-[2.2cqw] rounded-full bg-[var(--fg)]" style={loop("ms-blink", "4s", "ease-in-out")} />
      <span className="absolute right-[38%] top-[20%] h-[4cqw] w-[2.2cqw] rounded-full bg-[var(--fg)]" style={loop("ms-blink", "4s", "ease-in-out")} />
      <span className="absolute left-1/2 top-[31%] h-[2cqw] w-[7cqw] -translate-x-1/2 rounded-b-full bg-[var(--fg)]" />
      {children}
    </>
  );
}

export function Character({ t, v }: P) {
  const kind = pick(v, ["laptop", "skate", "dog", "walk", "robot", "scooter", "flower", "avocado", "book", "torch", "desk", "wave"] as const);
  const bubble = t[0] ? (
    <span className="absolute left-[8%] top-[8%] z-10 rounded-[3cqw] rounded-bl-none bg-[var(--fg)] px-[3.5cqw] py-[2cqw] text-[5cqw] font-bold text-[var(--bg)]" style={a("ms-pop", "5s", 0.6)}>
      {t[0]}
    </span>
  ) : null;
  const ground = <span className="absolute inset-x-0 bottom-0 h-[20%] bg-[color-mix(in_srgb,var(--fg)_10%,transparent)]" />;
  const sun = <span className="absolute -right-[12%] top-[10%] size-[48cqw] rounded-full bg-[var(--ac2)] opacity-60" />;
  const stage = (body: ReactNode, motion = "ms-bob", dur = "1.6s") => (
    <div className="absolute bottom-[18%] left-1/2 h-[56%] w-[44%] -translate-x-1/2" style={loop(motion, dur, "ease-in-out")}>
      {body}
    </div>
  );

  switch (kind) {
    case "dog":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {sun}{ground}{bubble}
          <div className="absolute bottom-[18%] left-1/2 h-[30%] w-[60%] -translate-x-1/2" style={loop("ms-bob", "0.8s", "ease-in-out")}>
            <span className="absolute bottom-[28%] left-[12%] h-[44%] w-[66%] rounded-[8cqw] bg-[var(--ac)]" />
            <span className="absolute right-0 top-0 size-[22cqw] rounded-[45%] bg-[var(--ac)]" />
            <span className="absolute right-[18%] top-[-14%] h-[34%] w-[10%] origin-bottom rotate-[-18deg] rounded-full bg-[var(--fg)]" />
            <span className="absolute right-[8%] top-[22%] size-[2.6cqw] rounded-full bg-[var(--fg)]" style={loop("ms-blink", "3s")} />
            <span className="absolute left-[4%] top-[18%] h-[10%] w-[18%] origin-right rounded-full bg-[var(--ac)]" style={loop("ms-wave", "0.4s", "ease-in-out")} />
            {[16, 30, 54, 68].map((l, i) => <span key={i} className="absolute bottom-0 h-[34%] w-[7%] origin-top rounded-full bg-[var(--fg)]" style={{ left: `${l}%`, ...loop("ms-wave", "0.5s", "ease-in-out"), animationDelay: `${i % 2 ? -0.25 : 0}s` }} />)}
          </div>
        </div>
      );
    case "robot":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {sun}{ground}{bubble}
          {stage(
            <>
              <span className="absolute bottom-0 left-[16%] h-[46%] w-[68%] rounded-[3cqw] bg-[var(--ac)]" />
              <span className="absolute bottom-[14%] left-1/2 size-[8cqw] -translate-x-1/2 rounded-full bg-[var(--ac2)]" style={loop("ms-pulse", "1.4s", "ease-in-out")} />
              <span className="absolute left-[18%] top-[6%] h-[36%] w-[64%] rounded-[4cqw] bg-[var(--fg)]" />
              <span className="absolute left-1/2 top-[-10%] h-[16%] w-[1.4cqw] -translate-x-1/2 bg-[var(--fg)]" />
              <span className="absolute left-1/2 top-[-16%] size-[5cqw] -translate-x-1/2 rounded-full bg-[var(--ac)]" style={loop("ms-pulse", "1s", "ease-in-out")} />
              <span className="absolute left-[32%] top-[18%] size-[5cqw] rounded-full bg-[var(--ac2)]" style={loop("ms-blink", "3s")} />
              <span className="absolute right-[32%] top-[18%] size-[5cqw] rounded-full bg-[var(--ac2)]" style={loop("ms-blink", "3s")} />
              <span className="absolute -right-[18%] bottom-[34%] h-[6%] w-[30%] origin-left rounded-full bg-[var(--ac)]" style={loop("ms-wave", "1s", "ease-in-out")} />
            </>,
          )}
        </div>
      );
    case "flower":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {ground}{bubble}
          {stage(
            <>
              <span className="absolute bottom-0 left-1/2 h-[56%] w-[3cqw] -translate-x-1/2 rounded-full bg-[var(--ac)]" />
              <span className="absolute bottom-[22%] left-[52%] h-[10%] w-[26%] rotate-[-30deg] rounded-[50%] bg-[var(--ac)]" />
              <div className="absolute left-1/2 top-0 size-[40cqw] -translate-x-1/2" style={loop("ms-spin", "12s")}>
                {Array.from({ length: 8 }, (_, i) => <span key={i} className="absolute left-1/2 top-0 h-1/2 w-[12cqw] origin-bottom -translate-x-1/2 rounded-full bg-white" style={{ rotate: `${i * 45}deg` }} />)}
              </div>
              <span className="absolute left-1/2 top-[10%] size-[20cqw] -translate-x-1/2 rounded-full bg-[var(--ac2)]" />
              <span className="absolute left-[42%] top-[19%] size-[2.4cqw] rounded-full bg-[var(--fg)]" style={loop("ms-blink", "3s")} />
              <span className="absolute right-[42%] top-[19%] size-[2.4cqw] rounded-full bg-[var(--fg)]" style={loop("ms-blink", "3s")} />
            </>,
            "ms-sway",
            "3s",
          )}
        </div>
      );
    case "avocado":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {ground}{bubble}
          {stage(
            <>
              <span className="absolute inset-x-[12%] bottom-0 top-[4%] rounded-[50%_50%_46%_46%/60%_60%_40%_40%] bg-[var(--ac)]" />
              <span className="absolute inset-x-[22%] bottom-[6%] top-[22%] rounded-[50%] bg-[var(--ac2)]" />
              <span className="absolute bottom-[14%] left-1/2 size-[14cqw] -translate-x-1/2 rounded-full bg-[color-mix(in_srgb,var(--fg)_60%,#8b5a2b)]" />
              <span className="absolute left-[38%] top-[30%] size-[2.6cqw] rounded-full bg-[var(--fg)]" style={loop("ms-blink", "3s")} />
              <span className="absolute right-[38%] top-[30%] size-[2.6cqw] rounded-full bg-[var(--fg)]" style={loop("ms-blink", "3s")} />
              <div className="absolute -left-[22%] top-[40%] flex w-[144%] items-center justify-between" style={loop("ms-lift", "1.2s", "ease-in-out")}>
                <span className="h-[10cqw] w-[4cqw] rounded-[1cqw] bg-[var(--fg)]" />
                <span className="h-[1.4cqw] flex-1 bg-[var(--fg)]" />
                <span className="h-[10cqw] w-[4cqw] rounded-[1cqw] bg-[var(--fg)]" />
              </div>
            </>,
          )}
        </div>
      );
    case "skate":
    case "scooter":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {sun}{ground}{bubble}
          {Array.from({ length: 4 }, (_, i) => <span key={i} className="absolute h-[0.8cqw] w-[18%] rounded-full bg-[var(--fg)]/40" style={{ left: "6%", top: `${48 + i * 7}%`, ...loop("ms-streak", "0.9s"), animationDelay: `${-i * 0.2}s` }} />)}
          <div className="absolute bottom-[16%] left-[30%] h-[58%] w-[44%]" style={loop("ms-glide", "2.4s", "ease-in-out")}>
            <div className="absolute inset-x-0 bottom-[10%] top-0"><Person hair={kind === "skate" ? "cap" : "curly"} /></div>
            {kind === "skate" ? (
              <>
                <span className="absolute inset-x-[-6%] bottom-[6%] h-[4%] rounded-full bg-[var(--fg)]" />
                <span className="absolute bottom-0 left-[6%] size-[5cqw] rounded-full bg-[var(--ac2)]" />
                <span className="absolute bottom-0 right-[6%] size-[5cqw] rounded-full bg-[var(--ac2)]" />
              </>
            ) : (
              <>
                <span className="absolute bottom-[4%] left-[-14%] h-[5%] w-[120%] rounded-full bg-[var(--fg)]" />
                <span className="absolute bottom-[4%] right-[-8%] h-[44%] w-[2cqw] rotate-[12deg] bg-[var(--fg)]" />
                <span className="absolute bottom-[-4%] left-[-14%] size-[8cqw] rounded-full border-[1.4cqw] border-[var(--fg)] bg-[var(--bg)]" />
                <span className="absolute bottom-[-4%] right-[-10%] size-[8cqw] rounded-full border-[1.4cqw] border-[var(--fg)] bg-[var(--bg)]" />
              </>
            )}
          </div>
        </div>
      );
    case "walk":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {sun}{ground}{bubble}
          {stage(
            <>
              <Person hair="bun" />
              <span className="absolute -right-[16%] bottom-[2%] h-[20%] w-[28%] rounded-[1.5cqw] bg-[var(--fg)]" style={loop("ms-sway", "0.9s", "ease-in-out")} />
            </>,
            "ms-bob",
            "0.9s",
          )}
        </div>
      );
    case "torch":
      return (
        <div className="absolute inset-0 overflow-hidden">
          <span className="absolute right-[-20%] top-[36%] h-[40%] w-[80%] origin-left bg-[var(--ac2)] opacity-50 [clip-path:polygon(0_45%,100%_0,100%_100%,0_55%)]" style={loop("ms-sway", "4s", "ease-in-out")} />
          {ground}{bubble}
          {stage(<Person hair="long"><span className="absolute -right-[10%] top-[50%] h-[8%] w-[24%] rounded-full bg-[var(--fg)]" /></Person>)}
        </div>
      );
    case "laptop":
    case "desk":
    case "book":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {sun}{bubble}
          {stage(<Person hair={kind === "book" ? "bun" : kind === "desk" ? "curly" : "cap"} />, "ms-bob", "2.6s")}
          <span className="absolute inset-x-[10%] bottom-[16%] h-[3%] rounded-full bg-[var(--fg)]" />
          {kind === "book" ? (
            <div className="absolute bottom-[18%] left-1/2 flex h-[14%] w-[44%] -translate-x-1/2 gap-[1%]">
              <span className="flex-1 origin-right skew-y-[8deg] rounded-[1cqw] bg-white" />
              <span className="flex-1 origin-left skew-y-[-8deg] rounded-[1cqw] bg-white" style={loop("ms-page", "2s", "ease-in-out")} />
            </div>
          ) : (
            <div className="absolute bottom-[19%] left-1/2 h-[16%] w-[42%] -translate-x-1/2 rounded-t-[1.5cqw] bg-[var(--fg)] p-[1.5cqw]">
              <span className="block h-full rounded-[0.6cqw] bg-[var(--ac2)]" style={loop("ms-pulse", "2s", "ease-in-out")} />
            </div>
          )}
          {kind === "desk" &&
            [0, 1, 2].map((i) => (
              <span key={i} className="absolute flex items-end gap-[0.6cqw] rounded-[1.5cqw] bg-white p-[1.6cqw] shadow-md" style={{ right: `${6 + i * 4}%`, top: `${14 + i * 16}%`, ...a("ms-pop", "6s", 0.4 + i * 0.4) }}>
                {[3, 6, 4].map((h, j) => <span key={j} className="w-[1.6cqw] bg-[var(--ac)]" style={{ height: `${h}cqw` }} />)}
              </span>
            ))}
        </div>
      );
    default:
      return (
        <div className="absolute inset-0 overflow-hidden">
          {sun}{ground}{bubble}
          {stage(<Person hair="cap"><span className="absolute bottom-[30%] -left-[6%] h-[6%] w-[34%] origin-right rounded-full bg-[var(--ac)]" style={loop("ms-wave", "1.2s", "ease-in-out")} /></Person>)}
        </div>
      );
  }
}

/* ── Products ───────────────────────────────────────────────────────────── */
export function Product({ t, v }: P) {
  const shape = pick(v, ["bottle", "dropper", "can", "perfume", "jar", "tube", "headphones", "lipstick", "pump"] as const);
  const stageKind = pick(v, ["glow", "podium", "rings", "swirl", "glow", "podium", "rings", "swirl", "glow"] as const);
  const body = "linear-gradient(90deg, var(--ac2), var(--ac) 45%, var(--ac2))";
  const name = <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 rotate-[-90deg] text-center font-display text-[5.5cqw] font-extrabold tracking-[0.2em] text-[var(--fg)]">{t[0] ?? "ERA"}</span>;
  const sweep = <span className="absolute inset-y-0 w-[40%] bg-white/45 blur-[1cqw]" style={loop("ms-sweep", "3.6s", "ease-in-out")} />;

  const product: Record<typeof shape, ReactNode> = {
    bottle: (
      <div className="absolute left-1/2 top-[18%] h-[56%] w-[28%] -translate-x-1/2">
        <span className="absolute left-1/2 top-0 h-[12%] w-[46%] -translate-x-1/2 rounded-t-[1.5cqw] bg-[var(--fg)]" />
        <div className="absolute inset-x-0 bottom-0 top-[10%] overflow-hidden rounded-[4cqw]" style={{ background: body }}>{sweep}{name}</div>
      </div>
    ),
    dropper: (
      <div className="absolute left-1/2 top-[14%] h-[60%] w-[24%] -translate-x-1/2">
        <span className="absolute left-1/2 top-0 h-[22%] w-[38%] -translate-x-1/2 rounded-t-full bg-[var(--fg)]" />
        <span className="absolute left-1/2 top-[20%] h-[8%] w-[60%] -translate-x-1/2 rounded-[1cqw] bg-[var(--fg)]" />
        <div className="absolute inset-x-0 bottom-0 top-[27%] overflow-hidden rounded-[3cqw] opacity-95" style={{ background: body }}>{sweep}{name}</div>
        <span className="absolute -bottom-[10%] left-1/2 size-[3cqw] -translate-x-1/2 rounded-full bg-[var(--ac)]" style={loop("ms-drip", "2s", "ease-in")} />
      </div>
    ),
    can: (
      <div className="absolute left-1/2 top-[20%] h-[50%] w-[32%] -translate-x-1/2 overflow-hidden rounded-[3cqw_3cqw_3cqw_3cqw/2cqw_2cqw_2cqw_2cqw]" style={{ background: body }}>
        <span className="absolute inset-x-0 top-0 h-[7%] bg-[var(--fg)]/70" />
        <span className="absolute inset-x-0 bottom-0 h-[5%] bg-[var(--fg)]/70" />
        {sweep}{name}
      </div>
    ),
    perfume: (
      <div className="absolute left-1/2 top-[18%] h-[52%] w-[40%] -translate-x-1/2">
        <span className="absolute left-1/2 top-0 h-[18%] w-[30%] -translate-x-1/2 rounded-[1cqw] bg-[var(--ac)]" />
        <div className="absolute inset-x-0 bottom-0 top-[16%] overflow-hidden rounded-[2cqw] border-[0.8cqw] border-white/40" style={{ background: "linear-gradient(160deg, color-mix(in srgb, var(--ac) 70%, white), var(--ac2))" }}>
          {sweep}
          <span className="absolute inset-0 flex items-center justify-center font-serif text-[14cqw] text-[var(--fg)]">{(t[0] ?? "S").slice(0, 1)}</span>
        </div>
      </div>
    ),
    jar: (
      <div className="absolute left-1/2 top-[28%] h-[40%] w-[46%] -translate-x-1/2">
        <span className="absolute inset-x-[4%] top-0 h-[22%] rounded-[2cqw] bg-[var(--fg)]" />
        <div className="absolute inset-x-0 bottom-0 top-[18%] overflow-hidden rounded-[4cqw]" style={{ background: body }}>
          {sweep}
          <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-display text-[7cqw] font-extrabold text-[var(--fg)]">{t[0] ?? "ERA"}</span>
        </div>
      </div>
    ),
    tube: (
      <div className="absolute left-1/2 top-[12%] h-[64%] w-[22%] -translate-x-1/2 rotate-[14deg]">
        <div className="absolute inset-x-0 top-0 h-[86%] overflow-hidden rounded-t-[1cqw] rounded-b-[6cqw] [clip-path:polygon(0_0,100%_0,100%_100%,0_100%)]" style={{ background: body }}>{sweep}{name}</div>
        <span className="absolute bottom-0 left-1/2 h-[16%] w-[54%] -translate-x-1/2 rounded-b-[1.5cqw] bg-[var(--fg)]" />
      </div>
    ),
    headphones: (
      <div className="absolute left-1/2 top-[20%] h-[50%] w-[64%] -translate-x-1/2">
        <span className="absolute inset-x-[8%] top-0 h-[70%] rounded-t-full border-[3cqw] border-b-0 border-[var(--ac)]" />
        <span className="absolute bottom-0 left-0 h-[46%] w-[30%] rounded-[5cqw] shadow-lg" style={{ background: body }} />
        <span className="absolute bottom-0 right-0 h-[46%] w-[30%] overflow-hidden rounded-[5cqw] shadow-lg" style={{ background: body }}>{sweep}</span>
        <span className="absolute inset-x-0 -bottom-[16%] text-center font-display text-[6cqw] font-extrabold tracking-[0.3em]">{t[0] ?? "AIR"}</span>
      </div>
    ),
    lipstick: (
      <div className="absolute left-1/2 top-[14%] h-[62%] w-[20%] -translate-x-1/2 rotate-[-10deg]">
        <span className="absolute inset-x-[16%] top-0 h-[34%] rounded-t-[70%_90%] rounded-b-[1cqw] bg-[var(--ac)]" style={loop("ms-rise", "3s", "ease-in-out")} />
        <span className="absolute inset-x-[6%] top-[32%] h-[14%] bg-[color-mix(in_srgb,var(--ac2)_40%,#d4af37)]" />
        <div className="absolute inset-x-0 bottom-0 top-[45%] overflow-hidden rounded-b-[1.5cqw] bg-[var(--fg)]">{sweep}</div>
      </div>
    ),
    pump: (
      <div className="absolute left-1/2 top-[14%] h-[60%] w-[30%] -translate-x-1/2">
        <span className="absolute left-[30%] top-0 h-[8%] w-[56%] rounded-[1cqw] bg-[var(--fg)]" />
        <span className="absolute left-1/2 top-[6%] h-[14%] w-[16%] -translate-x-1/2 bg-[var(--fg)]" style={loop("ms-press", "2s", "ease-in-out")} />
        <div className="absolute inset-x-0 bottom-0 top-[18%] overflow-hidden rounded-[3cqw]" style={{ background: body }}>{sweep}{name}</div>
      </div>
    ),
  };

  return (
    <div className="absolute inset-0 overflow-hidden">
      {stageKind === "glow" && <div className="absolute inset-0" style={{ background: "radial-gradient(60% 50% at 50% 40%, color-mix(in srgb, var(--ac) 45%, transparent), transparent 70%)" }} />}
      {stageKind === "podium" && (
        <>
          <span className="absolute inset-x-0 top-0 h-[60%]" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--ac2) 40%, var(--bg)), var(--bg))" }} />
          <span className="absolute bottom-[12%] left-1/2 h-[14%] w-[70%] -translate-x-1/2 rounded-[50%] bg-[color-mix(in_srgb,var(--fg)_14%,var(--bg))]" />
        </>
      )}
      {stageKind === "rings" &&
        [0, 1, 2].map((i) => <span key={i} className="absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2 rounded-full border-[0.6cqw] border-[var(--ac)]" style={{ width: `${50 + i * 22}cqw`, height: `${50 + i * 22}cqw`, opacity: 0.5 - i * 0.12, ...loop("ms-ring", "3s", "ease-out"), animationDelay: `${i * 0.8}s` }} />)}
      {stageKind === "swirl" && <span className="absolute left-1/2 top-[44%] size-[160cqw] -translate-x-1/2 -translate-y-1/2 opacity-60" style={{ background: "repeating-conic-gradient(var(--ac2) 0 10deg, transparent 10deg 20deg)", ...loop("ms-spin", "20s") }} />}
      {Array.from({ length: 7 }, (_, i) => (
        <span key={i} className="absolute rounded-full bg-[var(--ac)]" style={{ width: `${2 + (i % 3)}cqw`, height: `${2 + (i % 3)}cqw`, left: `${10 + i * 13}%`, top: `${16 + ((i * 37) % 52)}%`, opacity: 0.7, ...loop("ms-float", `${4 + i * 0.4}s`, "ease-in-out") }} />
      ))}
      <div className="absolute inset-0" style={loop("ms-sway", "6s", "ease-in-out")}>{product[shape]}</div>
      <span className="absolute bottom-[12%] left-1/2 h-[3%] w-[40%] -translate-x-1/2 rounded-[50%] bg-black/30 blur-[1.5cqw]" />
    </div>
  );
}

/* ── 3D & abstract ──────────────────────────────────────────────────────── */
export function Abstract({ v }: P) {
  const kind = pick(v, ["blob", "rings", "ribbon", "spheres", "beam", "wings", "drop", "hoop", "crystal"] as const);
  const gloss = "radial-gradient(circle at 30% 30%, #fff, var(--ac) 40%, var(--ac2) 80%)";
  switch (kind) {
    case "rings":
      return (
        <div className="absolute inset-0 flex items-center justify-center [perspective:80cqw]">
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className="absolute size-[60cqw] rounded-full border-[2.4cqw]" style={{ borderColor: i % 2 ? "var(--ac)" : "var(--ac2)", transform: `rotateX(70deg) rotateZ(${i * 36}deg)`, ...loop("ms-tilt", `${6 + i}s`, "ease-in-out") }} />
          ))}
          <span className="size-[18cqw] rounded-full" style={{ background: gloss }} />
        </div>
      );
    case "ribbon":
      return (
        <div className="absolute inset-0 overflow-hidden">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="absolute left-[-30%] h-[16%] w-[160%] rounded-full" style={{ top: `${18 + i * 16}%`, background: `linear-gradient(90deg, var(--ac), var(--ac2), var(--ac))`, rotate: `${-18 + i * 6}deg`, opacity: 0.9 - i * 0.12, boxShadow: "inset 0 -2cqw 4cqw rgba(0,0,0,.2)", ...loop("ms-ribbon", `${5 + i}s`, "ease-in-out") }} />
          ))}
        </div>
      );
    case "spheres":
      return (
        <div className="absolute inset-0">
          {[[20, 20, 22], [58, 30, 30], [30, 58, 18], [62, 66, 24], [44, 44, 12]].map(([l, tp, s], i) => (
            <span key={i} className="absolute rounded-full shadow-[0_3cqw_6cqw_rgba(0,0,0,0.3)]" style={{ left: `${l}%`, top: `${tp}%`, width: `${s}cqw`, height: `${s}cqw`, background: i % 2 ? gloss : "radial-gradient(circle at 30% 30%, #fff, var(--ac2) 45%, var(--fg) 90%)", ...loop("ms-float", `${3 + i * 0.6}s`, "ease-in-out") }} />
          ))}
        </div>
      );
    case "beam":
      return (
        <div className="absolute inset-0 overflow-hidden">
          <span className="absolute left-1/2 top-0 h-[70%] w-[22%] -translate-x-1/2 blur-[1cqw]" style={{ background: "linear-gradient(180deg, transparent, var(--ac) 40%, var(--ac2))", ...loop("ms-pulse", "2.4s", "ease-in-out") }} />
          <span className="absolute bottom-[18%] left-1/2 h-[10%] w-[60%] -translate-x-1/2 rounded-[50%] bg-[var(--ac2)] blur-[3cqw]" />
          <span className="absolute bottom-[22%] left-1/2 h-[6%] w-[40%] -translate-x-1/2 skew-x-[-20deg] bg-[var(--fg)]/80" />
        </div>
      );
    case "wings":
      return (
        <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="absolute h-[2.4cqw] w-[44cqw] origin-left rounded-full" style={{ left: "50%", top: `${30 + i * 3.4}%`, background: `linear-gradient(90deg, var(--ac2), var(--ac))`, rotate: `${-30 + i * 5}deg`, ...loop("ms-flap", "3s", "ease-in-out"), animationDelay: `${i * 0.05}s` }} />
          ))}
          {Array.from({ length: 12 }, (_, i) => (
            <span key={`r${i}`} className="absolute h-[2.4cqw] w-[44cqw] origin-left rounded-full" style={{ left: "50%", top: `${30 + i * 3.4}%`, background: `linear-gradient(90deg, var(--ac2), var(--ac))`, rotate: `${210 - i * 5}deg`, ...loop("ms-flap", "3s", "ease-in-out"), animationDelay: `${i * 0.05}s` }} />
          ))}
        </div>
      );
    case "drop":
      return (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="absolute size-[60cqw] rounded-full bg-[var(--ac)] opacity-25 blur-[8cqw]" style={loop("ms-pulse", "3s", "ease-in-out")} />
          <span className="h-[52cqw] w-[38cqw] rounded-[50%_50%_50%_50%/60%_60%_40%_40%]" style={{ background: "radial-gradient(circle at 35% 30%, #fff 0, var(--ac2) 18%, var(--ac) 55%, #000 100%)", boxShadow: "0 0 6cqw var(--ac)", ...loop("ms-sway", "5s", "ease-in-out") }} />
        </div>
      );
    case "hoop":
      return (
        <div className="absolute inset-0 flex items-center justify-center [perspective:80cqw]">
          <div className="relative size-[64cqw] [transform-style:preserve-3d]" style={loop("ms-spin-y", "8s")}>
            {Array.from({ length: 10 }, (_, i) => <span key={i} className="absolute inset-0 rounded-full border-[0.5cqw] border-[var(--ac)]" style={{ transform: `rotateY(${i * 18}deg)`, opacity: 0.6 }} />)}
          </div>
        </div>
      );
    case "crystal":
      return (
        <div className="absolute inset-0 flex items-center justify-center">
          {[0, 1, 2].map((i) => (
            <span key={i} className="absolute size-[40cqw] rotate-45 rounded-[3cqw] border-[0.6cqw] border-white/50" style={{ background: `linear-gradient(135deg, var(--ac), transparent 60%, var(--ac2))`, opacity: 0.7, scale: `${1 - i * 0.22}`, ...loop("ms-spin", `${10 + i * 4}s`) }} />
          ))}
        </div>
      );
    default:
      return (
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute left-1/2 top-1/2 size-[64cqw] -translate-x-1/2 -translate-y-1/2" style={{ ...loop("lk-morph", "9s", "ease-in-out"), borderRadius: "42% 58% 63% 37% / 41% 44% 56% 59%", background: "conic-gradient(from 200deg, var(--ac), var(--ac2), var(--fg), var(--ac), var(--ac2), var(--ac))", boxShadow: "inset -4cqw -4cqw 8cqw rgba(0,0,0,.45), inset 2cqw 2cqw 5cqw rgba(255,255,255,.5)" }} />
          <div className="absolute left-1/2 top-1/2 size-[86cqw] -translate-x-1/2 -translate-y-1/2" style={loop("ms-spin", "14s")}>
            {[0, 1, 2].map((i) => <span key={i} className="absolute size-[11cqw] rounded-full" style={{ left: `${[0, 80, 40][i]}%`, top: `${[40, 30, 88][i]}%`, background: gloss }} />)}
          </div>
        </div>
      );
  }
}

/* ── Maps ───────────────────────────────────────────────────────────────── */
const routes = [
  "M18 44 C36 30 54 86 82 74",
  "M14 90 C30 60 40 40 60 36 S84 20 88 16",
  "M12 30 L34 46 L50 38 L70 62 L86 58",
  "M20 100 C24 70 70 80 74 50 S60 20 82 22",
  "M10 60 C30 58 40 20 60 24 S90 80 90 96",
  "M16 20 C50 10 30 60 54 62 S88 70 84 104",
] as const;
const lands = [
  ["M-5 30 C10 18 26 26 34 20 S56 8 66 18 S88 30 105 22 L105 58 C90 64 80 52 70 60 S48 72 38 64 S16 56 -5 66Z", "M-5 84 C14 76 30 90 46 82 S78 74 105 86 L105 130 L-5 130Z"],
  ["M20 10 C40 0 70 8 80 30 S90 70 70 86 S30 110 20 90 S0 40 20 10Z"],
  ["M-5 -5 L60 -5 C56 20 70 34 60 50 S30 70 20 60 S-5 50 -5 40Z", "M50 70 C70 60 105 66 105 80 L105 130 L40 130 C46 110 30 90 50 70Z"],
] as const;

export function MapRoute({ t, v }: P) {
  const n = Number(v ?? 0) || 0;
  const route = routes[n % routes.length];
  const land = lands[n % lands.length];
  const [x1, y1] = route.match(/M(\d+) (\d+)/)!.slice(1).map(Number);
  const end = route.trim().split(/[\s,LCS]+/).filter(Boolean).slice(-2).map(Number);
  const [x2, y2] = end;
  return (
    <div className="absolute inset-0">
      <svg viewBox="0 0 100 125" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
        {n % 2 === 1 && Array.from({ length: 9 }, (_, i) => <line key={i} x1={i * 12.5} x2={i * 12.5} y1="0" y2="125" stroke="currentColor" strokeOpacity=".08" strokeWidth=".3" />)}
        {land.map((d, i) => <path key={i} d={d} fill="var(--ac2)" />)}
        <path d={route} fill="none" stroke="var(--ac)" strokeWidth="1.4" strokeDasharray="3 2.4" opacity=".5" />
        <path d={route} fill="none" stroke="var(--ac)" strokeWidth="1.8" strokeLinecap="round" pathLength={100} strokeDasharray="100" style={a("ms-draw", "5s")} />
        <g style={{ ...a("ms-pop", "5s", 0.2), transformOrigin: `${x1}px ${y1}px` }}><circle cx={x1} cy={y1} r="2.6" fill="var(--ac)" /><circle cx={x1} cy={y1} r="5" fill="var(--ac)" fillOpacity=".25" /></g>
        <g style={{ ...a("ms-pop", "5s", 1.8), transformOrigin: `${x2}px ${y2}px` }}><circle cx={x2} cy={y2} r="2.6" fill="var(--ac)" /><circle cx={x2} cy={y2} r="5" fill="var(--ac)" fillOpacity=".25" /></g>
      </svg>
      <span className="absolute rounded-[1cqw] bg-[var(--fg)] px-[2cqw] py-[0.8cqw] text-[3.6cqw] font-semibold text-[var(--bg)]" style={{ left: `${Math.min(70, Math.max(4, x1 - 8))}%`, top: `${Math.max(4, (y1 / 125) * 100 - 10)}%`, ...a("ms-in-up", "5s", 0.3) }}>{t[0] ?? "Start"}</span>
      <span className="absolute rounded-[1cqw] bg-[var(--fg)] px-[2cqw] py-[0.8cqw] text-[3.6cqw] font-semibold text-[var(--bg)]" style={{ left: `${Math.min(70, Math.max(4, x2 - 16))}%`, top: `${Math.min(88, (y2 / 125) * 100 + 4)}%`, ...a("ms-in-up", "5s", 1.9) }}>{t[1] ?? "End"}</span>
      <Grain />
    </div>
  );
}

/* ── Title cards ────────────────────────────────────────────────────────── */
export function TitleCard({ t, v }: P) {
  const layout = pick(v, ["center", "lower-left", "slashes", "split", "stacked"] as const);
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0" style={{ background: "linear-gradient(180deg, color-mix(in srgb, var(--ac2) 60%, var(--bg)), var(--bg) 70%)" }} />
      <span className="absolute -right-[20%] -top-[10%] h-[70%] w-[70%] rounded-full bg-[var(--ac)] opacity-35 blur-[8cqw]" style={loop("ms-float", "7s", "ease-in-out")} />
      {layout === "slashes" && [0, 1, 2].map((i) => <span key={i} className="absolute h-[140%] w-[5%] rotate-[24deg] bg-[var(--ac)]" style={{ left: `${30 + i * 14}%`, top: "-20%", ...a("ms-from-left", "6s", i * 0.15, "cubic-bezier(.8,0,.2,1)") }} />)}
      {layout === "split" && <span className="absolute inset-y-0 left-0 w-1/2 bg-[var(--ac)] opacity-80" style={a("ms-from-left", "6s", 0, "cubic-bezier(.8,0,.2,1)")} />}
      {layout !== "split" && (
        <>
          <span className="absolute inset-x-0 top-0 h-[11%] bg-black" />
          <span className="absolute inset-x-0 bottom-0 h-[11%] bg-black" />
        </>
      )}
      {layout === "lower-left" ? (
        <div className="absolute bottom-[16%] left-[7%] right-[7%]">
          <p className="font-display text-[12cqw] font-extrabold uppercase leading-[0.9]" style={a("ms-in-up", "6s")}>{t[0] ?? "Title"}</p>
          <span className="mt-[2cqh] block h-[0.6cqw] w-[40%] origin-left bg-[var(--ac)]" style={a("ms-grow-x", "6s", 0.5)} />
          <p className="mt-[2cqh] font-mono text-[3.2cqw] uppercase tracking-[0.3em] opacity-80">{t[1] ?? ""}</p>
        </div>
      ) : layout === "stacked" ? (
        <div className="absolute inset-x-[7%] top-1/2 -translate-y-1/2">
          {(t[0] ?? "Title").split(" ").map((w, i) => (
            <p key={i} className="font-display text-[15cqw] font-extrabold uppercase leading-[0.86]" style={a("ms-in-left-soft", "6s", i * 0.2)}>{w}</p>
          ))}
          <p className="mt-[2cqh] font-mono text-[3.2cqw] uppercase tracking-[0.3em] opacity-80">{t[1] ?? ""}</p>
        </div>
      ) : (
        <div className="absolute inset-x-[8%] top-1/2 -translate-y-1/2 text-center">
          <p className={cn("font-display font-bold uppercase leading-none tracking-[0.06em]", layout === "slashes" ? "text-[13cqw] italic" : "text-[11cqw]")} style={a("ms-fade-track", "6s")}>{t[0] ?? "Title"}</p>
          <p className="mt-[3cqh] font-mono text-[3.2cqw] uppercase tracking-[0.4em] opacity-80" style={a("ms-in-up", "6s", 0.8)}>{t[1] ?? ""}</p>
        </div>
      )}
      <Grain />
    </div>
  );
}

/* ── Kinetic stack ──────────────────────────────────────────────────────── */
export function KineticStack({ t, v }: P) {
  const layout = pick(v, ["rows", "tilt", "center", "vertical"] as const);
  const word = t[0] ?? "MOTION";
  if (layout === "vertical") {
    return (
      <div className="absolute inset-0 flex justify-center gap-[2cqw] overflow-hidden">
        {[0, 1, 2, 3].map((i) => (
          <p key={i} className={cn(display, "whitespace-nowrap text-[20cqw] uppercase [writing-mode:vertical-rl]")} style={{ color: i === 1 ? "var(--ac)" : "transparent", WebkitTextStroke: i === 1 ? undefined : "0.3cqw var(--fg)", ...loop(i % 2 ? "ms-scroll-up" : "ms-scroll-down", "6s") }}>
            {word} {word}
          </p>
        ))}
      </div>
    );
  }
  return (
    <div className={cn("absolute flex flex-col justify-center overflow-hidden", layout === "tilt" ? "inset-[-20%] rotate-[-12deg]" : "inset-0", layout === "center" ? "items-center" : "")}>
      {Array.from({ length: 6 }, (_, i) => (
        <p
          key={i}
          className={cn(display, "whitespace-nowrap text-[19cqw] uppercase")}
          style={{ ...a(i % 2 ? "ms-slide-l" : "ms-slide-r", "6s", i * 0.08, "cubic-bezier(.7,0,.2,1)"), color: i === 2 ? "var(--ac)" : "transparent", WebkitTextStroke: i === 2 ? "0" : "0.35cqw var(--fg)", paddingLeft: layout === "rows" ? `${(i % 3) * 8}%` : undefined }}
        >
          {word}
        </p>
      ))}
    </div>
  );
}

/* ── Phone UI ───────────────────────────────────────────────────────────── */
export function PhoneUI({ t, v }: P) {
  const content = pick(v, ["cards", "chart", "chat", "grid", "wallet"] as const);
  const tilt = pick(v, ["0deg", "-8deg", "6deg", "0deg", "-4deg"] as const);
  return (
    <div className="absolute inset-0">
      <span className="absolute left-1/2 top-1/2 size-[70cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--ac)] opacity-15 blur-[6cqw]" />
      <div className="absolute left-[25%] top-[10%] h-[86%] w-[50%]" style={{ rotate: tilt }}>
        <div className="size-full rounded-[6cqw] border-[1.4cqw] border-[var(--fg)] bg-[var(--ac2)] p-[3cqw] shadow-[0_4cqw_8cqw_rgba(0,0,0,0.25)]" style={loop("ms-float", "6s", "ease-in-out")}>
          <span className="mx-auto mb-[3cqw] block h-[2cqw] w-[30%] rounded-full bg-[var(--fg)]/80" />
          <p className="text-[4.4cqw] font-semibold" style={{ color: "var(--fg)" }}>{t[0] ?? "Today"}</p>
          {content === "cards" && (
            <div className="mt-[3cqw] grid gap-[2.4cqw]">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-[2cqw] rounded-[2cqw] p-[2cqw]" style={{ background: i === 0 ? "var(--ac)" : "color-mix(in srgb, var(--fg) 8%, transparent)", ...a("ms-in-up", "6s", 0.15 + i * 0.12) }}>
                  <span className="size-[5cqw] shrink-0 rounded-full" style={{ background: i === 0 ? "var(--ac2)" : "var(--ac)" }} />
                  <span className="h-[1.6cqw] flex-1 rounded-full" style={{ background: i === 0 ? "var(--ac2)" : "color-mix(in srgb, var(--fg) 30%, transparent)" }} />
                </div>
              ))}
            </div>
          )}
          {content === "chart" && (
            <div className="mt-[3cqw]">
              <p className="text-[8cqw] font-bold text-[var(--fg)]">+24%</p>
              <div className="mt-[3cqw] flex h-[22cqw] items-end gap-[1.4cqw]">{[30, 50, 40, 70, 60, 90].map((h, i) => <span key={i} className="flex-1 origin-bottom rounded-t-[0.8cqw] bg-[var(--ac)]" style={{ height: `${h}%`, ...a("ms-grow-y", "6s", i * 0.1) }} />)}</div>
            </div>
          )}
          {content === "chat" && (
            <div className="mt-[3cqw] flex flex-col gap-[2cqw] text-[3cqw]">
              {["Can you edit this?", "On it — 10 min", "Perfect 🙌"].map((m, i) => (
                <span key={i} className={cn("max-w-[80%] rounded-[2cqw] px-[2.4cqw] py-[1.6cqw]", i % 2 ? "self-end bg-[var(--ac)] text-[var(--bg)]" : "self-start bg-[color-mix(in_srgb,var(--fg)_12%,transparent)] text-[var(--fg)]")} style={a("ms-pop", "6s", 0.3 + i * 0.6)}>{m}</span>
              ))}
            </div>
          )}
          {content === "grid" && (
            <div className="mt-[3cqw] grid grid-cols-2 gap-[2cqw]">
              {[0, 1, 2, 3].map((i) => <span key={i} className="aspect-square rounded-[2cqw]" style={{ background: i % 3 ? "var(--ac)" : "color-mix(in srgb, var(--fg) 14%, transparent)", ...a("ms-pop", "6s", 0.2 + i * 0.12) }} />)}
            </div>
          )}
          {content === "wallet" && (
            <div className="relative mt-[4cqw] h-[34cqw]">
              {[0, 1, 2].map((i) => <span key={i} className="absolute inset-x-0 h-[18cqw] rounded-[2.4cqw] shadow-md" style={{ top: `${i * 7}cqw`, background: ["var(--ac)", "var(--fg)", "color-mix(in srgb, var(--ac) 50%, var(--ac2))"][i], ...a("ms-in-up", "6s", i * 0.15) }} />)}
            </div>
          )}
        </div>
      </div>
      <div className="absolute right-[6%] top-[20%] rounded-full bg-[var(--fg)] px-[3cqw] py-[1.5cqw] text-[3.2cqw] font-semibold text-[var(--bg)] shadow-lg" style={a("ms-pop", "6s", 1)}>+ 1 new</div>
    </div>
  );
}

/* ── Collage ────────────────────────────────────────────────────────────── */
export function Collage({ t, v }: P) {
  const layout = pick(v, ["photo", "newspaper", "frame", "stamp", "torn"] as const);
  const letters = (t.length ? t.join(" ") : "READ THIS").split("");
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 opacity-25" style={{ backgroundImage: "radial-gradient(var(--fg) 0.35cqw, transparent 0.4cqw)", backgroundSize: "3cqw 3cqw" }} />
      {layout === "newspaper" ? (
        <div className="absolute inset-x-[10%] top-[10%] h-[58%] rotate-[-4deg] bg-white p-[3cqw] text-black shadow-[1cqw_1.4cqw_0_rgba(0,0,0,0.2)]" style={loop("ms-paper-spin", "6s", "var(--ease-out-expo)")}>
          <p className="border-b-[0.5cqw] border-black pb-[1cqw] text-center font-serif text-[8cqw] font-bold leading-none">The Daily</p>
          <div className="mt-[2cqw] grid grid-cols-3 gap-[2cqw]">{Array.from({ length: 9 }, (_, i) => <span key={i} className={cn("rounded-[0.4cqw]", i === 0 ? "col-span-2 row-span-2 h-[18cqw] bg-black/70" : "h-[8cqw] bg-black/15")} />)}</div>
        </div>
      ) : layout === "frame" ? (
        <div className="absolute left-1/2 top-[12%] h-[50%] w-[60%] -translate-x-1/2 rotate-[3deg] border-[2.4cqw] border-[color-mix(in_srgb,var(--ac2)_50%,#d4af37)] bg-[var(--ac2)] shadow-xl" style={a("ms-drop", "6s")}>
          <div className="absolute inset-[10%] rounded-t-full bg-[var(--fg)]/70" />
        </div>
      ) : layout === "stamp" ? (
        <>
          <div className="absolute left-[8%] top-[10%] h-[46%] w-[60%] rotate-[-3deg] bg-[var(--ac2)] shadow-[0.8cqw_1cqw_0_rgba(0,0,0,0.25)]" style={a("ms-drop", "6s")}>
            {[0, 1, 2, 3, 4].map((i) => <span key={i} className="absolute left-[8%] h-[1.4cqw] rounded-full bg-[var(--fg)]/40" style={{ top: `${14 + i * 14}%`, width: `${80 - i * 8}%` }} />)}
          </div>
          <span className="absolute right-[10%] top-[30%] rotate-[-14deg] rounded-[1cqw] border-[1cqw] border-[var(--ac)] px-[3cqw] py-[1cqw] font-display text-[8cqw] font-extrabold uppercase text-[var(--ac)]" style={a("ms-slam", "6s", 1)}>Approved</span>
        </>
      ) : layout === "torn" ? (
        <>
          <div className="absolute inset-x-[-4%] top-[8%] h-[34%] rotate-[-2deg] bg-[var(--ac2)] [clip-path:polygon(0_6%,8%_0,20%_5%,34%_1%,50%_6%,66%_0,80%_4%,94%_0,100%_6%,100%_94%,88%_100%,72%_95%,56%_100%,40%_94%,24%_100%,10%_95%,0_100%)]" style={a("ms-drop", "6s")} />
          <div className="absolute inset-x-[6%] top-[30%] h-[26%] rotate-[3deg] bg-[var(--fg)] [clip-path:polygon(0_10%,12%_0,30%_8%,48%_0,64%_8%,82%_0,100%_8%,100%_92%,84%_100%,66%_92%,48%_100%,30%_92%,12%_100%,0_90%)]" style={a("ms-drop", "6s", 0.3)} />
        </>
      ) : (
        <>
          <div className="absolute left-[10%] top-[12%] h-[42%] w-[56%] rotate-[-5deg] bg-[var(--ac2)] shadow-[0.8cqw_1cqw_0_rgba(0,0,0,0.25)]" style={a("ms-drop", "6s")}>
            <div className="absolute inset-[8%]" style={{ backgroundImage: "radial-gradient(circle, var(--fg) 30%, transparent 32%)", backgroundSize: "2.4cqw 2.4cqw", opacity: 0.5 }} />
          </div>
          <div className="absolute right-[8%] top-[34%] size-[34cqw] rotate-[8deg] rounded-full border-[1.2cqw] border-[var(--ac)]" style={a("ms-drop", "6s", 0.4)} />
          <span className="absolute left-[30%] top-[10%] h-[5%] w-[22%] rotate-[8deg] bg-[var(--fg)]/25" />
        </>
      )}
      <div className="absolute bottom-[10%] left-[8%] right-[8%] flex flex-wrap gap-[1.4cqw]">
        {letters.map((ch, i) =>
          ch === " " ? (
            <span key={i} className="w-[3cqw]" />
          ) : (
            <span key={i} className="px-[1cqw] font-display text-[9cqw] font-extrabold leading-none" style={{ background: i % 3 === 0 ? "var(--ac)" : i % 3 === 1 ? "var(--fg)" : "var(--ac2)", color: i % 3 === 1 ? "var(--bg)" : "var(--fg)", rotate: `${((i * 7) % 11) - 5}deg`, ...a("ms-pop", "6s", 0.8 + i * 0.06) }}>
              {ch}
            </span>
          ),
        )}
      </div>
      <Grain />
    </div>
  );
}

/* ── Ingredient burst ───────────────────────────────────────────────────── */
export function Splash({ t, c, v }: P) {
  const hero = pick(v, ["ball", "can", "plate", "burger", "bowl"] as const);
  const centre: Record<typeof hero, ReactNode> = {
    ball: <span className="absolute left-1/2 top-[45%] size-[36cqw] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_3cqw_6cqw_rgba(0,0,0,0.3)]" style={{ background: `radial-gradient(circle at 35% 30%, ${c[1]}, ${c[3]} 70%)` }} />,
    can: <span className="absolute left-1/2 top-[45%] h-[40%] w-[26%] -translate-x-1/2 -translate-y-1/2 rounded-[2.4cqw] shadow-[0_3cqw_6cqw_rgba(0,0,0,0.3)]" style={{ background: `linear-gradient(90deg, ${c[3]}, ${c[2]} 50%, ${c[3]})` }} />,
    plate: (
      <>
        <span className="absolute left-1/2 top-[45%] size-[50cqw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_3cqw_6cqw_rgba(0,0,0,0.25)]" />
        <span className="absolute left-1/2 top-[45%] size-[30cqw] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: `conic-gradient(${c[2]} 0 30%, ${c[3]} 0 55%, ${c[2]} 0 80%, ${c[3]} 0)` }} />
      </>
    ),
    burger: (
      <div className="absolute left-1/2 top-[45%] flex w-[46%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-[1cqw]">
        {[["h-[10cqw] rounded-t-full", "#E8A33D"], ["h-[2.4cqw] rounded-full", "#4CAF50"], ["h-[4cqw] rounded-[1cqw]", "#B91C1C"], ["h-[6cqw] rounded-[2cqw]", "#5B3A1E"], ["h-[2cqw] rounded-full", "#FACC15"], ["h-[6cqw] rounded-b-[3cqw]", "#E8A33D"]].map(([cls, col], i) => (
          <span key={i} className={cn("w-full", cls)} style={{ background: col, ...a("ms-stack", "5s", i * 0.08) }} />
        ))}
      </div>
    ),
    bowl: (
      <>
        <span className="absolute left-1/2 top-[52%] h-[20%] w-[56%] -translate-x-1/2 rounded-b-full bg-white shadow-[0_3cqw_6cqw_rgba(0,0,0,0.25)]" />
        {[0, 1, 2].map((i) => <span key={i} className="absolute top-[46%] size-[14cqw] rounded-full" style={{ left: `${28 + i * 15}%`, background: i % 2 ? c[2] : c[3] }} />)}
      </>
    ),
  };
  return (
    <div className="absolute inset-0 overflow-hidden">
      <div className="absolute left-1/2 top-[45%] size-0" style={loop("ms-spin", "16s")}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className="absolute rounded-full" style={{ width: `${8 + (i % 3) * 4}cqw`, height: `${8 + (i % 3) * 4}cqw`, background: i % 2 ? c[2] : c[3], border: `0.8cqw solid ${c[1]}`, transform: `rotate(${i * 36}deg) translateX(${32 + (i % 3) * 6}cqw)`, ...a("ms-burst", "5s", (i % 5) * 0.05) }} />
        ))}
      </div>
      {centre[hero]}
      <span className={cn(display, "absolute inset-x-0 bottom-[8%] text-center text-[13cqw] uppercase")} style={a("ms-slam", "5s", 0.6)}>{t[0] ?? "Fresh"}</span>
    </div>
  );
}

/* ── Geometric grid ─────────────────────────────────────────────────────── */
export function GeoGrid({ t, v }: P) {
  const g = pick(v, ["3x4", "4x5", "2x3", "3x3"] as const);
  const [cols, rows] = g.split("x").map(Number);
  const shapes = ["rounded-full", "rounded-tl-full", "", "rounded-br-full", "rounded-full scale-50", "rounded-tr-full", "rotate-45 scale-75"];
  return (
    <div className="absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>
      {Array.from({ length: cols * rows }, (_, i) => {
        const fill = ["var(--ac)", "var(--ac2)", "var(--fg)"][(i + Number(cols)) % 3];
        return (
          <div key={i} className="relative overflow-hidden" style={{ background: i % 2 ? "color-mix(in srgb, var(--fg) 6%, transparent)" : "transparent" }}>
            <span className={cn("absolute inset-[10%]", shapes[(i * 5 + cols) % shapes.length])} style={{ background: fill, ...a("ms-turn", "6s", (i % 4) * 0.15, "cubic-bezier(.7,0,.3,1)") }} />
          </div>
        );
      })}
      {t[0] ? <span className={cn(display, "absolute bottom-[6%] left-[6%] rounded-[1cqw] bg-[var(--bg)] px-[2.5cqw] py-[1cqw] text-[10cqw]")}>{t[0]}</span> : null}
    </div>
  );
}


