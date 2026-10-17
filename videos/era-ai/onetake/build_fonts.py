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
