#!/usr/bin/env python3
"""Fetches the latin woff2 subsets of the collage typefaces from Google Fonts (all OFL) into assets/fonts and writes fonts.css. Also: curl the music from the URL in production/MUSIC-LICENCE.md into assets/music/."""
import os, re, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); O = R + '/assets/fonts'; os.makedirs(O, exist_ok=True)
FAM = 'Anton&family=Abril+Fatface&family=Alfa+Slab+One&family=Bebas+Neue&family=Playfair+Display:wght@900&family=Special+Elite&family=Stardos+Stencil:wght@700&family=Lobster&family=Rubik+Mono+One&family=Archivo+Black&family=Rye&family=Ultra&family=DM+Serif+Display&family=Bangers&family=Courier+Prime:wght@700&family=Oswald:wght@700&family=Permanent+Marker&family=Black+Ops+One&family=Roboto+Slab:wght@900&family=Bungee'
css = subprocess.run(['curl', '-sS', '-A', 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36', f'https://fonts.googleapis.com/css2?family={FAM}&display=swap'], capture_output=True, text=True).stdout; out = []
for m in re.finditer(r"/\* latin \*/\s*@font-face \{\s*font-family: '([^']+)';.*?font-weight: (\d+);.*?src: url\(([^)]+)\)", css, re.S):
    fam, w, u = m.groups(); fn = fam.replace(' ', '') + '.woff2'; subprocess.run(['curl', '-sS', '-o', f'{O}/{fn}', u]); out.append((fam, w, fn))
open(O + '/fonts.css', 'w').write('\n'.join(f"@font-face{{font-family:'{f}';font-weight:{w};src:url(fonts/{fn})}}" for f, w, fn in out)); print(len(out), 'fonts')
