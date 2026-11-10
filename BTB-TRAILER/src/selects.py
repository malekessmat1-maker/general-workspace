#!/usr/bin/env python3
"""Write production/SELECTS.md (source in/out, speaker, verbatim text, why) from edit.py + cues.json."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from edit import *
C = json.load(open(os.path.join(R, 'production/cues.json'))); P = json.load(open(os.path.join(R, 'production/plates.json')))
tc = lambda s: f'{int(s // 60):02d}:{s % 60:05.2f}'
WHY = {
 'risk': 'Cold open 1. Hardest, shortest thesis in the episode; answers "should we wait until it is not risky?". Lead-in "No," trimmed in the 40 ms gap before "a".',
 'lose': 'Cold open 2. The stakes line (about signing investor terms you do not understand); complete sentence, clean silence both sides.',
 'job': 'Cold open 3. Set-up of the emotional story (a German lawyer telling her she would never find a job here); paid off later by "I never gave up".',
 'study': 'The problem, in the host\'s own words (intro 00:01-00:10). "You know what\'s funny?" trimmed to get to the point inside the first second of the section.',
 'ask': 'The idea of the channel (intro 00:43-00:50). "so many questions" drives the pile of real questions from episode 1.',
 'laugh': 'Human moment: Anna laughing right after "Unfortunately, it doesn\'t apply to me anymore" (grants for young founders). Used without the line, as the guest reveal under her name; no caption (laughter).',
 'biz': 'Most surprising admission for an engineering audience, and the most useful: business understanding beats the idea or the product.',
 'boot': 'Concrete money advice. Filler "ahh" before "Bootstrap" trimmed (cut sits in a 100 ms silence).',
 'inv': 'What early investors really look at: the person. Self-contained sentence; the follow-on "is the founding team" trimmed after a 0.6 s pause.',
 'heart': 'Emotional peak, allowed to breathe (music drops to pad only).',
 'gave': 'Pay-off of the cold open. Her long pause before it is kept short (0.55 s) but real; the "um, but" before "I" is trimmed.',
 'start': 'The call to action for the audience; "right?" before it trimmed in the 120 ms gap.',
 'notjust': 'The promise of the series (intro 00:36-00:43), each word lands as a pill over interview cutaways.',
 'student': 'The tagline.', 'welcome': 'Sign-off over the logo.'}
SPK = {'guest': 'Anna Grigorovich (guest)', 'jana': 'Jana Kamel (host)', 'host': 'Jana Kamel (host)'}
L = ['# Selects: "Behind the Business" channel trailer', '', 'Sources: **EP** = episode 1 (`/dev/shm/btb/ep1.mp4`, 29.97 fps), **INTRO** = `BTB_Intro_MotionGraphics_as_sent.mp4` (30 fps). Source times are mm:ss.ss in the source file.',
     'Cuts were placed in the silence beside the first/last word (20 ms RMS envelope), 18 ms fade-in / 45 ms fade-out; text is verbatim and was checked by re-transcribing the final mix (production/qc_words.md).', '',
     '| # | trailer | source in - out | speaker | on-screen picture | line (verbatim) | why |', '|---:|---|---|---|---|---|---|']
for i, n in enumerate(C['order']):
    c = C['clips'][n]; txt = re.sub(r'[*/]', '', TEXT[n]); txt = re.sub(r'\s+', ' ', txt).strip() or '(laughter)'
    if c['src'] == 'ep': pic = 'guest cam, sync' + ('; episode\'s burned kinetic caption/card beside her covered with a clean plate of the same locked-off shot' if P.get(n) else '; clean') if c['cam'] == 'guest' else 'host cam, sync'
    elif n == 'notjust': pic = 'voice over muted interview cutaways: ' + ', '.join(f'EP {tc(t)} ({cam})' for _, t, cam in BROLL)
    elif n == 'welcome': pic = 'voice over the end card (logo)'
    else: pic = 'intro, sync, 1080x922 window between the intro\'s top labels and its burned captions, as a framed card'
    L.append(f"| {i + 1} | {c['t']:05.2f}-{c['end']:05.2f} | {'EP' if c['src'] == 'ep' else 'INTRO'} {tc(c['in'])} - {tc(c['out'])} | {SPK[c['cam']]} | {pic} | {txt} | {WHY[n]} |")
L += ['', f"Title sting at {C['sting']:.2f} s, end card at {C['endcard']:.2f} s, total {C['D']:.2f} s.", '',
      '## Names and titles on screen (taken from the sources\' own graphics, not from Whisper)',
      '- **Anna Grigorovich**, **CO-FOUNDER & COO · LUMILIFE TECH**: episode lower third at EP 02:21 ("Anna Grigorovich / CO-FOUNDER & COO · LUMILIFE TECH") and title card at EP 01:06 ("Anna GRIGOROVICH / Co-Founder & COO").',
      '- **JANA KAMEL**, **Host · Behind the Business**: intro lower third at INTRO 00:27-00:33. **Behind the Business / WITH JANA KAMEL**: the wordmark is cut from the intro end card itself (INTRO 00:51.3).',
      '- Pills **01 First customer? / 02 Investors? / 03 Keep going?** and **Failures / Rejections / Money**: wording from the intro graphics ("First steps" follows her spoken "the first steps").', '',
      '## Question pills ("so many questions"): real questions Jana asks in episode 1, trimmed not rewritten', '', '| pill | EP time | as spoken |', '|---|---|---|']
SP = ['when are we really ready to build something of our own?', 'how did you finance everything till this point', 'what are these investors looking for more?', 'how would they find this investor?', 'which kind of set of skills do you think is more important',
      'a really good MVP ... or to have a really good idea and a really good business plan', 'Should the products be 100% ready?', 'what do you think separates a startup that survives from one that fails?', 'should we know where our limits are',
      "should we wait until it's not risky to build a business", 'where would you advise them to go to take their idea to life?', 'would you do it the same all over again, or would you change anything?']
for (q, t), s in zip(QUESTIONS, SP): L.append(f'| {q} | {tc(t)} | "{s}" |')
L += ['', '## Considered and left out', '- "If you don\'t believe that your company can succeed... you will fail 100%" (EP 24:33): strong but the sentence has a slip ("your product cannot succeed").',
      '- "find a partner" (EP 11:23) and "there will be a lot of people who will not believe in you" (EP 30:45): good, cut for length (trailer already 64 s).',
      '- Jana\'s on-camera question "But how did you finance everything till this point?" (EP 16:37): planned as a Q->A pair with "Bootstrap", cut for length; its picture is used as a cutaway.',
      '- "You know what\'s funny?" (INTRO 00:00) and the three spoken questions (INTRO 00:11-00:19): replaced by the pills to keep the problem section under 10 s.']
open(os.path.join(R, 'production/SELECTS.md'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L[6:6 + 16]))
