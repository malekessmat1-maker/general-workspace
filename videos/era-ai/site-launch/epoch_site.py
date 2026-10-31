"""era AI launch film, narrated edition (62 s): the ETS timeline Epoch renders.
uv run --project ../epoch python epoch_launch.py -> build/epoch/site-launch.ets.json"""
import json, os, shutil, subprocess, sys
from epoch.ets.models import (Adjustment, Asset, AudioMix, AudioSettings, Canvas, CaptionGrouping, Captions, Clip, Ducking, EffectInstance, Metadata,
                              Point, Probe, Project, TextAnimation, TextLayer, TextStyle, Track, Transform, TransitionInstance, Word)
from epoch.ets.time import RTime
from epoch.ets.validate import validate
from epoch.motion.apply import TemplateRequest, apply_template
from epoch.motion.brand import Brand
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
MEDIA = 'build/epoch/media'; os.makedirs(MEDIA, exist_ok=True)
FPS = 30; s = lambda x: RTime(value=round(x * FPS), rate=FPS); ms = lambda x: RTime(value=round(x * 1000), rate=1000)
def probe(p): return Probe.model_validate(json.loads(subprocess.check_output(['uv', 'run', '--project', '../epoch', 'epoch', 'probe', os.path.abspath(p)], stderr=subprocess.DEVNULL)))
def fx(n, st=None, d=None, **p): return EffectInstance(name=n, params=p, start=s(st) if st is not None else None, duration=s(d) if d is not None else None)
assets = {}
def asset(aid, src, kind='video', **kw):
    dst = f'{MEDIA}/{aid}{os.path.splitext(src)[1]}'; shutil.copyfile(src, dst)
    assets[aid] = Asset(id=aid, kind=kind, uri=f'local://{os.path.basename(dst)}', probe=probe(dst), **kw); return aid
SB = json.load(open('build/scenes.json'))
NAMES = ['is-live', 'hero', 'describe-it', 'blueprint', 'numbers', 'style-test', 'developers', 'pricing', 'logo']
TRN = [('zoom_in', {'amount': 1.25}), ('blur_transition', {'radius': 40}), ('crossfade', {}), ('blur_transition', {'radius': 50}), ('luma_wipe', {'softness': .3}),
       ('blur_transition', {'radius': 40}), ('crossfade', {}), ('dip_to_color', {'color': '#0D0D0B'}), None]
FX = {'is-live': [fx('glow', 1.4, 1.6, radius=30, strength=.5, threshold=.6)], 'hero': [fx('smooth_zoom', start_scale=1.0, end_scale=1.05)],
      'numbers': [fx('zoom_punch', k, .4, amount=1.03, attack_ms=80, release_ms=300) for k in (.15, 1.7, 3.25)], 'logo': [fx('glow', radius=24, strength=.35, threshold=.75)]}
clips = []
for i, ((a, b), name) in enumerate(zip(SB, NAMES)):
    asset(name, f'build/shots/shot{i:02d}.mp4'); hin = 0 if i == 0 else .5; tr = TRN[i]
    clips.append(Clip(id='clip-' + name, timeline_start=s(a), asset_ref=name, source_in=s(hin), source_out=s(hin + b - a),
                      transition_out=TransitionInstance(name=tr[0], duration=s(.5), params=tr[1]) if tr else None, effects=FX.get(name, [])))
DUR = 40.0
asset('music', 'build/stem_music.wav', 'audio'); asset('sfx', 'build/stem_fx.wav', 'audio'); asset('voice', '/home/user/launch/vo/site_vo.wav', 'audio')
mus = [Clip(id='score', timeline_start=s(0), asset_ref='music', source_in=s(0), source_out=s(DUR))]
sfx = [Clip(id='sound', timeline_start=s(0), asset_ref='sfx', source_in=s(0), source_out=s(DUR))]
vo = [Clip(id='narration', timeline_start=s(0), asset_ref='voice', source_in=s(0), source_out=s(DUR))]
# captions: Epoch's own ASR (faster-whisper large-v3-turbo) word timings, spelling restored to the script
FIX = {'ERA': 'Era', 'colors': 'colours', 'color': 'colour', 'Studio': 'studio'}
raw = [w for w in json.load(open('/home/user/launch/vo/site_words.json')) if not (w['start'] < 2.9 or 33.1 < w['start'] < 35.5)]; words = []  # those lines are already on screen
for w in raw:
    t = w['text'].strip()
    if not t: continue
    if t.startswith('-') and words: words[-1] = Word(text=words[-1].text + t, start=words[-1].start, end=ms(w['end'])); continue
    core = t.strip('.,?!'); t = t.replace(core, FIX.get(core, core))
    words.append(Word(text=t, start=ms(w['start']), end=ms(max(w['end'], w['start'] + .05)), confidence=w.get('p')))
caps = Captions(id='captions', timeline_start=words[0].start, words=words, preset='word_rise',
                style=TextStyle(font_family='Space Grotesk Light', font_size=44, font_weight=500, color='#F3F0E8', shadow_color='#000000B3', shadow_blur=18),
                highlight_color='#FF5A1F', grouping=CaptionGrouping(max_words_per_group=5, max_lines=1, max_chars_per_line=34), position_y=.905, language='en')
credit = TextLayer(id='credit', timeline_start=s(DUR - 2.6), duration=s(2.6), text='eraaistudio.vercel.app  ·  EDITED BY EPOCH', transform=Transform(position=Point(x=960, y=1000)),
                   style=TextStyle(font_family='JetBrains Mono', font_size=17, font_weight=500, color='#F3F0E873', letter_spacing=.35),
                   animation_in=TextAnimation(preset='blur_in', unit='character', duration=s(.5), stagger=s(1 / 30)))
tracks = [Track(id='picture', kind='video', z_index=0, name='Picture', items=clips),
          Track(id='finish', kind='adjustment', z_index=5, name='Finish', items=[Adjustment(id='grade', timeline_start=s(0), duration=s(DUR), effects=[fx('film_grain', amount=.02, size=1.3, seed=7), fx('vignette', amount=.1, softness=.8)])]),
          Track(id='captions-track', kind='captions', z_index=20, name='Captions', items=[caps]),
          Track(id='titles', kind='text', z_index=21, name='Titles', items=[credit]),
          Track(id='voice-track', kind='voice', z_index=-1, name='Narration', items=vo),
          Track(id='music-track', kind='music', z_index=-2, name='Score', items=mus),
          Track(id='sfx-track', kind='sfx', z_index=-3, name='Sound design', items=sfx)]
p = Project(id='era-site-launch', title='era AI — The studio is live', canvas=Canvas(width=1920, height=1080, fps={'num': 30, 'den': 1}, background='#0D0D0B'),
            duration=s(DUR), metadata=Metadata(created_by='user', language='en'), assets=list(assets.values()), tracks=tracks,
            audio=AudioMix(loudness_lufs=-14, true_peak_dbtp=-1, ducking=Ducking(enabled=True, duck_track_kinds=['music'], trigger_track_kinds=['voice'], reduction_db=-8, attack_ms=60, release_ms=450)))
BRAND = Brand(primary='#FF5A1F', secondary='#0D0D0B', accent='#F3F0E8', text='#F3F0E8', text_on_light='#0D0D0B', font_family='Space Grotesk Light', body_font='JetBrains Mono', roundness=.6)
TPL = [dict(template='label_tag', params={'text': 'NOW LIVE', 'emoji': '●'}, start=3.4, duration=4.2, id='live'),
       dict(template='look_warm_film', params={'intensity': .25}, start=3.0, duration=5.0, id='warmhero')]
for t in TPL:
    try: p, ops, info = apply_template(p, TemplateRequest(brand=BRAND, **t))
    except Exception as e: print('template', t['template'], 'FAILED', e, file=sys.stderr)
rep = validate(p); errs = [i for i in rep.issues if i.severity == 'error']; print('validation:', errs or 'OK')
open('build/epoch/site-launch.ets.json', 'w').write(p.model_dump_json(by_alias=True, exclude_none=True, indent=1))
print('tracks', len(p.tracks), 'video clips', len(clips), 'transitions', sum(1 for c in clips if c.transition_out), 'caption words', len(words))
