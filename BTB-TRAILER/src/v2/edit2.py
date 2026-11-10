"""v2 "THE CLASS THEY NEVER TAUGHT": single source of truth for the cut. Reuses v1's sources, selects and clean plates (src/edit.py)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from edit import R, SHM, EP, INTRO, PACK, FPS, CLIPS as V1, GUEST
PROD = os.path.join(R, 'production/v2'); M2 = SHM + '/m2'; A2 = SHM + '/a2/'
CLIPS = {k: dict(V1[k]) for k in ('risk', 'study', 'biz', 'boot', 'inv', 'job', 'heart', 'gave', 'notjust', 'start', 'student', 'welcome')}
CLIPS['many'] = dict(src='intro', cam='jana', **{'in': 43.52, 'out': 45.10})        # "I have so many questions,"
CLIPS['why'] = dict(src='intro', cam='jana', **{'in': 47.94, 'out': 49.92})         # "why not ask someone who's done it before?"
TEXT = {
 'risk': 'A business equals *risk.* / *Always.*',
 'study': 'I study *computer engineering.* / I spend so much time / learning how to *build things,* / but rarely anybody / ever teaches us / how to turn those things / into a *business.*',
 'many': 'I have *so many questions,*',
 'why': 'why not *ask someone* / who\'s *done it before?*',
 'biz': 'Knowing how the *business operates* / is more important / than having the *idea* / or having a *product.*',
 'boot': '*Bootstrap* / as much as possible, / as *long* as possible.',
 'inv': 'What they\'re actually / looking at / is the *person.*',
 'job': 'He said that / I will *never* find / a *job* here.',
 'heart': 'And it reached me / very, very deeply / in my *heart.*',
 'gave': 'I *never gave up.*',
 'notjust': 'Not just the *success stories,* no. / The *first steps,* / the *failures,* / the *rejections,* / the *money,* / and everything in between.',
 'welcome': 'Welcome to *Behind the Business.*',
 'start': 'You just need to *start.* / That\'s it.',
 'student': '*From a student,* / *for students.*',
}
# Trailer cards (each lands on a drum hit) and lesson cards
OPEN = ['University taught us how to build.', 'Nobody taught us this.']
CARDS = ['THIS SEMESTER', 'NO TEXTBOOKS', 'NO THEORY', 'JUST THE PEOPLE WHO DID IT']
LESSONS = {'biz': ('01', 'The idea is not enough'), 'boot': ('02', 'Money'), 'inv': ('03', 'What investors really look at'), 'job': ('04', 'Rejection'), 'start': ('05', 'Start')}
SYLLABUS = [('Course', 'BTB 101 — Behind the Business'), ('Lecturer', 'Founders who\'ve done it'), ('Prerequisites', 'None')]
# Exam questions: Q1-Q3 are the three questions Jana asks in the intro (00:11-00:19), Q4-Q8 are questions she asks in episode 1
EXAM = [('Where do you find your first customer?', 'INTRO 00:11'), ('How do you find someone willing to invest in your idea?', 'INTRO 00:13'), ('Do you keep going when things aren\'t working?', 'INTRO 00:16'),
        ('When are we really ready to build something of our own?', 'EP 00:39'), ('How did you finance everything?', 'EP 16:37'), ('What are investors looking for?', 'EP 18:54'),
        ('What separates a startup that survives from one that fails?', 'EP 23:05'), ('Should we wait until it\'s not risky?', 'EP 36:57')]
# Micro-flashes (3-5 frames) and montage cutaways: muted interview moments, checked clean of episode graphics. (name, source in, cam)
FLASH = [('f1', 1044.70, 'guest'), ('f2', 1519.60, 'guest'), ('f3', 2064.90, 'host'), ('f4', 1464.00, 'guest'), ('f5', 997.60, 'host'), ('f6', 1825.00, 'guest'), ('f7', 1584.60, 'host'), ('f8', 1163.60, 'guest')]
FLASH_LEN = 1.2
# GENERATED-FOOTAGE SLOTS. Each renders a designed fallback until a clip path is set here; picture is cover-cropped and trimmed
# (or looped) to the slot's fixed window, so dropping a clip in needs no re-timing:  python3 src/v2/prep2.py slots && bash render2.sh all
SLOTS = {
 'hall':   None,   # (a) empty lecture hall at dusk, slow dolly          -> behind the two opening lines (0.0-4.3 s), darkened
 'chalk':  None,   # (b) chalk writing on a green board, macro           -> background of the five lesson cards
 'laptop': None,   # (c) student's hands on a laptop at night, code      -> inset window beside Jana on "learning how to build things"
 'exam':   None,   # (d) exam paper on a wooden desk, top-down, pen      -> the desk under the exam paper
 'street': None,   # (e) German city street, golden hour, shallow focus  -> two cuts of the closing montage + behind the end card (very soft)
}
