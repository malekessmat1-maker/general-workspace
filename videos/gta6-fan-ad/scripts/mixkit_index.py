# Scrape Mixkit category / discover pages (pages 1..N) -> JSON index of (id, title, description, page) for curation.
# Usage: python3 scripts/mixkit_index.py OUT.json PAGES slug [discover/slug ...]
import re, json, subprocess, sys, html, os
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
out=sys.argv[1]; pages=int(sys.argv[2]); cats=sys.argv[3:]
idx=json.load(open(out)) if os.path.exists(out) else {}
for c in cats:
    n=0
    for p in range(1,pages+1):
        url=f"https://mixkit.co/free-stock-video/{c}/"+(f"?page={p}" if p>1 else "")
        s=subprocess.run(["curl","-sS","-A",UA,url],capture_output=True,text=True).stdout
        found=0
        for m in re.finditer(r'data-item-grid--video-player-item-id-value="(\d+)".*?overlay-video-title">\s*(.*?)\s*</span>.*?overlay-video-description">\s*(.*?)\s*</span>.*?href="(/free-stock-video/[^"]+)"',s,re.S):
            i,t,d,pg=m.groups(); found+=1
            e=idx.setdefault(i,{"id":i,"title":html.unescape(t),"desc":html.unescape(d),"page":"https://mixkit.co"+pg,"cats":[]})
            if c not in e["cats"]: e["cats"].append(c)
        if not found:
            for m in re.finditer(r'item-id-value="(\d+)".*?overlay-link">\s*(.*?)\s*</a>.*?item-grid-card__title">\s*<a href="(/free-stock-video/[^"]+)".*?item-grid-card__description">(.*?)</p>',s,re.S):
                i,t,pg,d=m.groups(); found+=1
                e=idx.setdefault(i,{"id":i,"title":html.unescape(t),"desc":html.unescape(d),"page":"https://mixkit.co"+pg,"cats":[]})
                if c not in e["cats"]: e["cats"].append(c)
        n+=found
        if found<24: break
    print(c, n, file=sys.stderr)
json.dump(idx,open(out,"w"),indent=1)
