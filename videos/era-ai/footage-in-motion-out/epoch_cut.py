"""The ETS timeline that cuts "Footage in. Motion out." — rendered by Epoch (`epoch render`).
Run with Epoch's environment:  uv run --project ../epoch python epoch_cut.py  ->  build/epoch/footage-in-motion-out.ets.json"""
import json, os, shutil, subprocess
from epoch.ets.models import (Asset, AudioMix, Canvas, Clip, Ducking, EffectInstance, Metadata, Point, Probe, Project,
                              TextAnimation, TextLayer, TextStyle, Track, Transform, TransitionInstance, Adjustment)
from epoch.ets.time import RTime
from epoch.ets.validate import validate
from epoch.motion.apply import TemplateRequest, apply_template
from epoch.motion.brand import Brand
import sys

HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
MEDIA = 'build/epoch/media'; os.makedirs(MEDIA, exist_ok=True)
FPS, HANDLE = 30, .5
s = lambda x: RTime(value=round(x * FPS), rate=FPS)
def probe(p): return Probe.model_validate(json.loads(subprocess.check_output(['uv', 'run', '--project', '../epoch', 'epoch', 'probe', os.path.abspath(p)], stderr=subprocess.DEVNULL)))

SCENES = json.load(open('build/scenes.json'))
NAMES = ['raw-take', 'footage-in', 'motion-out', 'look-text-behind', 'look-film-burn', 'look-neon-noir', 'look-impact-frame', 'look-speed-ramp',
         'look-callouts', 'look-data-viz', 'look-route-map', 'look-brand-dna', 'one-edit-every-format', 'stats', 'hype', 'stop-start', 'epoch', 'logo']
# transition OUT of each shot into the next (None = hard cut, kept for the drop)
X = [None, ('blur_transition', {'radius': 40}), ('zoom_in', {'amount': 1.3}), ('crossfade', {}), ('luma_wipe', {'softness': .35}),
     ('blur_transition', {'radius': 50}), ('zoom_in', {'amount': 1.25}), ('blur_transition', {'radius': 40}), ('crossfade', {}),
     ('push', {'direction': 'left'}), ('crossfade', {}), ('blur_transition', {'radius': 50}), ('dip_to_color', {'color': '#0D0D0B'}),
     ('zoom_in', {'amount': 1.2}), ('blur_transition', {'radius': 60}), ('crossfade', {}), ('dip_to_color', {'color': '#0D0D0B'}), None]

def fx(n, st=None, d=None, **p): return EffectInstance(name=n, params=p, start=s(st) if st is not None else None, duration=s(d) if d is not None else None)
BEAT = .5
FX = {  # Epoch registry effects, timed relative to each shot
    'footage-in': [fx('shake', 0, .45, intensity=.012, frequency_hz=9, seed=3), fx('glow', radius=24, strength=.35, threshold=.75)],
    'motion-out': [fx('smooth_zoom', start_scale=1.0, end_scale=1.06)],
    'look-film-burn': [fx('light_leak', intensity=.35, hue_deg=25)],
    'look-neon-noir': [fx('glow', radius=30, strength=.6, threshold=.55)],
    'look-impact-frame': [fx('zoom_punch', k * BEAT, .3, amount=1.06, attack_ms=60, release_ms=220) for k in range(4)],
    'look-speed-ramp': [fx('zoom_punch', .5, 1.0, amount=1.05, attack_ms=90, release_ms=600)],
    'hype': [fx('zoom_punch', k * .25, .2, amount=1.04, attack_ms=40, release_ms=150) for k in range(7)],
    'stop-start': [fx('shake', 0, .5, intensity=.01, frequency_hz=8, seed=5)],
}
assets, clips = [], []
for i, ((a, b), name) in enumerate(zip(SCENES, NAMES)):
    src = f'build/shots/shot{i:02d}.mp4'; dst = f'{MEDIA}/{name}.mp4'; shutil.copyfile(src, dst)
    assets.append(Asset(id=name, kind='video', uri=f'local://{name}.mp4', probe=probe(dst), name=name.replace('-', ' ')))
    hin = 0 if i == 0 else HANDLE
    tr = X[i]
    clips.append(Clip(id=f'shot-{i:02d}', name=name, timeline_start=s(a), asset_ref=name, source_in=s(hin), source_out=s(hin + b - a),
                      transition_out=TransitionInstance(name=tr[0], duration=s(.5), params=tr[1]) if tr else None,
                      effects=FX.get(name, [])))
shutil.copyfile('build/score54.wav', f'{MEDIA}/score.wav')
assets.append(Asset(id='score', kind='audio', uri='local://score.wav', probe=probe(f'{MEDIA}/score.wav'), name='Footage in. Motion out. (score)',
                    license='Original, synthesised for this film'))
DUR = SCENES[-1][1]
tracks = [
    Track(id='picture', kind='video', z_index=0, name='Picture', items=clips),
    Track(id='finish', kind='adjustment', z_index=5, name='Finish', items=[Adjustment(id='grade', timeline_start=s(0), duration=s(DUR),
          effects=[EffectInstance(name='film_grain', params={'amount': .025, 'size': 1.3, 'seed': 7}), EffectInstance(name='vignette', params={'amount': .12, 'softness': .8})])]),
    Track(id='titles', kind='text', z_index=10, name='Titles', items=[TextLayer(
        id='credit', timeline_start=s(DUR - 3.1), duration=s(3.1), text='VIVI 2.0  ·  EDITED BY EPOCH',
        transform=Transform(position=Point(x=960, y=990)),
        style=TextStyle(font_family='JetBrains Mono', font_size=19, font_weight=500, color='#F3F0E88C', letter_spacing=.35),
        animation_in=TextAnimation(preset='blur_in', unit='character', duration=s(.5), stagger=s(1 / 30)))]),
    Track(id='music', kind='music', z_index=-1, name='Score', items=[Clip(id='score-clip', timeline_start=s(0), asset_ref='score', source_in=s(0), source_out=s(DUR))]),
]
p = Project(id='era-footage-in-motion-out', title='Footage in. Motion out.', canvas=Canvas(width=1920, height=1080, fps={'num': 30, 'den': 1}, background='#0D0D0B'),
            duration=s(DUR), metadata=Metadata(created_by='user', language='en'), assets=assets, tracks=tracks,
            audio=AudioMix(loudness_lufs=-14, true_peak_dbtp=-1, ducking=Ducking(enabled=False)))
BRAND = Brand(primary='#FF5A1F', secondary='#0D0D0B', accent='#F3F0E8', text='#F3F0E8', text_on_light='#0D0D0B',
              font_family='Space Grotesk Light', body_font='JetBrains Mono', roundness=.6)
TPL = [  # Epoch motion pack v1 (ADR-0025) on top of the footage
    dict(template='progress_bar_top', params={'label': ''}, start=10.0, duration=18.0, id='looksbar'),
    dict(template='look_warm_film', params={'intensity': .55, 'grain': .08}, start=12.0, duration=2.0, id='lookfilm'),
    dict(template='look_cairo_night', params={'intensity': .45}, start=14.0, duration=2.0, id='looknight'),
    dict(template='look_punchy_social', params={'intensity': .4}, start=18.0, duration=2.0, id='lookpunch'),
    dict(template='look_golden_hour_mena', params={'intensity': .35}, start=28.0, duration=6.0, id='lookgold'),
    dict(template='label_tag', params={'text': 'EDITED BY EPOCH', 'emoji': '✦'}, start=44.6, duration=3.2, id='tag'),
    dict(template='cta_link', params={'text': 'eraaistudio.vercel.app', 'emoji': '↗'}, start=50.8, duration=3.0, id='cta'),
]
for t in TPL:
    try:
        p, ops, info = apply_template(p, TemplateRequest(brand=BRAND, **t)); print('template', t['template'], '->', len(ops), 'ops')
    except Exception as e:
        print('template', t['template'], 'FAILED', e, file=sys.stderr)
rep = validate(p); errs = [i for i in rep.issues if i.severity == 'error']; print('validation:', errs or 'OK', [i.message for i in rep.issues if i.severity != 'error'][:5])
open('build/epoch/footage-in-motion-out.ets.json', 'w').write(p.model_dump_json(by_alias=True, exclude_none=True, indent=1))
print('tracks', len(p.tracks), 'video clips', len(clips), 'transitions', sum(1 for c in clips if c.transition_out))
