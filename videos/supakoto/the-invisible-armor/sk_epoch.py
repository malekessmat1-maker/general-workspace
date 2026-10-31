"""SupaKoto "The Invisible Armor": the ETS timeline Epoch renders. Run with Epoch's environment:
uv run --project ../epoch python sk_epoch.py  ->  build/epoch/supakoto.ets.json"""
import json, os, shutil, subprocess, sys
from epoch.ets.models import (Adjustment, Asset, AudioMix, Canvas, Clip, Ducking, EffectInstance, Metadata, Point, Probe, Project,
                              TextAnimation, TextLayer, TextStyle, Track, Transform, TransitionInstance)
from epoch.ets.time import RTime
from epoch.ets.validate import validate
from epoch.motion.apply import TemplateRequest, apply_template
from epoch.motion.brand import Brand

HERE = os.path.dirname(os.path.abspath(__file__)); os.chdir(HERE)
MEDIA = 'build/epoch/media'; os.makedirs(MEDIA, exist_ok=True)
FPS, HANDLE, BEAT = 30, .5, .625
s = lambda x: RTime(value=round(x * FPS), rate=FPS)
def probe(p): return Probe.model_validate(json.loads(subprocess.check_output(['uv', 'run', '--project', '../epoch', 'epoch', 'probe', os.path.abspath(p)], stderr=subprocess.DEVNULL)))
def fx(n, st=None, d=None, **p): return EffectInstance(name=n, params=p, start=s(st) if st is not None else None, duration=s(d) if d is not None else None)

SCENES = json.load(open('build/scenes.json'))
NAMES = ['ink', 'paint', 'road', 'shield', 'self-healing', 'hydrophobic', 'layers', 'lineup', 'trust', 'hanko']
X = [('zoom_in', {'amount': 1.25}), ('blur_transition', {'radius': 40}), ('luma_wipe', {'softness': .3}), ('crossfade', {}),
     ('blur_transition', {'radius': 50}), ('dip_to_color', {'color': '#0B0B0C'}), ('crossfade', {}), ('blur_transition', {'radius': 40}),
     ('dip_to_color', {'color': '#0B0B0C'}), None]
HITS = [.35 + i * BEAT * .5 + (BEAT if i > 3 else 0) for i in range(8)]          # stone-chip impacts, relative to the road shot
FX = {
    'paint': [fx('shake', 0, .5, intensity=.008, frequency_hz=8, seed=2)],
    'road': [fx('zoom_punch', h, .25, amount=1.035, attack_ms=40, release_ms=180) for h in HITS],
    'shield': [fx('glow', radius=18, strength=.3, threshold=.8)],
    'hanko': [fx('shake', .55, .5, intensity=.007, frequency_hz=10, seed=4)],
}
assets, clips = [], []
for i, ((a, b), name) in enumerate(zip(SCENES, NAMES)):
    dst = f'{MEDIA}/{name}.mp4'; shutil.copyfile(f'build/shots/shot{i:02d}.mp4', dst)
    assets.append(Asset(id=name, kind='video', uri=f'local://{name}.mp4', probe=probe(dst)))
    hin = 0 if i == 0 else HANDLE
    clips.append(Clip(id=f'shot-{i:02d}', name=name, timeline_start=s(a), asset_ref=name, source_in=s(hin), source_out=s(hin + b - a),
                      transition_out=TransitionInstance(name=X[i][0], duration=s(.5), params=X[i][1]) if X[i] else None, effects=FX.get(name, [])))
shutil.copyfile('build/audio.wav', f'{MEDIA}/score.wav')
assets.append(Asset(id='score', kind='audio', uri='local://score.wav', probe=probe(f'{MEDIA}/score.wav'), license='Original, synthesised for this film'))
DUR = SCENES[-1][1]; END = SCENES[-1][0]
ar = 'الوكيل الحصري لأفلام الحماية اليابانية في مصر والإمارات'      # supakoto.com/contact: "exclusive agent in Egypt & UAE for Japanese protection films"
titles = [
    TextLayer(id='arabic', timeline_start=s(END + 2.3), duration=s(DUR - END - 2.3), text=ar, language='ar', direction='rtl',
              transform=Transform(position=Point(x=960, y=845)),
              style=TextStyle(font_family='Cairo', font_size=40, font_weight=600, color='#C9A35A'),
              animation_in=TextAnimation(preset='blur_in', unit='word', duration=s(.5), stagger=s(.08))),
    TextLayer(id='url', timeline_start=s(END + 2.9), duration=s(DUR - END - 2.9), text='supakoto.com',
              transform=Transform(position=Point(x=960, y=925)),
              style=TextStyle(font_family='Zen Kaku Gothic New', font_size=36, font_weight=700, color='#F4F1EA', letter_spacing=.12),
              animation_in=TextAnimation(preset='mask_rise', unit='character', duration=s(.5), stagger=s(1 / 30))),
    TextLayer(id='contact', timeline_start=s(END + 3.4), duration=s(DUR - END - 3.4), text='WHATSAPP +20 110 340 2446   ·   @SUPAKOTOOFFICIAL',
              transform=Transform(position=Point(x=960, y=1000)),
              style=TextStyle(font_family='JetBrains Mono', font_size=19, font_weight=500, color='#F4F1EA99', letter_spacing=.25),
              animation_in=TextAnimation(preset='fade', unit='line', duration=s(.6))),
]
tracks = [
    Track(id='picture', kind='video', z_index=0, name='Picture', items=clips),
    Track(id='finish', kind='adjustment', z_index=5, name='Finish', items=[Adjustment(id='grade', timeline_start=s(0), duration=s(DUR),
          effects=[fx('film_grain', amount=.02, size=1.2, seed=11), fx('vignette', amount=.1, softness=.8)])]),
    Track(id='titles', kind='text', z_index=10, name='Titles', allow_overlap=True, items=titles),
    Track(id='music', kind='music', z_index=-1, name='Score', items=[Clip(id='score-clip', timeline_start=s(0), asset_ref='score', source_in=s(0), source_out=s(DUR))]),
]
p = Project(id='supakoto-invisible-armor', title='SupaKoto — The Invisible Armor', canvas=Canvas(width=1920, height=1080, fps={'num': 30, 'den': 1}, background='#0B0B0C'),
            duration=s(DUR), metadata=Metadata(created_by='user', language='en'), assets=assets, tracks=tracks,
            audio=AudioMix(loudness_lufs=-14, true_peak_dbtp=-1, ducking=Ducking(enabled=False)))
BRAND = Brand(primary='#C8102E', secondary='#0B0B0C', accent='#C9A35A', text='#F4F1EA', text_on_light='#0B0B0C',
              font_family='Shippori Mincho', body_font='Zen Kaku Gothic New', arabic_font='Cairo', roundness=.3)
TPL = [
    dict(template='look_bleach_bypass', params={'intensity': .3}, start=10.0, duration=5.0, id='lookroad'),
    dict(template='callout_pointer', params={'text': '15 μm self-healing coat', 'x': .5, 'y': .42}, start=21.2, duration=3.2, id='heal'),
    dict(template='lower_third_minimal', params={'title': 'TAKAI STEEL PLUS', 'subtitle': '270 μm  ·  TPU 240 μm  ·  gloss 96.2'}, start=31.2, duration=3.6, id='tier'),
]
for t in TPL:
    try: p, ops, info = apply_template(p, TemplateRequest(brand=BRAND, **t)); print('template', t['template'], '->', len(ops), 'ops')
    except Exception as e: print('template', t['template'], 'FAILED', e, file=sys.stderr)
rep = validate(p); errs = [i for i in rep.issues if i.severity == 'error']; print('validation:', errs or 'OK')
open('build/epoch/supakoto.ets.json', 'w').write(p.model_dump_json(by_alias=True, exclude_none=True, indent=1))
print('tracks', len(p.tracks), 'clips', len(clips), 'transitions', sum(1 for c in clips if c.transition_out))
