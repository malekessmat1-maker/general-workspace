#!/usr/bin/env python3
"""Write index.html for a format: python3 src/tools/build_index.py [16x9|9x16]"""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
F = sys.argv[1] if len(sys.argv) > 1 else '16x9'
V = F == '9x16'
W, H = (1080, 1920) if V else (1920, 1080)
DUR = 35
if V:  # 9:16: everything inside x < 950 (right 12% clear) and y < 1536 (bottom 20% clear)
    css = """
#label{left:90px;top:1300px}#labelText{font-size:46px}
#end{left:0;width:1080px;top:1040px;align-items:center}
#e-power{font-size:112px}#e-live{margin-top:26px;font-size:36px}#e-domain{margin-top:30px;font-size:62px}#e-mail{margin-top:22px;font-size:30px}"""
else:
    css = """
#label{left:150px;top:820px}#labelText{font-size:44px}
#end{left:0;width:1920px;top:612px;align-items:center}
#e-power{font-size:104px}#e-live{margin-top:18px;font-size:32px}#e-domain{margin-top:18px;font-size:66px}#e-mail{margin-top:14px;font-size:28px}"""
html = f"""<!doctype html>
<html lang="en" data-format="{F}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width={W}, height={H}" />
    <title>POWER — THREE SECONDS ({F}, 30 fps)</title>
    <script src="vendor/gsap.min.js"></script>
    <script type="importmap">{{ "imports": {{ "three": "./vendor/three.module.min.js" }} }}</script>
    <style>
      @font-face {{ font-family: "Montserrat"; src: url("assets/fonts/Montserrat-VF.ttf") format("truetype"); font-weight: 100 900; font-display: block; }}
      html, body {{ margin: 0; width: 100%; height: 100%; background: #000; }}
      #root {{ position: relative; width: 100%; height: 100%; overflow: hidden; background: #000; }}
      #gl {{ position: absolute; left: 0; top: 0; width: {W}px; height: {H}px; }}
      #type {{ position: absolute; inset: 0; pointer-events: none; font-family: "Montserrat", sans-serif; color: #F4F4F6; }}
      #label {{ position: absolute; opacity: 0; display: flex; align-items: center; gap: 18px; }}
      #label i {{ display: block; width: 10px; height: 44px; background: #E31737; }}
      #labelText {{ font-weight: 800; letter-spacing: 0.32em; text-shadow: 0 2px 18px rgba(0,0,0,0.6); }}
      #end {{ position: absolute; display: flex; flex-direction: column; }}
      #e-power {{ font-weight: 800; letter-spacing: 0.22em; padding-left: 0.22em; opacity: 0; line-height: 1; }}
      #e-live {{ display: flex; align-items: center; gap: 14px; font-weight: 700; letter-spacing: 0.38em; padding-left: 0.38em; opacity: 0; color: #F4F4F6; }}
      #e-dot {{ width: 0.62em; height: 0.62em; border-radius: 50%; background: #E31737; }}
      #e-domain {{ font-weight: 700; letter-spacing: 0.01em; line-height: 1.1; min-height: 1.1em; }}
      #e-domain b {{ display: inline-block; width: 0.08em; height: 0.95em; background: #E31737; margin-left: 0.06em; vertical-align: -0.12em; }}
      #e-mail {{ font-weight: 500; letter-spacing: 0.06em; color: rgba(244,244,246,0.78); opacity: 0; }}
      {css}
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="{DUR}" data-fps="30" data-width="{W}" data-height="{H}">
      <canvas id="gl" class="clip" data-start="0" data-duration="{DUR}" data-track-index="1"></canvas>
      <div id="type" class="clip" data-start="0" data-duration="{DUR}" data-track-index="2">
        <div id="label"><i></i><span id="labelText">CREATORS</span></div>
        <div id="end">
          <div id="e-power">POWER</div>
          <div id="e-live"><span id="e-dot"></span><span>NOW LIVE</span></div>
          <div id="e-domain"><span></span><b></b></div>
          <div id="e-mail">contact@powerstudios.online</div>
        </div>
      </div>
      <audio id="mix" src="assets/audio/mix.wav" data-start="0" data-duration="{DUR}" data-track-index="3"></audio>
    </div>
    <script src="src/cues.gen.js"></script>
    <script src="src/media.gen.js"></script>
    <script src="src/fonts3d.js"></script>
    <script src="src/core.js"></script>
    <script type="module" src="src/main.js"></script>
  </body>
</html>
"""
open(os.path.join(R, 'index.html'), 'w').write(html)
print('index.html ->', F)
