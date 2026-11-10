"""Single source of truth for the cut: every dialogue clip with its source in/out (seconds in the source file), speaker,
verbatim caption words and where it sits on the trailer timeline. Everything else (prep, audio, composition, SFX) reads this."""
import os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHM = '/dev/shm/btb'
EP = SHM + '/ep1.mp4'
INTRO = SHM + '/intro.mp4'
PACK = os.path.abspath(os.path.join(R, '../POWER-LAUNCH-FILM/assets/sfx-pack/POWER_SFX_BOT_CLAUDE_PACK'))
FPS = 30
# name: src, in, out (source seconds, cut in the silence beside the first/last word), cam
CLIPS = {
 'risk':  dict(src='ep', cam='guest', px0=790, **{'in': 2222.455, 'out': 2224.56}),
 'lose':  dict(src='ep', cam='guest', px0=706, **{'in': 1335.20, 'out': 1337.14}),
 'job':   dict(src='ep', cam='guest', px0=800, **{'in': 1803.96, 'out': 1807.00}),
 'study': dict(src='intro', cam='jana', **{'in': 1.26, 'out': 10.50}),
 'ask':   dict(src='intro', cam='jana', **{'in': 43.52, 'out': 49.92}),
 'laugh': dict(src='ep', cam='guest', **{'in': 1044.20, 'out': 1046.15}),
 'biz':   dict(src='ep', cam='guest', px0=672, **{'in': 741.13, 'out': 746.93}),
 'boot':  dict(src='ep', cam='guest', noplate=True, **{'in': 944.90, 'out': 947.74}),
 'inv':   dict(src='ep', cam='guest', **{'in': 1162.18, 'out': 1165.60}),
 'heart': dict(src='ep', cam='guest', **{'in': 1823.34, 'out': 1826.86}),
 'gave':  dict(src='ep', cam='guest', px0=692, **{'in': 1828.96, 'out': 1831.44}),
 'start': dict(src='ep', cam='guest', px0=722, **{'in': 2252.52, 'out': 2254.04}),
 'notjust': dict(src='intro', cam='jana', **{'in': 36.22, 'out': 43.22}),
 'student': dict(src='intro', cam='jana', **{'in': 23.46, 'out': 25.42}),
 'welcome': dict(src='intro', cam='jana', **{'in': 25.80, 'out': 27.46}),
}

# Verbatim captions. "/" = phrase break (one phrase on screen at a time), *...* = highlighted key words (burgundy pill).
TEXT = {
 'risk':  'A business equals *risk.* / *Always.*',
 'lose':  'You can *lose everything* / very quickly.',
 'job':   'He said that / I will *never* find / a *job* here.',
 'study': 'I study *computer engineering.* / I spend so much time / learning how to *build things,* / but rarely anybody / ever teaches us / how to turn those things / into a *business.*',
 'ask':   'I have *so many questions,* / and instead of just / *googling* them, / I thought, / why not *ask someone* / who\'s *done it before?*',
 'laugh': '',
 'biz':   'Knowing how the *business operates* / is more important / than having the *idea* / or having a *product.*',
 'boot':  '*Bootstrap* / as much as possible, / as *long* as possible.',
 'inv':   'What they\'re actually / looking at / is the *person.*',
 'heart': 'And it reached me / very, very deeply / in my *heart.*',
 'gave':  'I *never gave up.*',
 'start': 'You just need to *start.* / That\'s it.',
 'notjust': 'Not just the *success stories,* no. / The *first steps,* / the *failures,* / the *rejections,* / the *money,* / and everything in between.',
 'student': '*From a student,* / *for students.*',
 'welcome': 'Welcome to Behind the Business.',
}
# Order on the trailer timeline: (clip, gap before it in seconds). 'sting' / 'end' are graphic beats.
ORDER = [('risk', 0.10), ('lose', 0.12), ('job', 0.14), ('study', 0.75), ('ask', 0.16), ('sting', -0.05), ('laugh', 2.30), ('biz', 0.08),
         ('boot', 0.12), ('inv', 0.12), ('heart', 0.20), ('gave', 0.55), ('start', 0.57), ('notjust', 0.19), ('student', 0.20), ('welcome', 0.15)]
END_HOLD = 3.4          # end card holds this long after "Welcome to Behind the Business."
# Chapter lower thirds for the proof (brand pill: number + label), keyed by clip
CHAPTER = {'biz': ('01', 'The idea'), 'boot': ('02', 'The money'), 'inv': ('03', 'The investors'), 'heart': ('04', 'The rejection'), 'start': ('05', 'The first step')}
# Guest name / title exactly as on the episode's own lower third at 02:21 ("Anna Grigorovich / CO-FOUNDER & COO · LUMILIFE TECH")
GUEST = ('Anna Grigorovich', 'Co-Founder & COO · LumiLife Tech')
# Real questions Jana asks in episode 1 (source timecode in the episode), shortened only by trimming, for the "so many questions" pile
QUESTIONS = [('When are we really ready?', 39.3), ('How did you finance everything?', 997.2), ('What are investors looking for?', 1134.4), ('How would they find this investor?', 1120.0),
             ('Which set of skills is more important?', 730.3), ('A really good MVP or a really good idea?', 872.0), ('Should the product be 100% ready?', 1127.7),
             ('What separates a startup that survives?', 1384.9), ('Should we know where our limits are?', 1615.5), ('Should we wait until it\'s not risky?', 2216.8),
             ('Where would you advise them to go?', 2094.6), ('Would you change anything?', 2265.7)]
# Muted interview b-roll under Jana's "Not just the success stories..." (src in, cam), one per phrase
BROLL = [('b1', 2063.3, 'host'), ('b2', 1823.5, 'guest'), ('b3', 1584.2, 'host'), ('b4', 1044.25, 'guest'), ('b5', 1163.0, 'guest'), ('b6', 997.3, 'host')]
