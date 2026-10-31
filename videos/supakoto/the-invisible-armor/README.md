# SupaKoto: "The Invisible Armor" (見えない鎧), 52.5s

An ad for SupaKoto, the sole authorized TAKAI (Japanese PPF) distributor in Egypt and the UAE. It was made for $0:
my code renders the footage, and **Epoch** edits and renders the final film.

**Story:** a 守 ("protect") brushstroke → a crimson car flank → the road attacks it (chips, scratches) → TAKAI film
squeegees on ("A clear shield that takes the hit instead of your paint") → scratches heal → water beads off →
an exploded layer diagram (up to 270 μm, a 15 μm self-healing top coat) → "Everything worth protecting" (their service lineup) →
trust (sole authorized distributor, 6 branches, 4.8★ from 1,570 Google reviews) → a hanko seal and end card with an Arabic tagline.

- **Picture** (`sk.html` = `engine.part.js.html` + `scenes.part.js`): a WebGL car-paint shader (metallic flake, clear coat,
  moving softboxes, film edge, wheel arch) plus Canvas 2D type in Shippori Mincho, Yuji Syuku and Zen Kaku Gothic.
  10 shots are rendered with motion blur and handles (`shots.sh`).
- **Score** (`audio.py`): koto (in a Japanese scale), taiko, shakuhachi and a modern sub, all synthesized, with sound design synced to every hit.
- **Epoch** (`sk_epoch.py` → `supakoto.ets.json` → `epoch render`): 9 transitions, zoom punches on each stone chip,
  shakes, glow, grain and vignette, motion-pack templates (bleach-bypass look, a callout on the healing scratch,
  a "TAKAI STEEL PLUS" lower third), the end-card text including the Arabic line (RTL, shaped by Epoch), and the
  audio mix at -14 LUFS / -1 dBTP.

All claims come from supakoto.com / supakoto.net (October 2026). The "up to 15-year warranty" claim (supakoto.net only)
and car-maker logos were deliberately left out.
