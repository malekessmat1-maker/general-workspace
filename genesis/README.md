# Genesis website

Live: https://genesis.eraai.workers.dev (Cloudflare Worker `genesis`, Era's Cloudflare account).

Pages: `/` (home) and `/origins` (the founders page). Plain HTML/CSS/JS, no framework.

Deploy: `python3 build-worker.py && npx wrangler deploy` (needs a Cloudflare token with Workers Scripts edit).
