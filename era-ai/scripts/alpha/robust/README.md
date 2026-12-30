# Breaking it on purpose

`all.sh` runs everything in one go (about 35 minutes) and writes `$ALPHA_OUT/SUMMARY.txt` with both commits. Each file does to the private stack what happens to a service sooner or later, through the real pages, and compares what
the customer sees and what lies on the disk. Use a stack of its own (`ERA_STACK_HOME`), never one others work with, and
only test accounts made for this: `gone.cjs` deletes the account it is given.

```sh
export A=$PWD/scripts/alpha ERA_STACK_HOME=... ALPHA_OUT=... ALPHA_PASSWORD=... EPOCH_CLEARED_MODELS_ONLY=1 GENESIS_FLAGS=...
MEDIA=folder node uploads.cjs                     # 12 pages, 8 recordings, 2 customers, connections that break
OWNER_PROJECT=proj_.. PHOTO=.. SMALL=.. TALK=.. node apart.cjs   # one customer against everything of another, website and engine
EMAIL=.. PROFILE=.. node signout.cjs              # a copied sign-in key after signing out
UID_=.. node race.mjs                             # one payment, one refund, one job, twenty times at once (test mode, no money)
EMAIL=.. PROFILE=.. FILM=proj_.. KEEP=2 node gone.cjs            # bin, back, for good, the account typed away
EMAIL=.. PROFILE=.. FILE=.. SPACE=/mount node full.cjs           # a full disk; SPACE is a RAM disk mounted at $ERA_STACK_HOME/genesis
EMAIL=.. PROFILE=.. FILM=.. STEP=december SAY="Make the captions bigger" node back.cjs    # after the engine was started with the old switches
sh backup.sh
```

`../when-it-breaks.cjs` (connection, engine killed during a film and a change, stop) and `../five-at-once.cjs` belong to these.
