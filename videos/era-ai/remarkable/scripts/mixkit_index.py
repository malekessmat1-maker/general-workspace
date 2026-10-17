# Scrape Mixkit category pages -> JSON index of (id, title, description, page) for curation.
import re, json, subprocess, sys, html
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
out=sys.argv[1]; cats=sys.argv[2:]
idx={}
for c in cats:
    url=f"https://mixkit.co/free-stock-video/{c}/"
    s=subprocess.run(["curl","-sS","-A",UA,url],capture_output=True,text=True).stdout
    for m in re.finditer(r'data-item-grid--video-player-item-id-value="(\d+)".*?overlay-video-title">\s*(.*?)\s*</span>.*?overlay-video-description">\s*(.*?)\s*</span>.*?href="(/free-stock-video/[^"]+)"',s,re.S):
        i,t,d,p=m.groups()
        idx.setdefault(i,{"id":i,"title":html.unescape(t),"desc":html.unescape(d),"page":"https://mixkit.co"+p,"cats":[]})["cats"].append(c)
    print(c, sum(1 for v in idx.values() if c in v["cats"]), file=sys.stderr)
json.dump(idx,open(out,"w"),indent=1)
