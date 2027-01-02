# Can the old website paths still reach a Claude key?

Offline, no key, no cost.

* `python3 reach.py REPOSITORY COMMIT` lists the files that name a key or the SDK, and every door that leads to them.
* `attack-old-claude.test.ts`: copy it into `era-ai/tests` of the commit under test, then
  `node --test --experimental-strip-types tests/attack-old-claude.test.ts`. It runs the real service with the engine down
  and every old key set, and fails when anything leaves for an AI provider.

2 January 2027: 012a9ed2 fails (five queued jobs, fifteen calls), a79da041 passes.

## The chat itself (`attack-chat.test.ts`)

Copy it into `era-ai/tests/` of the website to be tried and run `node --test --experimental-strip-types tests/attack-chat.test.ts`.
It plays the sign-in, the engine and Claude and calls the real address. Nothing leaves the machine. On 781f8a55: 26 of 29 hold. The three
that fail: an answer that begins and never ends hangs, a redirect carries key and message away, 408 is called unpaid.
Both halves together: `tests/genesis/test_jan5_attack_chat_joined.py` in Epoch, same branch, with `ERA_SITE=` the folder of the website.
