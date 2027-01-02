# Can the old website paths still reach a Claude key?

Offline, no key, no cost.

* `python3 reach.py REPOSITORY COMMIT` lists the files that name a key or the SDK, and every door that leads to them.
* `attack-old-claude.test.ts`: copy it into `era-ai/tests` of the commit under test, then
  `node --test --experimental-strip-types tests/attack-old-claude.test.ts`. It runs the real service with the engine down
  and every old key set, and fails when anything leaves for an AI provider.

2 January 2027: 012a9ed2 fails (five queued jobs, fifteen calls), a79da041 passes.
