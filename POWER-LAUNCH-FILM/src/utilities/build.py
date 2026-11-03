#!/usr/bin/env python3
"""Build the HyperFrames project from src/: inlines the shared design system (src/typography/ds.css) and helpers
(src/animations/helpers.js) into every scene, writes compositions/*.html, and writes index.html for one deliverable.

  python3 src/utilities/build.py hero        1920x1080  165 s  (preview)
  python3 src/utilities/build.py hero4k      3840x2160  165 s  (4K master)
  python3 src/utilities/build.py vertical    1080x1920  165 s  (dedicated 9:16 composition + lower VO captions)
  python3 src/utilities/build.py logo6       1920x1080    6 s  (logo reveal)      | logo6v    1080x1920
  python3 src/utilities/build.py day7        1920x1080    6 s  (Day -7 teaser)    | day7v     1080x1920
A copy of each index is kept in formats/<name>.html. HyperFrames renders index.html."""
import os, sys, json, re, html
NAME = sys.argv[1] if len(sys.argv) > 1 else "hero"
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
S = lambda *p: os.path.join(ROOT, *p)
DS = open(S("src/typography/ds.css")).read(); HELP = open(S("src/animations/helpers.js")).read()
os.makedirs(S("compositions"), exist_ok=True); os.makedirs(S("formats"), exist_ok=True)

DIMS = {"hero6": (1920, 1080), "hero52": (1920, 1080), "hero51": (1920, 1080), "hero5": (1920, 1080), "hero5_4k": (3840, 2160), "vertical5": (1080, 1920), "logo6v5": (1920, 1080), "logo6v5v": (1080, 1920), "hero41": (1920, 1080), "hero41_4k": (3840, 2160), "vertical41": (1080, 1920), "logo6v41": (1920, 1080), "logo6v41v": (1080, 1920), "hero4": (1920, 1080), "hero4_4k": (3840, 2160), "vertical4": (1080, 1920), "logo6v4": (1920, 1080), "logo6v4v": (1080, 1920), "hero31": (1920, 1080), "hero31_4k": (3840, 2160), "vertical31": (1080, 1920), "hero3": (1920, 1080), "hero3_4k": (3840, 2160), "vertical3": (1080, 1920), "logo6v3": (1920, 1080), "logo6v3v": (1080, 1920), "hero2": (1920, 1080), "hero2_4k": (3840, 2160), "vertical2": (1080, 1920), "logo6v2": (1920, 1080), "logo6v2v": (1080, 1920), "day7v2": (1920, 1080), "day7v2v": (1080, 1920), "hero": (1920, 1080), "hero4k": (3840, 2160), "vertical": (1080, 1920), "logo6": (1920, 1080), "logo6v": (1080, 1920), "day7": (1920, 1080), "day7v": (1080, 1920)}
W, H = DIMS[NAME]
V31 = NAME in ("hero31", "hero31_4k", "vertical31")
V6 = NAME in ("hero6",)
V52 = NAME in ("hero52",) or V6
V51 = NAME in ("hero51",) or V52
V5 = NAME in ("hero5", "hero5_4k", "vertical5", "logo6v5", "logo6v5v") or V51
V41 = NAME in ("hero41", "hero41_4k", "vertical41", "logo6v41", "logo6v41v") or V5
V4 = NAME in ("hero4", "hero4_4k", "vertical4", "logo6v4", "logo6v4v") or V41
V3 = NAME.endswith("3") or "v3" in NAME or NAME == "hero3_4k" or V31 or V4
V2 = (NAME.endswith("2") or "v2" in NAME or NAME == "hero2_4k") and not V3
PLAN3 = json.load(open(S("src/v3/plan.json"))) if os.path.exists(S("src/v3/plan.json")) else None
_P4 = S("src/v6/plan.json") if V6 else S("src/v52/plan.json") if V52 else S("src/v51/plan.json") if V51 else S("src/v5/plan.json") if V5 else (S("src/v41/plan.json") if V41 else S("src/v4/plan.json"))
PLAN4 = json.load(open(_P4)) if os.path.exists(_P4) else None
if V4 and PLAN3 and PLAN4:   # v4 reuses the v3/v3.1 scenes: captions read v3 ids in v3 time (remapped), no spark (no personal photos), v4 meter
    PLAN3 = dict(PLAN3); PLAN3["vo"] = PLAN4["vo_v3time"]; PLAN3["spark"] = []; PLAN3["meter"] = PLAN4["meter"]
CLIPS3 = [("mk-44048-podcast-talk", 0.5), ("mk-34469-street-vlog", 0.8), ("mk-44028-podcast-2", 2.0), ("mk-34477-studio-setup", 0.6), ("mk-46352-outdoor-vlog", 1.0),
          ("mk-41290-vlogger-vertical", 1.0), ("mk-44049-broll-mic", 0.5), ("mk-42323-influencer-vertical", 2.0), ("mk-44047-broll-console", 0.4), ("mk-1781-typing-laptop", 1.0),
          ("mk-44048-podcast-talk", 6.0), ("mk-34469-street-vlog", 4.0)]
# v3.1: POWER's own portfolio media (assets/portfolio -> assets/footage/v31, 24 fps). Act 1 = raw sides + the Light level (grey);
# Act 8 = the finished counterpart of each tile (colour). (source, media_start, object-position)
WALL1_31 = [("robert-raw-loop", 0.5, "50% 40%"), ("luke-raw-loop", 1.0, "50% 30%"), ("iman-raw-loop", 0.8, "50% 35%"), ("iman-edit-loop", 3.0, "50% 35%"),
            ("robert-raw-loop", 6.0, "50% 40%"), ("luke-raw-loop", 6.5, "50% 30%"), ("iman-raw-loop", 6.0, "50% 35%"), ("iman-edit-loop", 8.5, "50% 35%"),
            ("robert-raw-loop", 9.5, "50% 40%"), ("luke-raw-loop", 3.5, "50% 30%"), ("iman-raw-loop", 3.4, "50% 35%"), ("iman-edit-loop", 0.6, "50% 35%")]
WALL8_31 = [("robert-edit", 7.6, "50% 40%"), ("luke-edit", 1.0, "50% 30%"), ("iman-luxury", 2.0, "50% 35%"), ("level-complex", 8.0, "50% 35%"),
            ("robert-doc", 4.0, "50% 40%"), ("podcast-neon", 4.0, "50% 35%"), ("level-medium", 6.0, "50% 35%"), ("eric-edmonds", 2.0, "50% 30%"),
            ("mrbeast-retention", 3.0, "50% 35%"), ("luke-podcast", 3.0, "50% 30%"), ("mg-click-story", 1.0, "50% 40%"), ("mg-youtube-3d", 2.0, "50% 50%")]
def v3fill(cid, out):
    if not PLAN3: return out
    def tiles(prefix, start, durn, colour, lst=None):
        h = []
        for i, item in enumerate(lst or CLIPS3):
            if lst:
                c, ms, pos = item; src = f"assets/footage/v31/{c}.mp4"; msx = ms; sty = f' style="object-position:{pos}"'
            else:
                c, ms = item; pos = None; sty = ""
                src = f"assets/footage/v3/{c}.mp4" if not c.startswith("mk-1781") else "assets/footage/mixkit/mixkit-1781-typing-laptop.mp4"
                msx = ms + (1.2 if colour else 0)
            num = 400 + i * 37
            lab = f"RAW_FOOTAGE_0{num}.MP4 · UNEDITED" if not colour else f"POWER_EDIT_0{num}.MP4 · FINAL"
            lp = '' if colour else '<span class="lp"><i></i>LOW POWER</span>'
            h.append(f'      <div class="tile" id="{prefix}{i}"><video class="clip" src="{src}"{sty} muted playsinline data-start="{start}" data-duration="{durn}" data-media-start="{msx}" data-track-index="{10 + i}"></video><span class="lb">{lab}</span>{lp}<div class="sh"></div></div>')
        return "\n".join(h)
    if cid == "v31-a12": out = out.replace("{{WALL_TILES}}", tiles("t", 1.9, 18.1, False, WALL1_31))
    if cid == "v31-a78": out = out.replace("{{WALL_TILES}}", tiles("u", round(PLAN3["T8"]["reignite"] - 70, 3), 3.2, True, WALL8_31))
    out = out.replace("{{N_TILES}}", str(len(CLIPS3)))
    if cid == "v3-a12": out = out.replace("{{WALL_TILES}}", tiles("t", 1.9, 18.1, False))
    if cid == "v3-a78": out = out.replace("{{WALL_TILES}}", tiles("u", round(PLAN3["T8"]["reignite"] - 70, 3), 3.2, True))
    segs = [(2, 14, "keep"), (16, 7, "dead"), (23, 12, "keep"), (35, 6, "dead"), (41, 10, "keep"), (51, 8, "dead"), (59, 14, "keep"), (73, 6, "dead"), (79, 18, "keep")]
    out = out.replace("{{EDIT_SEGS}}", "".join(f'<div class="seg {k}" style="left:{a}%;width:{w}%"></div>' for a, w, k in segs))
    out = out.replace("{{VO_JSON}}", json.dumps(PLAN3["vo"]))
    glyphs = ['<path d="M35 25 L75 50 L35 75 Z" fill="#F7F7F7"/>', '<rect x="27" y="27" width="46" height="46" rx="10" fill="none" stroke="#F7F7F7" stroke-width="7"/>',
              '<circle cx="50" cy="50" r="24" fill="none" stroke="#F7F7F7" stroke-width="7"/>', '<path d="M20 70 L45 45 L58 58 L80 30" fill="none" stroke="#F7F7F7" stroke-width="7"/>',
              '<path d="M28 30 H72 M28 50 H72 M28 70 H56" stroke="#F7F7F7" stroke-width="7"/>', '<path d="M50 22 L58 42 L80 44 L63 58 L68 80 L50 68 L32 80 L37 58 L20 44 L42 42 Z" fill="#F7F7F7"/>']
    out = out.replace("{{PLATFORMS}}", "".join(f'<div class="pf"><svg viewBox="0 0 100 100">{g}</svg></div>' for g in glyphs))
    out = out.replace("{{SPARK_IMGS}}", "\n".join(f'    <div class="ph" id="sp{i}"><img src="assets/img/flash/{x["img"]}.jpg" alt="" /></div>' for i, x in enumerate(PLAN3["spark"])))
    out = out.replace("{{SPARK_JSON}}", json.dumps(PLAN3["spark"])).replace("{{T8_JSON}}", json.dumps(PLAN3["T8"])).replace("{{METER_JSON}}", json.dumps(PLAN3["meter"]))
    return out
PLAN = json.load(open(S("src/v2/plan.json"))) if os.path.exists(S("src/v2/plan.json")) else None
def v2fill(cid, out):
    if not PLAN: return out
    if "{{FLASHES_HTML}}" in out:
        fl = "\n".join(f'    <div class="fl" id="f{i}"><img class="a" src="assets/img/flash/{f["img"]}.jpg" alt="" /><img class="b" src="assets/img/flash/{f["img"]}-rgb.jpg" alt="" /></div>' for i, f in enumerate(PLAN["flashes"]))
        out = out.replace("{{FLASHES_HTML}}", fl)
    out = out.replace("{{PLAN_JSON}}", json.dumps({k: PLAN[k] for k in ("flashes", "award", "unfinished")}))
    pw = dict(PLAN["power"])
    if NAME.startswith("logo6"): pw = dict(logo=0.5, words=[1.6, 2.0, 2.4], endcard=3.0, sonic=4.3, fade=5.4, end=6.0)
    out = out.replace("{{POWER_JSON}}", json.dumps(pw))
    return out
# ---- 1. scenes -> compositions (the scene root is stamped with this deliverable's canvas size)
for f in sorted(os.listdir(S("src/scenes"))):
    if not f.endswith(".html"): continue
    cid = f[:-5]; src = open(S("src/scenes", f)).read()
    out = src.replace("{{DS}}", DS).replace("{{HELPERS}}", HELP).replace('"__ID"', f'"{cid}"').replace("#__ID", "#" + cid).replace('data-width="1920" data-height="1080"', f'data-width="{W}" data-height="{H}"')
    if V3 and (cid.startswith("v2-") or "v2" in cid):
        if os.path.exists(S("compositions", f)): os.remove(S("compositions", f))
        continue
    out = v2fill(cid, out) if not V3 else v3fill(cid, out)
    if cid.startswith("v3-") or cid.startswith("v31-"):   # every timed <video> needs an id for the renderer
        k = [0]
        def addid(m):
            k[0] += 1; return f'<video id="{cid}-v{k[0]}" ' if 'id="' not in m.group(0) else m.group(0)
        out = re.sub(r'<video (?![^>]*\bid=)', lambda m: (k.__setitem__(0, k[0] + 1) or f'<video id="{cid}-v{k[0]}" '), out)
    open(S("compositions", f), "w").write(out)

# ---- 1b. v4: generate v4-* scenes from v3/v3.1 sources with a time-remap proxy (every position mapped onto the 75 BPM grid)
REMAP_JS = """
      function __remapTL(T, A) {
        const seg = (x) => { for (let i = 1; i < A.length; i++) if (x <= A[i][0] || i === A.length - 1) return i; return A.length - 1; };
        const f = (x) => { if (typeof x !== "number") return x; const i = seg(x), a0 = A[i - 1][0], b0 = A[i - 1][1], a1 = A[i][0], b1 = A[i][1]; return b0 + (b1 - b0) * (x - a0) / (a1 - a0); };
        const sl = (x) => { const i = seg(x); return (A[i][1] - A[i - 1][1]) / (A[i][0] - A[i - 1][0]); };
        const dv = (v, p) => (v && typeof v === "object" && typeof v.duration === "number" && typeof p === "number") ? Object.assign({}, v, { duration: v.duration * Math.min(1, sl(p)) }) : v;
        const P = { __raw: T, to: (a, v, p) => { T.to(a, dv(v, p), f(p)); return P; }, from: (a, v, p) => { T.from(a, dv(v, p), f(p)); return P; },
          fromTo: (a, v0, v1, p) => { T.fromTo(a, v0, dv(v1, p), f(p)); return P; }, set: (a, v, p) => { T.set(a, v, f(p)); return P; },
          call: (fn, args, p) => { T.call(fn, args, f(p)); return P; }, add: (x, p) => { T.add(x, f(p)); return P; } };
        return P;
      }"""
def pl(A, x):
    for i in range(1, len(A)):
        if x <= A[i][0] or i == len(A) - 1: a0, b0 = A[i - 1]; a1, b1 = A[i]; return b0 + (b1 - b0) * (x - a0) / (a1 - a0)
V5CSS = {  # v5: the WebGL camera layer (src/effects/fx5.js) takes over these DOM elements
    "v4-a3": "    #v4-a3 #word, #v4-a3 #ag, #v4-a3 #dot { display: none !important; }\n    #v4-a3 { background: transparent !important; }",
    "v4-a78": "    #v4-a78 #mark { display: none !important; }\n    #v4-a78 .lsweep { position: absolute; top: 0; bottom: 0; width: 34%; left: -45%; z-index: 4; pointer-events: none; mix-blend-mode: screen; background: linear-gradient(90deg, rgba(255,60,90,0), rgba(255,230,235,0.75) 50%, rgba(255,60,90,0)); }",
    "v4-a4": "    #v4-a4 { perspective: 1400px; }",
    "v4-a6": "    #v4-a6 #sub { display: none !important; }   /* v5.1: replaced by the creator lines overlay */",
}
V5JS = {  # v5: extra camera-style 3D moves on the DOM layers (positions in v3-local time; remapped by the proxy like everything else)
    "v4-a4": """gsap.set("#tlbar", { rotationX: 32, transformPerspective: 900, transformOrigin: "50% 100%" });
        tl.fromTo("#long", { rotationY: -38, z: -260 }, { rotationY: 10, z: 0, duration: 0.9, ease: "expo.out", immediateRender: false }, 11.0);
        tl.fromTo("#short", { rotationY: 40, z: -260 }, { rotationY: -10, z: 0, duration: 0.9, ease: "expo.out", immediateRender: false }, 11.25);
        tl.fromTo("#short2", { rotationY: 46, z: -300 }, { rotationY: -14, z: 0, duration: 0.9, ease: "expo.out", immediateRender: false }, 11.45);
""",
    "v4-a5": """["#m1", "#m2", "#m3", "#m4", "#m5"].forEach((id, k) => tl.fromTo(id, { rotationY: k % 2 ? 48 : -48, z: -420, transformPerspective: 1100 }, { rotationY: k % 2 ? -6 : 6, z: 0, duration: 0.5, ease: "expo.out", immediateRender: false }, [2.6, 3.21, 3.82, 4.43, 5.04][k]));
        tl.fromTo("#chess", { scale: 0.46, rotationY: -24, rotationX: 7, transformPerspective: 1400 }, { scale: 1.06, rotationY: 0, rotationX: 0, duration: 7.4, ease: "power2.inOut", immediateRender: false }, 5.81);
        tl.fromTo(["#k1", "#k2", "#k3"], { rotationX: 70, transformPerspective: 800 }, { rotationX: 0, duration: 0.3, ease: "expo.out", stagger: 0.36, immediateRender: false }, 0.25);""",
    "v4-a6": """gsap.set("#v4-a6", { transformPerspective: 1700 });
        tl.fromTo("#v4-a6", { rotationY: -14, rotationX: 6, scale: 1.1 }, { rotationY: 12, rotationX: -3, scale: 1.1, duration: 12.0, ease: "sine.inOut", immediateRender: false }, 0);""",
    "v4-a12": """tl.to("#wall", { rotationY: VERT ? -2 : -6, rotationX: 7, duration: 14.0, ease: "none" }, 1.9);""",
    "v4-a78": """{ const sw = document.createElement("div"); sw.className = "lsweep"; document.querySelector("#v4-a78").appendChild(sw);
          tl.fromTo(sw, { x: 0, opacity: 1 }, { x: 1.6 * W, duration: 0.8, ease: "power2.inOut", immediateRender: false }, T8.reignite - 70 - 0.05); tl.set(sw, { opacity: 0 }, T8.reignite - 70 + 0.8); }""",
}
V4SRC = {"v4-a12": "v31-a12", "v4-a3": "v3-a3", "v4-a4": "v31-a4", "v4-a5": "v31-a5", "v4-a6": "v31-a6", "v4-a78": "v31-a78"}
if V4 and PLAN4:
    SCN4 = {x["id"]: x for x in PLAN4["scenes"]}
    for nid, sid in V4SRC.items():
        A = SCN4[nid]["remap"]
        src = open(S("src/scenes", sid + ".html")).read()
        out = src.replace("{{DS}}", DS).replace("{{HELPERS}}", HELP + REMAP_JS).replace('"__ID"', f'"{nid}"').replace("#__ID", "#" + nid).replace('data-width="1920" data-height="1080"', f'data-width="{W}" data-height="{H}"')
        out = v3fill(sid, out)
        if V5 and nid in V5CSS and (nid != "v4-a6" or V51): out = out.replace("</style>", V5CSS[nid] + "\n  </style>", 1)
        out = out.replace("gsap.timeline({ paused: true })", f"__remapTL(gsap.timeline({{ paused: true }}), {json.dumps(A)})", 1)
        if V5 and nid in V5JS: out = re.sub(r'(\n\s*)window\.__timelines\["([^"]+)"\] = tl;', lambda m: m.group(1) + V5JS[nid] + m.group(1) + 'window.__timelines["' + m.group(2) + '"] = tl;', out, count=1)
        out = re.sub(r'window\.__timelines\["([^"]+)"\] = tl;', r'window.__timelines["\1"] = tl.__raw;', out)
        def vre(m):
            st, du = float(m.group(1)), float(m.group(2)); a = pl(A, st); b = pl(A, st + du)
            return f'data-start="{a:.4f}" data-duration="{max(0.05, b - a):.4f}"'
        out = re.sub(r'data-start="([0-9.]+)" data-duration="([0-9.]+)"', vre, out)
        k = [0]; out = re.sub(r'<video (?![^>]*\bid=)', lambda m: (k.__setitem__(0, k[0] + 1) or f'<video id="{nid}-v{k[0]}" '), out)
        open(S("compositions", nid + ".html"), "w").write(out)
    # the native v4 cold open
    OC = PLAN4["open"]; shots = []; stamps = []
    for i, sh in enumerate(OC["shots"]):
        cls = "sh" + (" img" if sh["kind"] == "img" else "") + (" bgv" if sh["kind"] == "bgvid" else "") + (" fast" if sh["t1"] - sh["t0"] <= 1.0 else "") + (" fire" if any(k in sh["src"] for k in ("nasa", "landing", "mk-48288", "mk-48305", "mk-38818")) else "")
        op = sh.get("vpos", sh["pos"]) if H > W else sh["pos"]
        if sh["kind"] == "img": m = f'<img class="m" src="{sh["src"]}" style="object-position:{op}" alt="" />'
        else: m = f'<video id="v4o-v{i}" class="m clip" src="{sh["src"]}" style="object-position:{op}" muted playsinline data-start="{sh["t0"]}" data-duration="{round(sh["t1"] - sh["t0"], 4)}" data-media-start="{sh["ms"]}" data-track-index="{i}"></video>'
        shots.append(f'      <div class="{cls}" id="s{i}">{m}</div>')
        if sh["stamp"]: stamps.append(f'    <div class="stamp" id="st{i}"><i></i>{html.escape(sh["stamp"])}</div>')
    words = "".join(f'<span id="qw{i}"{" class=\"r\"" if w.endswith("?") else ""}>{html.escape(w)}</span>' for i, (w, t) in enumerate(OC["q"]))
    src = open(S("src/scenes/v4-open.html")).read()
    out = src.replace("{{DS}}", DS).replace("{{HELPERS}}", HELP).replace('"__ID"', '"v4-open"').replace("#__ID", "#v4-open").replace('data-width="1920" data-height="1080"', f'data-width="{W}" data-height="{H}"')
    out = (out.replace("{{OPEN_SHOTS}}", "\n".join(shots)).replace("{{OPEN_STAMPS}}", "\n".join(stamps)).replace("{{OPEN_WORDS}}", words)
              .replace("{{OPEN_JSON}}", json.dumps(OC)).replace("{{BEAT}}", str(PLAN4["beat"])).replace("{{OPEN_DUR}}", str(SCN4["v4-open"]["dur"])))
    if V5: out = out.replace("</style>", "    #v4-open { background: transparent !important; } #v4-open .sh.img, #v4-open #q, #v4-open #qbg, #v4-open #title { display: none !important; } #v4-open .sh.bgv { background: transparent !important; } #v4-open .stamp { bottom: 16cqh !important; font-size: calc(26 * var(--p)) !important; } #v4-open .sh.bgv video { filter: saturate(0.9) brightness(0.55) contrast(1.1) !important; }\n  </style>", 1)
    open(S("compositions/v4-open.html"), "w").write(out)
    if V5:   # letterbox 2.39:1 for the cold open + low power, opening to the full frame on the POWER ON drop
        LB = PLAN4["letterbox"]; bar = 0 if H > W else round((H - W / 2.39) / 2)
        lbc = f"""<!doctype html>
<html><head><meta charset="UTF-8" /></head><body><template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style> #v5-frame {{ position: absolute; inset: 0; pointer-events: none; }} #v5-frame .bar {{ position: absolute; left: 0; right: 0; height: {bar}px; background: #000; }}
    #v5-frame .t {{ top: 0; }} #v5-frame .b {{ bottom: 0; }} </style>
  <div id="v5-frame" data-composition-id="v5-frame" data-width="{W}" data-height="{H}"><div class="bar t" id="lbt"></div><div class="bar b" id="lbb"></div></div>
  <script> (function () {{ const tl = gsap.timeline({{ paused: true }});
    tl.fromTo(["#lbt", "#lbb"], {{ height: {bar} }}, {{ height: 0, duration: {LB['dur']}, ease: "expo.inOut", immediateRender: false }}, {LB['open']});
    tl.set({{}}, {{}}, {PLAN4['dur']}); window.__timelines["v5-frame"] = tl; }})(); </script>
</template></body></html>
"""
        open(S("compositions/v5-frame.html"), "w").write(lbc)

if V51 and PLAN4:   # v5.1 overlay scenes
    def fill(name, rep):
        src = open(S("src/scenes", name + ".html")).read()
        out = src.replace("{{DS}}", DS).replace("{{HELPERS}}", HELP).replace('"__ID"', f'"{name}"').replace("#__ID", "#" + name).replace('data-width="1920" data-height="1080"', f'data-width="{W}" data-height="{H}"')
        for k, v in rep.items(): out = out.replace(k, v)
        k = [0]; out = re.sub(r'<video (?![^>]*\bid=)', lambda m: (k.__setitem__(0, k[0] + 1) or f'<video id="{name}-v{k[0]}" '), out)
        open(S("compositions", name + ".html"), "w").write(out)
    CR = dict(PLAN4["creator"]); cbg = ""
    if V52:
        CR["bg"] = PLAN4["creatorBg"]; vs = []
        for k, bgx in enumerate(PLAN4["creatorBg"]):
            t0 = CR["t"][bgx["i0"]] - (0.2 if k == 0 else 0); t1 = CR["t"][bgx["i1"]] if bgx["i1"] < len(CR["t"]) else CR["end"]
            vs.append(f'    <div class="cbg" id="cb{k}"><video class="clip" src="{bgx["src"]}" muted playsinline data-start="{round(max(0, t0), 4)}" data-duration="{round(t1 - max(0, t0), 4)}" data-media-start="{bgx["ms"]}" data-track-index="{20 + k}"></video></div>')
        cbg = "\n".join(vs)
    fill("v51-creator", {"{{CREATOR_JSON}}": json.dumps(CR), "{{CREATOR_BG}}": cbg})
    J = PLAN4["juice"]; fr_ = []
    for x in J["frames"]:
        v = f'<video class="clip {x["cls"]}" src="{x["src"]}" muted playsinline data-start="{x["t0"]}" data-duration="{round(x["t1"] - x["t0"], 4)}" data-media-start="{x["ms"]}" data-track-index="{len(fr_)}"></video>'
        fr_.append(f'    <div class="f" id="{x["id"]}">' + (f'<div class="crop">{v}</div>' if x["crop"] else v) + '</div>')
    fill("v51-juice", {"{{JUICE_JSON}}": json.dumps(J), "{{JUICE_FRAMES}}": "\n".join(fr_)})
    O = PLAN4["overlay"]
    O = dict(O); aud = ""
    if V52:
        O["aud"] = [dict(t0=round(a["t0"] - O["start"], 4), t1=round(a["t1"] - O["start"], 4)) for a in PLAN4["audience"]]
        aud = "\n".join(f'    <div class="aud" id="au{k}"><span>THE AUDIENCE</span><video class="clip" src="{a["src"]}" muted playsinline data-start="{round(a["t0"] - O["start"], 4)}" data-duration="{round(a["t1"] - a["t0"], 4)}" data-media-start="{a["ms"]}" data-track-index="{30 + k}"></video></div>' for k, a in enumerate(PLAN4["audience"]))
    fill("v51-overlay", {"{{OVERLAY_JSON}}": json.dumps(O), "{{AUDIENCE}}": aud, "{{PAYOFF_LINES}}": "\n".join(f'    <div class="ln" id="p{i}">{h}</div>' for i, h in enumerate(O["html"]))})
    if V52:
        HK = PLAN4["hook"]; strobe = "\n".join(f'    <div class="st" id="s{i}"><img src="{src}" alt="" /></div>' for i, (t, src) in enumerate(HK["strobe"]))
        fill("v52-hook", {"{{HOOK_JSON}}": json.dumps(HK), "{{HOOK_STROBE}}": strobe, "{{EYE_SRC}}": HK["eyeSrc"], "{{EYE_T}}": str(HK["eye"]), "{{EYE_D}}": str(round(HK["dur"] - HK["eye"], 4)), "{{EYE_MS}}": str(HK["eyeMs"])})
        CT = PLAN4["counter"]; cd_ = round(CT["t1"] - CT["t0"], 4)
        cc = f"""<!doctype html>
<html><head><meta charset="UTF-8" /></head><body><template>
  <script src="assets/vendor/gsap.min.js"></script>
  <style> {DS.replace("__ID", "v52-counter")}
    #v52-counter {{ background: transparent; pointer-events: none; }}
    #v52-counter .vc {{ position: absolute; right: 5cqw; bottom: 16cqh; text-align: right; font-family: "Geist", sans-serif; font-weight: 800; font-size: calc(70 * var(--p)); color: #fff; letter-spacing: -0.03em; text-shadow: 0 0 calc(24 * var(--p)) rgba(0,0,0,0.9); }}
    #v52-counter .vc small {{ display: block; font-family: "Geist Mono", monospace; font-weight: 400; font-size: calc(16 * var(--p)); letter-spacing: 0.24em; color: #FF2A47; }} </style>
  <div id="v52-counter" data-composition-id="v52-counter" data-width="{W}" data-height="{H}"><div class="vc" id="vc"><small>● LIVE · VIEWS</small><span id="vn">0</span></div></div>
  <script> (function () {{ const tl = gsap.timeline({{ paused: true }}); const o = {{ v: 0 }}; const el = document.querySelector("#vn");
    tl.fromTo(o, {{ v: 0 }}, {{ v: 9999999, duration: {cd_}, ease: "expo.in", immediateRender: false, onUpdate: () => {{ el.textContent = Math.round(o.v).toLocaleString("en-US"); }} }}, 0);
    tl.fromTo("#vc", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.2, immediateRender: false }}, 0); tl.set("#vc", {{ opacity: 0 }}, {cd_} - 0.04);
    tl.set({{}}, {{}}, {cd_}); window.__timelines["v52-counter"] = tl; }})(); </script>
</template></body></html>
"""
        open(S("compositions/v52-counter.html"), "w").write(cc)
    if V6:
        FJ = dict(flares=PLAN4["flares"], leaks=PLAN4["leaks"], words=PLAN4["kinetic"], dur=PLAN4["dur"])
        def chs(txt): return "".join(f'<span class="ch">{html.escape(c) if c != " " else "&nbsp;"}</span>' for c in txt)
        wd = []
        for i, w in enumerate(PLAN4["kinetic"]):
            extra = f'<span class="gr">{html.escape(w["text"])}</span><span class="gc">{html.escape(w["text"])}</span>' if w["style"] == "glitch" else ""
            wd.append(f'    <div class="kw {w["style"]}" id="kw{i}">{chs(w["text"])}{extra}</div>')
        fill("v6-finish", {"{{FIN_JSON}}": json.dumps(FJ), "{{FLARES}}": "\n".join(f'    <div class="fl" id="fl{i}"></div><div class="fl2" id="fg{i}"></div>' for i in range(len(FJ["flares"]))),
                           "{{LEAKS}}": "\n".join(f'    <div class="lk" id="lk{i}" style="{"left:-10%" if i % 2 == 0 else "right:-10%"}"></div>' for i in range(len(FJ["leaks"]))), "{{WORDS}}": "\n".join(wd)})

# ---- 2. captions composition (vertical only): VO lines as an elegant lower caption
if V4 and PLAN4:
    VM4 = PLAN4.get("vo_meta", {})
    lines = {k: v[2] for k, v in PLAN4["vo"].items()}; starts = {k: v[0] + VM4.get(k, {}).get("onset", 0) for k, v in PLAN4["vo"].items()}; durs = {k: VM4.get(k, {}).get("speech", v[1]) for k, v in PLAN4["vo"].items()}
elif V3 and PLAN3:
    lines = {k: v[2] for k, v in PLAN3["vo"].items()}; starts = {k: v[0] for k, v in PLAN3["vo"].items()}; durs = {k: v[1] for k, v in PLAN3["vo"].items()}
elif V2 and PLAN:
    lines = dict(json.load(open(S("src/audio/vo_lines_v2.json")))); starts = {k: v[0] for k, v in PLAN["vo"].items()}; durs = {k: v[1] for k, v in PLAN["vo"].items()}
else:
    lines = dict(json.load(open(S("src/audio/vo_lines.json"))))
    starts = json.load(open(S("production/voiceover/ai-narrator/vo-placements.json")))
    durs = json.load(open(S("production/voiceover/ai-narrator/lines/durations.json")))
SKIP = {"v4_04", "v4_07", "v4_13", "v4_14", "v4_15", "v4_19", "v4_20", "v4_22", "v4_23", "a7_1", "a7_2", "a7_3", "v3_06", "v3_07", "v3_08", "v3_12", "v3_14", "v3_15"}  # lines that are already on-screen text / burned captions
caps = [(k, starts[k], starts[k] + durs[k], lines[k]) for k in starts if k not in SKIP]
divs = "\n".join(f'    <div class="cap" id="cap-{k}">{html.escape(t)}</div>' for k, a, b, t in caps)
tls = "\n".join(f'        tl.fromTo("#cap-{k}", {{ opacity: 0, y: 10 * P }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "power2.out", immediateRender: false }}, {a:.2f}); tl.to("#cap-{k}", {{ opacity: 0, duration: 0.3 }}, {b + 0.15:.2f});' for k, a, b, t in caps)
capcomp = f"""<!doctype html>
<html><head><meta charset="UTF-8" /></head>
<body>
<template>
  <!-- GENERATED by src/utilities/build.py from the VO script + placements: lower VO captions for the vertical cut -->
  <script src="assets/vendor/gsap.min.js"></script>
  <style>
    {DS.replace("__ID", "c9-captions")}
    #c9-captions {{ background: transparent; pointer-events: none; }}
    #c9-captions .cap {{ position: absolute; left: 9cqw; right: 9cqw; bottom: 17cqh; text-align: center; font-family: "Instrument Serif", serif; font-style: italic; font-size: calc(46 * var(--p)); line-height: 1.22;
      color: #F6F1E8; opacity: 0; text-shadow: 0 calc(2 * var(--p)) calc(18 * var(--p)) rgba(0,0,0,0.85), 0 0 calc(3 * var(--p)) rgba(0,0,0,0.6); }}
  </style>
  <div id="c9-captions" data-composition-id="c9-captions" data-width="{W}" data-height="{H}">
{divs}
  </div>
  <script>
    (function () {{
      const __ID = "c9-captions";
{HELP}
      function build() {{
        measure();
        const tl = gsap.timeline({{ paused: true }});
{tls}
        tl.set({{}}, {{}}, {165.0 if not (V2 or V3) else (155.0 if V2 else (PLAN4["dur"] if V4 else 90.0))});
        window.__timelines["c9-captions"] = tl;
      }}
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(build); else build();
    }})();
  </script>
</template>
</body>
</html>
"""
open(S("compositions/c9-captions.html"), "w").write(capcomp)

# ---- 3. index for the deliverable
FILM = [("c1-archive", 0, 20, 0), ("c2-childhood", 20, 21, 1), ("c3-court", 41, 25, 0), ("t-ball", 64.6, 2.0, 2), ("c4-work", 66, 20, 1),
        ("c5-recognition", 86, 13, 0), ("c6-unseen", 99, 33, 1), ("c7-decision", 132, 11, 0), ("c8-power", 143, 22, 1)]
FX_OFFSET = 0.0
FX = "fx.js"; CFGJS = ""
FILM2 = [("c1-archive", 0, 20, 0), ("v2-memory", 20, 103, 2), ("c7v2-decision", 123, 9, 1), ("v2-power", 132, 23, 2)]
if V2:
    FX = "fx2.js"
    if PLAN:
        u = {x["kind"]: x for x in PLAN["unfinished"]}; pw = PLAN["power"]
        cfg = dict(COURT=[[19.9, 121.4], [131.95, pw["logo"] + 0.4]], POOL_OFF=PLAN["pool_off"], BANKS=pw["banks"], BALL=PLAN["ball"], LOGO=pw["logo"],
                   B0=u["card"]["out"] - 0.25, DISS=u["card"]["out"], B1=u["card"]["out"] + 3.4, CARD_SCALE=1.06)
        CFGJS = "<script>window.__POWER_CFG = " + json.dumps(cfg) + ";</script>"
FILM3 = [("v3-a12", 0, 22, 0), ("v3-a3", 22, 6, 1), ("v3-a4", 28, 16, 0), ("v3-a5", 44, 14, 1), ("v3-a6", 58, 12, 0), ("v3-a78", 70, 20, 1), ("v3-meter", 0, 90, 4)]
if V3:
    FX = "fx3.js"
    if PLAN3: CFGJS = "<script>window.__POWER_CFG = " + json.dumps(dict(K0=PLAN3["knight"][0], K1=PLAN3["knight"][1])) + ";</script>"
FILM31 = [("v31-a12", 0, 22, 0), ("v3-a3", 22, 6, 1), ("v31-a4", 28, 16, 0), ("v31-a5", 44, 14, 1), ("v31-a6", 58, 12, 0), ("v31-a78", 70, 20, 1), ("v3-meter", 0, 90, 4)]
if V31:   # v3.1: the CG knight is replaced by POWER's real Blender chess film -> WebGL layer never shows
    CFGJS = "<script>window.__POWER_CFG = " + json.dumps(dict(K0=-1, K1=-1)) + ";</script>"
if V4 and PLAN4:
    CFGJS = "<script>window.__POWER_CFG = " + json.dumps(dict(K0=-1, K1=-1)) + ";</script>"
if V5 and PLAN4:
    FX = "fx5.js"; v5c = dict(PLAN4["V5"]); v5c["logo"] = v5c["logoV"] if H > W else v5c["logo"]; v5c["internalW"] = 1920
    CFGJS = "<script>window.__POWER_CFG = " + json.dumps(dict(K0=-1, K1=-1, V5=v5c)) + ";</script>"
if V4 and not NAME.startswith("logo6"):
    DUR = PLAN4["dur"]; SCENES = [(x["id"], x["start"], x["dur"], x["track"]) for x in PLAN4["scenes"]] + [("v3-meter", 0, PLAN4["dur"], 4)]
    AUDIO = "assets/music/power-film-mix-v6.m4a" if V6 else "assets/music/power-film-mix-v52.m4a" if V52 else "assets/music/power-film-mix-v51.m4a" if V51 else "assets/music/power-film-mix-v5.m4a" if V5 else ("assets/music/power-film-mix-v41.m4a" if V41 else "assets/music/power-film-mix-v4.m4a")
    if NAME in ("vertical4", "vertical41", "vertical5"): SCENES.append(("c9-captions", 0, PLAN4["dur"], 3))
    if V5 and H < W: SCENES.append(("v5-frame", 0, PLAN4["dur"], 5))
    if V6: SCENES.append(("v6-finish", 0, PLAN4["dur"], 12))
    if V51: SCENES += [("v51-creator", PLAN4["creator"]["start"], PLAN4["creator"]["dur"], 7), ("v51-juice", PLAN4["juice"]["start"], PLAN4["juice"]["dur"], 8), ("v51-overlay", PLAN4["overlay"]["start"], PLAN4["overlay"]["dur"], 9)]
elif NAME.startswith("logo6v4"):
    DUR = 6.0; SCENES = [("v3-logo", 0, 6.0, 0)]; AUDIO = "assets/music/cut-logo6-v41.m4a" if V41 else "assets/music/cut-logo6-v4.m4a"; FX_OFFSET = -1000.0
elif V31:
    DUR = 90.0; SCENES = FILM31[:]; AUDIO = "assets/music/power-film-mix-v3.m4a"
    if NAME == "vertical31": SCENES.append(("c9-captions", 0, 90, 3))
elif NAME in ("hero3", "hero3_4k", "vertical3"):
    DUR = 90.0; SCENES = FILM3[:]; AUDIO = "assets/music/power-film-mix-v3.m4a"
    if NAME == "vertical3": SCENES.append(("c9-captions", 0, 90, 3))
elif NAME.startswith("logo6v3"):
    DUR = 6.0; SCENES = [("v3-logo", 0, 6.0, 0)]; AUDIO = "assets/music/cut-logo6-v3.m4a"; FX_OFFSET = -1000.0
elif NAME in ("hero2", "hero2_4k", "vertical2"):
    DUR = 155.0; SCENES = FILM2[:]; AUDIO = "assets/music/power-film-mix-v2.m4a"
    if NAME == "vertical2": SCENES.append(("c9-captions", 0, 155, 3))
elif NAME.startswith("logo6v2"):
    DUR = 6.0; SCENES = [("v2-power", 0, 6.0, 0, {"mode": "logo"})]; AUDIO = "assets/music/cut-logo6-v2.m4a"; FX_OFFSET = -1000.0
elif NAME.startswith("day7v2"):
    DUR = 6.0; SCENES = [("s-day7v2", 0, 6.0, 0)]; AUDIO = "assets/music/cut-day7-v2.m4a"; FX_OFFSET = 130.6
elif NAME in ("hero", "hero4k", "vertical"):
    DUR = 165.0; SCENES = FILM[:]; AUDIO = "assets/music/power-film-mix.m4a"
    if NAME == "vertical": SCENES.append(("c9-captions", 0, 165, 3))
elif NAME.startswith("logo6"):
    DUR = 6.0; SCENES = [("c8-power", 0, 6.0, 0, {"mode": "logo"})]; AUDIO = "assets/music/cut-logo6.m4a"; FX_OFFSET = -1000.0
else:  # day7
    DUR = 6.0; SCENES = [("s-day7", 0, 6.0, 0)]; AUDIO = "assets/music/cut-day7.m4a"; FX_OFFSET = 0.35
RIGJS = ""
if V5 and PLAN4:   # camera shake on the whole DOM frame at the biggest hits (seeded, decaying)
    rj = []
    for t0, amp, d in PLAN4["rig"]:
        n = int(d * 24); a = amp * (W / 1920)
        for i in range(n + 1):
            u_ = i / n; e = (1 - u_) ** 2; x = round(a * e * __import__("math").sin(i * 2.7 + t0), 2); y = round(a * e * __import__("math").cos(i * 3.1 + t0 * 1.3), 2)
            rj.append(f'm.set("#rig", {{ x: {x}, y: {y} }}, {t0 + i / 24:.4f});')
    if V6:   # handheld drift through the cold open (skips the frames that carry a hit shake)
        import math as _m
        busy = [(t0, t0 + d) for t0, a_, d in PLAN4["rig"]]
        for i in range(0, int(PLAN4["scenes"][1]["start"] * 24), 2):
            tt = i / 24
            if any(a_ <= tt <= b_ for a_, b_ in busy): continue
            rj.append(f'm.set("#rig", {{ x: {round(2.2 * (W / 1920) * _m.sin(tt * 1.7) + 1.1 * _m.sin(tt * 4.3), 2)}, y: {round(1.8 * (W / 1920) * _m.cos(tt * 1.3) + 0.9 * _m.sin(tt * 3.7), 2)} }}, {tt:.4f});')
    RIGJS = "(function(){ const m = window.__timelines['main']; " + " ".join(rj) + " m.set({}, {}, " + str(PLAN4["dur"]) + "); })();"
HOFF = PLAN4.get("hookOffset", 0) if (V52 and PLAN4) else 0
if HOFF and not NAME.startswith("logo6"):   # v5.2: the pre-VO hook runs first; everything else starts HOFF later
    SCENES = [(sc[0], round(sc[1] + HOFF, 4)) + tuple(sc[2:]) for sc in SCENES]
    SCENES.append(("v52-hook", 0, round(HOFF, 4), 10)); SCENES.append(("v52-counter", round(PLAN4["counter"]["t0"] + HOFF, 4), round(PLAN4["counter"]["t1"] - PLAN4["counter"]["t0"], 4), 11))
    DUR = round(DUR + HOFF, 4)
    RIGJS = RIGJS.replace("m.set({}, {}, " + str(PLAN4["dur"]) + ")", "m.set({}, {}, " + str(DUR) + ")")
    import re as _re
    RIGJS = _re.sub(r'\}, ([0-9.]+)\);', lambda m: "}, " + f"{float(m.group(1)) + HOFF:.4f}" + ");", RIGJS)
hosts = []
for sc in SCENES:
    cid, st, d, tr = sc[:4]; vv = f" data-variable-values='{json.dumps(sc[4])}'" if len(sc) > 4 else ""
    z = ' style="z-index:66"' if cid == "v6-finish" else ' style="z-index:72"' if cid == "v52-hook" else ' style="z-index:70"' if cid == "v5-frame" else ' style="z-index:62"' if cid.startswith("v51-") or cid == "v52-counter" else ' style="z-index:60"' if cid in ("v4-open", "t-ball", "c9-captions", "v2-memory", "c7v2-decision", "v2-power", "s-day7v2", "v3-meter") else ""
    hosts.append(f'      <div id="el-{cid}" class="scene" data-composition-id="{cid}" data-composition-src="compositions/{cid}.html" data-start="{st}" data-duration="{d}" data-track-index="{tr}" data-width="{W}" data-height="{H}"{vv}{z}></div>')
idx = f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <!-- GENERATED by src/utilities/build.py {NAME}: edit src/, not this file. -->
    <script src="assets/vendor/gsap.min.js"></script>
    <script type="importmap">
      {{ "imports": {{ "three": "./assets/vendor/three.module.min.js" }} }}
    </script>
    <style>
      * {{ margin: 0; padding: 0; box-sizing: border-box; }}
      html, body {{ width: {W}px; height: {H}px; overflow: hidden; background: #000; }}
      #root {{ position: relative; width: 100%; height: 100%; overflow: hidden; background: #000; }}
      .scene {{ position: absolute; inset: 0; width: 100%; height: 100%; }}
      #gl {{ position: absolute; inset: 0; width: 100%; height: 100%; z-index: 50; pointer-events: none; visibility: hidden; }}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-width="{W}" data-height="{H}" data-fps="24">
      <div id="rig" style="position:absolute;inset:0;">
{chr(10).join(hosts)}
      </div>
      <canvas id="gl" width="{W}" height="{H}"></canvas>
      <audio id="el-score" src="{AUDIO}" data-start="0" data-duration="{DUR}" data-track-index="6" data-volume="1"></audio>
    </div>
    {CFGJS}
    <script>
      window.__timelines = window.__timelines || {{}};
      window.__timelines["main"] = gsap.timeline({{ paused: true }});
      {RIGJS}
    </script>
    <script type="module">
      import {{ boot, renderAt }} from "./src/effects/{FX}";
      window.__hf = window.__hf || {{}};
      window.__hf.buildReady = window.__hf.buildReady || {{}};
      let ready = false;
      const OFF = {HOFF};
      window.__hf.buildReady["power-fx"] = boot(document.getElementById("gl"), {W}, {H}, {FX_OFFSET}).then(() => {{ ready = true; renderAt((window.__hfThreeTime || 0) - OFF); }});
      window.addEventListener("hf-seek", (e) => {{ if (ready) renderAt(e.detail.time - OFF); }});
    </script>
  </body>
</html>
"""
if os.environ.get("NOFX"): idx = idx[:idx.index('    <script type="module">')] + "  </body>\n</html>\n"
open(S("index.html"), "w").write(idx); open(S("formats", NAME + ".html"), "w").write(idx)
print("built", NAME, W, H, DUR, "scenes:", len(SCENES))
