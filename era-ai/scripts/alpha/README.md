# Checks of the private alpha

They use the real pages in a browser, against the private stack on this computer (`scripts/private-stack.mjs`), and
compare what the page says with the timeline and the film the engine wrote. They make edits, so they refuse any address
that is not on this computer.

```sh
export ERA_STACK_HOME=... ALPHA_OUT=... ALPHA_PASSWORD=...
EMAIL=a@example.com PROFILE=a node scripts/alpha/new-account.cjs
PROJ=proj_... EMAIL=a@example.com PROFILE=a node scripts/alpha/chat-contract.cjs      # questions change nothing, one change changes one layer
PROJ=proj_... EMAIL=a@example.com PROFILE=a node scripts/alpha/timeline-by-hand.cjs   # trim, move, undo, redo, export, decode
PROJ=... EMAIL=... PROFILE=... EMAIL2=... PROFILE2=... node scripts/alpha/style-is-theirs.cjs
RAW=talk.mp4 REF=example.mp4 EMAIL=... PROFILE=... node scripts/alpha/whole-journey.cjs   # the whole way of a new customer, recorded
PROJ=... EMAIL=... PROFILE=... node scripts/alpha/chat-states.cjs                      # the same question before, during and after an edit
RAW=talk.mp4 EMAIL=... PROFILE=... node scripts/alpha/when-it-breaks.cjs              # lost connection, dead engine, stopped change
RAW=long.mp4 SMALL=short.mp4 EMAIL=... PROFILE=... node scripts/alpha/nothing-is-lost.cjs  # refresh in mid-upload, a new tab, what the button says
PROJ=... EMAIL=... PROFILE=... node scripts/alpha/page-stays-true.cjs  # a failed or late answer: chat box, state and timeline stay right
PROJ=... EMAIL=... PROFILE=... node scripts/alpha/words-and-edges.cjs  # the timeline by hand: a pulled edge, a spoken line cut out, undo, an older version back
STEP=test|film|change|end EMAIL=... PROFILE=... node scripts/alpha/dna-in-films.cjs  # Era DNA from the test on own footage to new films in a new browser, reset, deletion
PROJ=... UPLOAD=clip.mp4 PHOTO=picture.png EMAIL=... PROFILE=... EMAIL2=... PROFILE2=... node scripts/alpha/not-my-things.cjs  # one customer's things in another's new edit
PROJ=... EMAIL=... PROFILE=... node scripts/alpha/three-films.cjs  # several films from one recording: from one to the others, a change in one, its export
RAW=short.mp4 EMAIL=... PROFILE=... node scripts/alpha/shape-is-chosen.cjs  # a pressed shape reaches the engine as their choice; makes no film
RAW=a.mp4 RAW2=b.mp4 EMAIL=... PROFILE=... EMAIL2=... PROFILE2=... node scripts/alpha/the-wait-is-told.cjs  # two customers at once: a clock, the reason, and the page may be closed; stops both films
PROJ=proj_... EMAIL=... PROFILE=... node scripts/alpha/real-music.cjs  # an approved piece: suggested, added, its maker named, in the download, taken out, brought back; needs EPOCH_SOUNDS and real_sound_v1
FILE=clip.mp4 node scripts/alpha/five-at-once.cjs                                     # accounts alpha1@ to alpha5@example.com
```
`PROJ` is a finished edit of that account.

`sealed-exam.cjs` makes the films of the closed examination (`docs/alpha/EXAM.md` in the engine's repository) and keeps
the downloaded files and the answers. It judges nothing.
