#!/usr/bin/env python3
"""Inject the shared design-system CSS into every scene source: compositions/src/<id>.html -> compositions/<id>.html.
The token /*SHARED*/ is replaced by src/scenes/_shared.css with #ROOT -> #<id> (the scene root id = file name)."""
import glob, os, re, sys
W, H = (sys.argv[1], sys.argv[2]) if len(sys.argv) > 2 else ("1920", "1080")
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
shared = open(os.path.join(here, "src/scenes/_shared.css")).read()
helpers = open(os.path.join(here, "src/scenes/_helpers.js")).read()
for src in sorted(glob.glob(os.path.join(here, "src/scenes/*.tpl"))):
    cid = os.path.basename(src)[:-4]
    s = open(src).read().replace("/*SHARED*/", shared.replace("#ROOT", "#" + cid))
    s = s.replace('data-width="1920" data-height="1080"', f'data-width="{W}" data-height="{H}"')
    suf = "-v" if int(H) > int(W) else ("-s" if W == H else "")
    if suf and os.path.exists(os.path.join(here, f"assets/footage/x-rewind{suf}.mp4")): s = s.replace("assets/footage/x-rewind.mp4", f"assets/footage/x-rewind{suf}.mp4")
    if os.environ.get("HF4K"):  # 4K masters: point every clip at its lanczos-upscaled twin (scripts/upscale_4k.sh)
        s = re.sub(r'assets/footage/([\w.-]+\.mp4)', lambda m: "assets/footage4k/" + m.group(1) if os.path.exists(os.path.join(here, "assets/footage4k", m.group(1))) else m.group(0), s)
    s = s.replace("/*HELPERS*/", 'const __ID = "' + cid + '";\n' + helpers)
    open(os.path.join(here, "compositions", cid + ".html"), "w").write(s)
    print("built", cid, W, H)
