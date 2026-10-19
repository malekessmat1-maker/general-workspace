"""Build the landscape (1920x1080) HyperFrames project from template.html.

The project directory gets its own index.html and a symlink to the shared assets/ folder.
Run: python scripts/build.py
"""

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = (ROOT / "template.html").read_text()

for name, w, h in (("landscape", 1920, 1080),):
    out = ROOT / name
    out.mkdir(exist_ok=True)
    html = TEMPLATE.replace("__W__", str(w)).replace("__H__", str(h)).replace("__ORIENT__", name)
    (out / "index.html").write_text(html)
    link = out / "assets"
    if not link.exists():
        link.symlink_to(Path("..") / "assets")
    print(f"built {name}/index.html ({w}x{h})")
