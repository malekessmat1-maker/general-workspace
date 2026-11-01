# python3 -I scripts/sheet.py out.jpg cols img1 img2 ...  → contact sheet at half size
import sys
from PIL import Image
out, cols, files = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
ims = [Image.open(f) for f in files]; w, h = 960, 540
s = Image.new('RGB', (w * cols, h * ((len(ims) + cols - 1) // cols)))
for i, im in enumerate(ims): s.paste(im.resize((w, h)), ((i % cols) * w, (i // cols) * h))
s.save(out, quality=85)
