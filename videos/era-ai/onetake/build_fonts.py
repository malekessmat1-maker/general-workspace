# subset the four OFL faces Era's site uses and inline them as base64 woff2 -> faces.css
import base64, io, string
from fontTools import subset
from fontTools.ttLib import TTFont
CH = string.printable + "“”‘’–—…·×→←↑↓✓•°±%"
faces = [("Bricolage", "fonts/BricolageGrotesque.ttf", "200 800", "normal"),
         ("Inter", "fonts/Inter.ttf", "100 900", "normal"),
         ("JBMono", "fonts/JetBrainsMono.ttf", "100 800", "normal"),
         ("ISerif", "fonts/InstrumentSerif-Italic.ttf", "400", "italic")]
css = []
for fam, path, w, st in faces:
    f = TTFont(path)
    o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["*"]; o.name_IDs = ["*"]; o.notdef_outline = True
    s = subset.Subsetter(o); s.populate(text=CH); s.subset(f)
    b = io.BytesIO(); f.flavor = "woff2"; f.save(b)
    css.append(f"@font-face{{font-family:'{fam}';src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()}) format('woff2');font-weight:{w};font-style:{st};}}")
    print(fam, len(b.getvalue()))
open("faces.css", "w").write("\n".join(css))

# The site's "era" wordmark renders with a single-storey a (Inter's cv11, set on the page as font-feature-settings
# "ss01","cv11"). Canvas cannot set font features, so bake it: an Inter subset whose cmap maps a -> a.1.
f = TTFont("fonts/Inter.ttf")
o = subset.Options(); o.flavor = "woff2"; o.layout_features = []; o.notdef_outline = True; o.name_IDs = ["*"]
s = subset.Subsetter(o); s.populate(text="era", glyphs=["a.1"]); s.subset(f)
for t in f["cmap"].tables:
    if ord("a") in t.cmap: t.cmap[ord("a")] = "a.1"
b = io.BytesIO(); f.flavor = "woff2"; f.save(b)
open("faces.css", "a").write(f"\n@font-face{{font-family:'EraMark';src:url(data:font/woff2;base64,{base64.b64encode(b.getvalue()).decode()}) format('woff2');font-weight:100 900;}}")
print("EraMark", len(b.getvalue()))
