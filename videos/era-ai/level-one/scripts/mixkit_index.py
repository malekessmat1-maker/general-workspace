# Scrape Mixkit category pages (several pages each) -> JSON index of (id, title, description, page) for curation.
# Adapted from ../remarkable/scripts/mixkit_index.py. Usage: python3 scripts/mixkit_index.py out.json pages cat1 cat2 ...
import re, json, subprocess, sys, html
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
out=sys.argv[1]; pages=int(sys.argv[2]); cats=sys.argv[3:]
idx={}
for c in cats:
    for pg in range(1,pages+1):
        url=f"https://mixkit.co/free-stock-video/{c}/" + (f"?page={pg}" if pg>1 else "")
        s=subprocess.run(["curl","-sS","-A",UA,url],capture_output=True,text=True).stdout
        n=0
        for chunk in s.split('data-item-grid--video-player-item-id-value="')[1:]:
            i=chunk.split('"',1)[0]
            mt=re.search(r'overlay-video-title">\s*(.*?)\s*</',chunk,re.S); md=re.search(r'overlay-video-description">\s*(.*?)\s*</',chunk,re.S); mp=re.search(r'href="(/free-stock-video/[^"]+-'+i+r'/)"',chunk)
            if not (mt and mp): continue
            t,d,p=mt.group(1),(md.group(1) if md else ''),mp.group(1); n+=1
            e=idx.setdefault(i,{"id":i,"title":html.unescape(t),"desc":html.unescape(d),"page":"https://mixkit.co"+p,"cats":[]})
            if c not in e["cats"]: e["cats"].append(c)
        if n==0: break
    print(c, sum(1 for v in idx.values() if c in v["cats"]), file=sys.stderr)
json.dump(idx,open(out,"w"),indent=1)
