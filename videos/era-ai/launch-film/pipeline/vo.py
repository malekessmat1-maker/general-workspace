import json, sys, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
k = Kokoro('kokoro/kokoro-v1.0.onnx', 'kokoro/voices-v1.0.bin')
VOICE = 'af_heart'
FILMS = {
 'era': [
  (0.55, "Every video starts like this. Raw. Full of ums."),
  (6.15, "Era takes your footage in,"), (8.1, "and sends motion out."),
  (10.15, "Text behind you."), (12.15, "Golden film burn."), (14.15, "Neon, after hours."), (16.15, "Impact."), (18.15, "Speed ramps."),
  (20.15, "Pop-ups that track."), (22.15, "Data that moves."), (24.15, "Maps that travel."), (26.1, "And your colours, in every frame."),
  (28.2, "One edit. Every format. Automatically."),
  (34.2, "Describe the video you want, or drop in your raw clips."), (38.1, "Era builds the edit around your brand."),
  (42.1, "Sixteen looks. Two hundred and eight motion styles. One sentence."),
  (48.15, "Stop editing."), (50.15, "Start directing."),
  (52.2, "Built on Epoch, our own engine. The brain decides. Code edits."),
  (56.7, "Era. Your idea in. A finished video out."),
 ],
 'site': [
  (0.9, "It's live."),
  (3.2, "The new Era studio. Your idea in, a finished video out."),
  (8.4, "Describe a video, and Era generates it in the look you pick."),
  (13.4, "Or upload raw clips, and get back an edit with captions, motion graphics, and colour, built around your brand."),
  (20.3, "Thirteen caption templates. Sixteen looks. Two hundred and eight motion styles."),
  (25.6, "Not sure where to start? Take the free style test."),
  (29.4, "Make Era videos from any AI app, or your own code."),
  (33.3, "Simple monthly plans."),
  (36.0, "Era. Start creating."),
 ],
}
for film, lines in FILMS.items():
    out = []
    for i, (at, text) in enumerate(lines):
        s, sr = k.create(text, voice=VOICE, speed=1.0, lang='en-us')
        p = f'vo/{film}_{i:02d}.wav'; sf.write(p, s, sr); d = len(s) / sr
        out.append(dict(i=i, at=at, text=text, dur=round(d, 3), file=p)); print(film, i, at, round(d, 2), 'ends', round(at + d, 2), text)
    json.dump(out, open(f'vo/{film}.json', 'w'), indent=1)
