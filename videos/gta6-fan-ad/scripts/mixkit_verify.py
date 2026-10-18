# Verify each Mixkit clip on its OWN page (mixkit.co/free-stock-video/x-ID/ redirects to the canonical clip page): read the page's JSON-LD VideoObject
# (license URL + copyrightNotice) and confirm the page's own media id matches.
# Accept only copyrightNotice == "Free" (Mixkit Stock Video Free License); "Mixkit Restricted License" is rejected.
# Usage: python3 -I scripts/mixkit_verify.py ID [ID ...]   -> _src/mixkit_index/verified.json
import json, re, subprocess, sys, html, os
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
here=os.path.dirname(os.path.abspath(__file__)); root=os.path.dirname(here)
fn=os.path.join(root,"_src/mixkit_index/verified.json"); out=json.load(open(fn)) if os.path.exists(fn) else {}
for i in sys.argv[1:]:
    r=subprocess.run(["curl","-sSL","-A",UA,"-w","\n__URL__%{url_effective}",f"https://mixkit.co/free-stock-video/x-{i}/"],capture_output=True,text=True).stdout
    s,_,p=r.rpartition("\n__URL__")
    lic=None; notice=None; own=False; title=""
    for blk in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>',s,re.S):
        try: j=json.loads(blk)
        except Exception: continue
        objs=j if isinstance(j,list) else [j]
        objs=[x for o in objs for x in ([o]+(o.get("@graph",[]) if isinstance(o,dict) else []))]
        for o in objs:
            if isinstance(o,dict) and o.get("@type")=="VideoObject":
                lic=o.get("license"); notice=o.get("copyrightNotice"); title=o.get("name","")
                own=f"/videos/{i}/" in json.dumps(o)
    ok = lic=="https://mixkit.co/license/#videoFree" and notice=="Free" and own and p.rstrip("/").endswith("-"+i)
    out[i]=dict(id=i,page=p,title=title,license=lic,copyrightNotice=notice,own_media=own,free=ok)
    print(i, "FREE" if ok else "REJECT", lic, notice, own, title[:60])
json.dump(out,open(fn,"w"),indent=1)
