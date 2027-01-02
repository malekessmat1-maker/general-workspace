"""Which doors of the website can still reach a Claude key? Reads one commit, runs nothing. reach.py REPO COMMIT"""
import os, re, subprocess, sys
repo, ref = sys.argv[1:3]
git = lambda *a: subprocess.run(["git", "-C", repo, *a], capture_output=True, check=True).stdout
names = [n for n in git("ls-tree", "-r", "--name-only", ref, "era-ai/src", "era-ai/convex", "era-ai/worker").decode().splitlines()
         if re.search(r"\.(ts|tsx|js|mjs|mts)$", n) and not re.search(r"\.(test|spec)\.|__tests__|_generated", n)]
p = subprocess.run(["git", "-C", repo, "cat-file", "--batch"], input="".join(f"{ref}:{n}\n" for n in names).encode(), capture_output=True, check=True).stdout
text, i = {}, 0
for n in names:
    j = p.index(b"\n", i); size = int(p[i:j].split()[2]); text[n] = p[j+1:j+1+size].decode(errors="replace"); i = j+2+size
KEY = re.compile(r"ANTHROPIC_[A-Z_]+|CLAUDE_[A-Z_]*KEY|api\.anthropic\.com|new Anthropic\s*\(|@anthropic-ai/sdk|@ai-sdk/anthropic|BYOK_ENCRYPTION_KEY")
code = lambda s: re.sub(r"(?ms:^\s*/\*.*?\*/)|(?m:^\s*//.*$)", "", s)
hits = {n: sorted(set(KEY.findall(code(t)))) for n, t in text.items()}
hits = {n: h for n, h in hits.items() if h}
def find(a, spec):
    if spec.startswith("@/"): base = "era-ai/src/" + spec[2:]
    elif spec.startswith("."): base = os.path.normpath(os.path.join(os.path.dirname(a), spec))
    else: return None
    base = re.sub(r"\.(js|mjs)$", "", base)
    for e in ("", ".ts", ".tsx", ".js", ".mjs", "/index.ts", "/index.tsx"):
        if base + e in text: return base + e
IMP = re.compile(r"""(import\s+type\s[^;'"]*?from|from|import\s*\(|import|require\s*\()\s*['"]([^'"]+)['"]""")
edges = {n: {f for k, s in IMP.findall(code(t)) if not k.startswith("import type") and (f := find(n, s))} for n, t in text.items()}
print("FILES THAT NAME A KEY, THE SDK OR THE ADDRESS")
for n, h in sorted(hits.items()): print("  ", n.removeprefix("era-ai/"), "|", ", ".join(h), "| use client" if re.match(r"\s*['\"]use client", text[n]) else "")
print("DOORS THAT REACH ONE (shortest way)")
for n in sorted(text):
    if not re.search(r"/(route|page|layout|actions?|middleware|proxy|instrumentation)\.tsx?$|^era-ai/(worker|convex)/", n): continue
    back, todo = {n: None}, [n]
    for a in todo:
        if a in hits:
            way = []
            while a: way.append(a.split("/src/")[-1]); a = back[a]
            print("  ", " < ".join(way)); break
        for b in sorted(edges[a]):
            if b not in back: back[b] = a; todo.append(b)
