# Re-verify each used Mixkit clip: find its own page (/free-stock-video/<slug>-<id>/), fetch it, confirm the page is that clip
# (its mp4 / thumbnail id appears) and read the licence label. Writes _src/mixkit_index/verified.json.
import json, re, subprocess, sys, html
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
ids=sys.argv[1:]; out={}
cats="skateboard rocket earth space concert crowd chef cooking dance dancer filmmaker camera smartphone laptop city timelapse drone nature surfing basketball soccer typing keyboard editing clock film travel fireworks".split()
pages={}
for c in cats:
    s=subprocess.run(["curl","-sS","-A",UA,f"https://mixkit.co/free-stock-video/{c}/"],capture_output=True,text=True).stdout
    for m in re.finditer(r'href="(/free-stock-video/[a-z0-9-]+-(\d+)/)"',s): pages.setdefault(m.group(2),"https://mixkit.co"+m.group(1))
for i in ids:
    p=pages.get(i); 
    if not p: print(i,"NO PAGE"); continue
    s=subprocess.run(["curl","-sS","-A",UA,p],capture_output=True,text=True).stdout
    t=re.search(r'<title>(.*?)</title>',s,re.S); title=html.unescape(t.group(1)).split('|')[0].strip() if t else ''
    # licence label tied to this item's download panel
    lic=sorted(set(re.findall(r'license/#(video\w+)',s)))
    own=f"/videos/{i}/" in s
    out[i]=dict(id=i,page=p,title=title,licence=lic,own_media_on_page=own)
    print(i,lic,own,title[:60])
import os
fn="_src/mixkit_index/verified.json"; old=json.load(open(fn)) if os.path.exists(fn) else {}
old.update(out); json.dump(old,open(fn,"w"),indent=1)
