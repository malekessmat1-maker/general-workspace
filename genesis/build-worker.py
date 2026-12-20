"""Bundle the static Genesis site into worker.js (one Worker, no asset upload), then run: npx wrangler deploy"""
import json, os
root = os.path.dirname(os.path.abspath(__file__))
files = {"/": "index.html", "/index.html": "index.html", "/origins": "origins/index.html", "/origins/": "origins/index.html",
         "/styles.css": "styles.css", "/main.js": "main.js", "/favicon.svg": "favicon.svg"}
types = {"html": "text/html; charset=utf-8", "css": "text/css; charset=utf-8", "js": "text/javascript; charset=utf-8", "svg": "image/svg+xml"}
m = {k: [open(os.path.join(root, v)).read(), types[v.rsplit(".", 1)[1]]] for k, v in files.items()}
open(os.path.join(root, "worker.js"), "w").write("const FILES = " + json.dumps(m) + """;
export default {
  fetch(req) {
    const f = FILES[new URL(req.url).pathname];
    if (!f) return new Response(FILES["/"][0], { status: 404, headers: { "content-type": "text/html; charset=utf-8" } });
    return new Response(f[0], { headers: { "content-type": f[1], "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" } });
  },
};
""")
