"""era AI launch film, narrated edition (62 s): the ETS timeline Epoch renders.
uv run --project ../epoch python epoch_launch.py -> build/epoch5/era-launch.ets.json"""
import json, os, shutil, subprocess, sys
from epoch.ets.models import (Adjustment, Asset, AudioMix, AudioSettings, Canvas, CaptionGrouping, Captions, Clip, Ducking, EffectInstance, Metadata,
                              Point, Probe, Project, TextAnimation, TextLayer, TextStyle, Track, Transform, TransitionInstance, Word)
from epoch.ets.time import RTime
from epoch.ets.validate import validate
from epoch.motion.apply import TemplateRequest, apply_template
from epoch.motion.brand import Brand
HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
MEDIA = 'build/epoch5/media'; os.makedirs(MEDIA, exist_ok=True)
FPS = 30; s = lambda x: RTime(value=round(x * FPS), rate=FPS); ms = lambda x: RTime(value=round(x * 1000), rate=1000)
def probe(p): return Probe.model_validate(json.loads(subprocess.check_output(['uv', 'run', '--project', '../epoch', 'epoch', 'probe', os.path.abspath(p)], stderr=subprocess.DEVNULL)))
def fx(n, st=None, d=None, **p): return EffectInstance(name=n, params=p, start=s(st) if st is not None else None, duration=s(d) if d is not None else None)
assets = {}
def asset(aid, src, kind='video', **kw):
    dst = f'{MEDIA}/{aid}{os.path.splitext(src)[1]}'; shutil.copyfile(src, dst)
    assets[aid] = Asset(id=aid, kind=kind, uri=f'local://{os.path.basename(dst)}', probe=probe(dst), **kw); return aid
# (name, file, timeline start, duration, handle-in)
OLD = 'build/shots/shot{:02d}.mp4'
SHOTS = [('raw-take', OLD.format(0), 0, 6, 0), ('footage-in', OLD.format(1), 6, 2, .5), ('motion-out', OLD.format(2), 8, 2, .5)]
LOOKS = ['text-behind', 'film-burn', 'neon-noir', 'impact-frame', 'speed-ramp', 'callouts', 'data-viz', 'route-map', 'brand-dna']
SHOTS += [(f'look-{n}', OLD.format(3 + i), 10 + 2 * i, 2, .5) for i, n in enumerate(LOOKS)]
SHOTS += [('every-format', OLD.format(12), 28, 6, .5), ('the-studio', 'build/shots/v5_product.mp4', 34, 8, .5), ('the-numbers', 'build/shots/v5_stats.mp4', 42, 4, .5),
          ('hype', OLD.format(14), 46, 2, .5), ('stop-start', OLD.format(15), 48, 4, .5), ('epoch', 'build/shots/v5_epoch.mp4', 52, 4, .5), ('logo', OLD.format(17), 56, 6, .5)]
X = {'raw-take': None, 'footage-in': ('blur_transition', {'radius': 40}), 'motion-out': ('zoom_in', {'amount': 1.3}), 'look-text-behind': ('crossfade', {}),
     'look-film-burn': ('luma_wipe', {'softness': .35}), 'look-neon-noir': ('blur_transition', {'radius': 50}), 'look-impact-frame': ('zoom_in', {'amount': 1.25}),
     'look-speed-ramp': ('blur_transition', {'radius': 40}), 'look-callouts': ('crossfade', {}), 'look-data-viz': ('push', {'direction': 'left'}),
     'look-route-map': ('crossfade', {}), 'look-brand-dna': ('blur_transition', {'radius': 50}), 'every-format': ('blur_transition', {'radius': 60}),
     'the-studio': ('dip_to_color', {'color': '#0D0D0B'}), 'the-numbers': ('zoom_in', {'amount': 1.2}), 'hype': ('blur_transition', {'radius': 60}),
     'stop-start': ('crossfade', {}), 'epoch': ('dip_to_color', {'color': '#0D0D0B'}), 'logo': None}
BEAT = .5
FX = {'footage-in': [fx('shake', 0, .45, intensity=.012, frequency_hz=9, seed=3), fx('glow', radius=24, strength=.35, threshold=.75)],
      'motion-out': [fx('smooth_zoom', start_scale=1.0, end_scale=1.06)], 'look-film-burn': [fx('light_leak', intensity=.35, hue_deg=25)],
      'look-neon-noir': [fx('glow', radius=30, strength=.6, threshold=.55)], 'look-impact-frame': [fx('zoom_punch', k * BEAT, .3, amount=1.06, attack_ms=60, release_ms=220) for k in range(4)],
      'look-speed-ramp': [fx('zoom_punch', .5, 1.0, amount=1.05, attack_ms=90, release_ms=600)], 'the-studio': [fx('smooth_zoom', start_scale=1.0, end_scale=1.04)],
      'hype': [fx('zoom_punch', k * .25, .2, amount=1.04, attack_ms=40, release_ms=150) for k in range(7)], 'stop-start': [fx('shake', 0, .5, intensity=.01, frequency_hz=8, seed=5)]}
clips = []
for name, src, st, d, hin in SHOTS:
    asset(name, src); tr = X[name]
    clips.append(Clip(id='clip-' + name, timeline_start=s(st), asset_ref=name, source_in=s(hin), source_out=s(hin + d),
                      transition_out=TransitionInstance(name=tr[0], duration=s(.5), params=tr[1]) if tr else None, effects=FX.get(name, [])))
DUR = 62.0
# audio: the score re-cut around the new chapter on bar lines, the product chapter's own sfx, the narration
asset('music', 'build/stem_music.wav', 'audio'); asset('sfx', 'build/stem_fx.wav', 'audio'); asset('studio-sfx', 'build/product_fx.wav', 'audio'); asset('voice', '/home/user/launch/vo/era_vo.wav', 'audio')
fade = AudioSettings(fade_in=ms(.03), fade_out=ms(.06))
mus = [Clip(id='score-a', timeline_start=s(0), asset_ref='music', source_in=s(0), source_out=s(34), audio=fade),
       Clip(id='score-b', timeline_start=s(34), asset_ref='music', source_in=s(10), source_out=s(18), audio=fade),
       Clip(id='score-c', timeline_start=s(42), asset_ref='music', source_in=s(34), source_out=s(54), audio=fade)]
sfx = [Clip(id='sfx-a', timeline_start=s(0), asset_ref='sfx', source_in=s(0), source_out=s(34), audio=fade),
       Clip(id='sfx-b', timeline_start=s(34), asset_ref='studio-sfx', source_in=s(0), source_out=s(8), audio=fade),
       Clip(id='sfx-c', timeline_start=s(42), asset_ref='sfx', source_in=s(34), source_out=s(54), audio=fade)]
vo = [Clip(id='narration', timeline_start=s(0), asset_ref='voice', source_in=s(0), source_out=s(DUR))]
# captions: Epoch's own ASR (faster-whisper large-v3-turbo) word timings, spelling restored to the script
FIX = {'ERA': 'Era', 'colors': 'colours'}
raw = json.load(open('/home/user/launch/vo/era_words.json')); words = []
for w in raw:
    t = w['text'].strip()
    if not t: continue
    if t.startswith('-') and words: words[-1] = Word(text=words[-1].text + t, start=words[-1].start, end=ms(w['end'])); continue
    core = t.strip('.,?!'); t = t.replace(core, FIX.get(core, core))
    words.append(Word(text=t, start=ms(w['start']), end=ms(max(w['end'], w['start'] + .05)), confidence=w.get('p')))
caps = Captions(id='captions', timeline_start=words[0].start, words=words, preset='word_rise',
                style=TextStyle(font_family='Space Grotesk Light', font_size=44, font_weight=500, color='#F3F0E8', shadow_color='#000000B3', shadow_blur=18),
                highlight_color='#FF5A1F', grouping=CaptionGrouping(max_words_per_group=5, max_lines=1, max_chars_per_line=34), position_y=.905, language='en')
credit = TextLayer(id='credit', timeline_start=s(DUR - 3.1), duration=s(3.1), text='VIVI 2.0  ·  EDITED BY EPOCH', transform=Transform(position=Point(x=960, y=1040)),
                   style=TextStyle(font_family='JetBrains Mono', font_size=17, font_weight=500, color='#F3F0E873', letter_spacing=.35),
                   animation_in=TextAnimation(preset='blur_in', unit='character', duration=s(.5), stagger=s(1 / 30)))
tracks = [Track(id='picture', kind='video', z_index=0, name='Picture', items=clips),
          Track(id='finish', kind='adjustment', z_index=5, name='Finish', items=[Adjustment(id='grade', timeline_start=s(0), duration=s(DUR), effects=[fx('film_grain', amount=.02, size=1.3, seed=7), fx('vignette', amount=.1, softness=.8)])]),
          Track(id='captions-track', kind='captions', z_index=20, name='Captions', items=[caps]),
          Track(id='titles', kind='text', z_index=21, name='Titles', items=[credit]),
          Track(id='voice-track', kind='voice', z_index=-1, name='Narration', items=vo),
          Track(id='music-track', kind='music', z_index=-2, name='Score', items=mus),
          Track(id='sfx-track', kind='sfx', z_index=-3, name='Sound design', items=sfx)]
p = Project(id='era-launch-narrated', title='era AI — Footage in. Motion out. (launch film)', canvas=Canvas(width=1920, height=1080, fps={'num': 30, 'den': 1}, background='#0D0D0B'),
            duration=s(DUR), metadata=Metadata(created_by='user', language='en'), assets=list(assets.values()), tracks=tracks,
            audio=AudioMix(loudness_lufs=-14, true_peak_dbtp=-1, ducking=Ducking(enabled=True, duck_track_kinds=['music'], trigger_track_kinds=['voice'], reduction_db=-8, attack_ms=60, release_ms=450)))
BRAND = Brand(primary='#FF5A1F', secondary='#0D0D0B', accent='#F3F0E8', text='#F3F0E8', text_on_light='#0D0D0B', font_family='Space Grotesk Light', body_font='JetBrains Mono', roundness=.6)
TPL = [dict(template='progress_bar_top', params={'label': ''}, start=10.0, duration=18.0, id='looksbar'),
       dict(template='look_warm_film', params={'intensity': .55, 'grain': .08}, start=12.0, duration=2.0, id='lookfilm'),
       dict(template='look_cairo_night', params={'intensity': .45}, start=14.0, duration=2.0, id='looknight'),
       dict(template='look_punchy_social', params={'intensity': .4}, start=18.0, duration=2.0, id='lookpunch'),
       dict(template='look_golden_hour_mena', params={'intensity': .35}, start=28.0, duration=6.0, id='lookgold'),
       dict(template='label_tag', params={'text': 'EDITED BY EPOCH', 'emoji': '✦'}, start=52.6, duration=3.2, id='tag'),
       dict(template='cta_link', params={'text': 'eraaistudio.vercel.app', 'emoji': '↗'}, start=58.8, duration=3.0, id='cta')]
for t in TPL:
    try: p, ops, info = apply_template(p, TemplateRequest(brand=BRAND, **t))
    except Exception as e: print('template', t['template'], 'FAILED', e, file=sys.stderr)
rep = validate(p); errs = [i for i in rep.issues if i.severity == 'error']; print('validation:', errs or 'OK')
open('build/epoch5/era-launch.ets.json', 'w').write(p.model_dump_json(by_alias=True, exclude_none=True, indent=1))
print('tracks', len(p.tracks), 'video clips', len(clips), 'transitions', sum(1 for c in clips if c.transition_out), 'caption words', len(words))
