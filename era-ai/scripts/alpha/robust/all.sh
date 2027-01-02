#!/bin/bash
# Everything in this folder in one go, on a private stack that is built and running with January's switches. About an hour.
# A step that has passed its end is not repeated: start it again and it goes on (ALPHA_OUT/steps). Needs root for the RAM disk.
#   ERA_STACK_HOME ALPHA_OUT ALPHA_PASSWORD EPOCH_DIR GENESIS_MODELS GENESIS_FLAGS (January) DECEMBER_FLAGS PY
#   MEDIA=folder with squat cardio childfree pastry silent .mp4   PHOTO=picture.jpg
set -u
export A=$(cd "$(dirname "$0")/.." && pwd) R=$(cd "$(dirname "$0")" && pwd); STACK=$A/../private-stack.mjs; T=$MEDIA/squat.mp4
mkdir -p "$ALPHA_OUT/steps"; cd "$A" || exit 1
who() { export EMAIL=alpha$1@example.com PROFILE=prof-alpha$1; }
film() { "$PY" -c "import json;print(json.load(open('$ALPHA_OUT/five/$1.json'))['project'])"; }
step() { local n=$1; shift; [ -f "$ALPHA_OUT/steps/$n.txt" ] && return; echo "== $n $(date -u +%H:%M)"; "$@" > "$ALPHA_OUT/steps/$n.part" 2>&1; echo "exit $?" >> "$ALPHA_OUT/steps/$n.part"; mv "$ALPHA_OUT/steps/$n.part" "$ALPHA_OUT/steps/$n.txt"; grep -cE "^PASS" "$ALPHA_OUT/steps/$n.txt"; grep -E "^FAIL" "$ALPHA_OUT/steps/$n.txt"; }
accounts() { for i in 1 2 3 4; do who $i; node new-account.cjs; done; }
ids() { "$PY" - <<P
import glob,json,os
h=os.environ["ERA_STACK_HOME"]; o=os.environ["ALPHA_OUT"]; d={}
for i in (1,2,3):
    p=json.load(open(f"{o}/five/{i}.json"))["project"]; d[f"alpha{i}@example.com"]=glob.glob(f"{h}/genesis/projects/owners/*/projects/{p}")[0].split("/")[-3]
json.dump(d,open(h+"/ids.json","w")); print("PASS three films, three owners" if len(set(d.values()))==3 else "FAIL owners mixed up")
for i in (1,2,3):
    r=json.load(open(f"{o}/five/{i}.json")); print("PASS" if r.get("state")=="reviewing" and r.get("plays") else "FAIL", "film of customer", i, r["steps"].get("ready"), "s")
P
}
chose() { grep -rhoE '"decided_by": *"[^"]*"' "$ERA_STACK_HOME/genesis/projects/owners" --include=*.json | sort | uniq -c; }
back() { who 1; export FILM=$(film 1); GENESIS_FLAGS=$DECEMBER_FLAGS node "$STACK" restart-engine </dev/null; sleep 6; STEP=december SAY="Make the captions bigger" node "$R/back.cjs"; node "$STACK" restart-engine </dev/null; sleep 6; STEP=january SAY="Make the captions yellow and a little higher" node "$R/back.cjs"; }
saved() { rm -rf "$ALPHA_OUT/backup"; TO=$ALPHA_OUT/backup sh "$R/backup.sh" | tee /dev/stderr | grep -q '"ok": true' && echo "PASS restored, every file the same" || echo "FAIL backup"; rm -rf "$ALPHA_OUT/backup"; }
full() { local g=$ERA_STACK_HOME/genesis; node "$STACK" restart-engine </dev/null; mv "$g" "$g.kept" && mkdir "$g" && mount -t tmpfs -o size=4096m,mode=700 tmpfs "$g" || { echo "FAIL no RAM disk"; return 1; }
  node "$STACK" restart-engine </dev/null; sleep 6; who 4; FILE=$T SPACE=$g node "$R/full.cjs"; umount -l "$g"; rmdir "$g" && mv "$g.kept" "$g"; node "$STACK" restart-engine </dev/null; }
{ git -C "$A" log -1 --format="website %H"; git -C "$EPOCH_DIR" log -1 --format="engine %H"; git -C "$EPOCH_DIR" status --short --untracked-files=no; echo "switches $GENESIS_FLAGS"; echo "cleared models only: ${EPOCH_CLEARED_MODELS_ONLY:-no}, preset: ${EPOCH_X264_PRESET:-unset}"; date -u; } > "$ALPHA_OUT/steps/BUILD"
step 01-accounts accounts
step 02-three-films env N=3 FILE="$T" node five-at-once.cjs
step 03-owners ids
step 04-breaks bash -c "EMAIL=alpha2@example.com PROFILE=prof-alpha2 RAW=$T node when-it-breaks.cjs"
step 05-uploads node "$R/uploads.cjs"
export OWNER_PROJECT=$(film 1) SMALL=$MEDIA/silent.mp4 TALK=$T
step 06-apart node "$R/apart.cjs"
step 07-signout node "$R/signout.cjs"
step 08-billing env UID_="$("$PY" -c "import json,os;print(json.load(open(os.environ['ERA_STACK_HOME']+'/ids.json'))['alpha2@example.com'])")" node "$R/race.mjs"
step 09-way-back back
step 10-backup saved
step 11-gone bash -c "EMAIL=alpha3@example.com PROFILE=prof-alpha3 FILM=$(film 3) KEEP=2 node $R/gone.cjs"
step 12-full-disk full
step 13-who-chose chose
{ cat "$ALPHA_OUT/steps/BUILD"; for f in "$ALPHA_OUT"/steps/[01]*.txt; do echo "$(basename "$f" .txt): $(grep -c ^PASS "$f") pass, $(grep -c ^FAIL "$f") fail"; grep ^FAIL "$f"; done; cat "$ALPHA_OUT/steps/13-who-chose.txt"; } | tee "$ALPHA_OUT/SUMMARY.txt"
