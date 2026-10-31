"""Cuts the clip ranges the ad uses into JPEG frame sequences (30 fps).

The source videos live in power/public/media on the POWER branch
(origin/claude/clever-ramanujan-eltu8q). Export them first:
    git archive origin/claude/clever-ramanujan-eltu8q power/public/media | tar x -C /tmp/power
Then:  python3 extract.py /tmp/power/power/public/media
"""
import json
import pathlib
import subprocess
import sys

media = pathlib.Path(sys.argv[1])
out = pathlib.Path(__file__).parent / "clips"
clips = json.loads((pathlib.Path(__file__).parent / "clips.json").read_text())
for name, c in clips.items():
    d = out / name
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("*.jpg"):
        old.unlink()
    scale = "scale=1280:-2" if c.get("landscape", True) else "scale=720:-2"
    subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(c["start"]), "-i", str(media / c["src"]),
                    "-t", str(c["dur"]), "-vf", f"fps=30,{scale}", "-q:v", "3", str(d / "%04d.jpg")], check=True)
    c["frames"] = len(list(d.glob("*.jpg")))
    print(name, c["frames"])
(out / "manifest.json").write_text(json.dumps({k: v["frames"] for k, v in clips.items()}))
