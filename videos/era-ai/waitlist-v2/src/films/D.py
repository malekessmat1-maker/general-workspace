"""Film D "Pick anything." (the viewer's challenge, a live magic trick). Host: VoiceStudio Kokoro af_bella (confident, playful).
Music: "Mesmerizing Galaxy", Kevin MacLeod (incompetech.com), CC BY 4.0 (loop version)."""
MUSIC = '/home/user/tools/era-v2-work/music/Mesmerizing Galaxy Loop.mp3'
BPM = 123.05; PHASE = 0.36
START = 0.36
SNAP = .5
EN = {'d5es': 'In any language.', 'd5fr': 'And in French, too.'}
PLAN = [('d0', 'at', 0.5), ('d1', 'after', .7), ('d2', 'after', .8), ('d2b', 'after', 1.4), ('d3', 'after', 2.4), ('d4', 'after', 1.5),
        ('d5', 'after', 1.6), ('d5es', 'after', .2), ('d5fr', 'after', .2), ('d6', 'after', 1.0), ('d7', 'after', 1.6), ('d8', 'after', 1.6), ('d9', 'after', .8)]
TAIL = 4.5
def music(gdb, lp, C, T):
    L = C['L']; gdb[:T(L['d2']['on'])] = -8; lp[:T(L['d2']['on'] - .05)] = 1     # the hush before the reveal
    gdb[T(L['d8']['on'] - .3):T(L['d8']['end'] + .2)] = -14
def sfx(P, S, Bx, C, filt, pitch):
    L = C['L']; on = lambda k: L[k]['on']; end = lambda k: L[k]['end']
    P('riser_long', 0.0, -20, lead=False, dur=on('d2'))
    P('heartbeat', on('d1') - .2, -18, dur=2.0)
    for i in range(3): P('card_flip', on('d2') + i * .75, -10, (i - 1) * .4, dur=.3)
    P('card_flip', on('d1') + 1.1, -10, dur=.3); P('glass_ring', on('d1') + 1.15, -18, dur=1.0)
    P('impact_deep', on('d2'), -10, dur=.8); P('audience_ooh', end('d2') + .05, -18, dur=1.4)
    P('whoosh_heavy', on('d2b') - .1, -12, dur=.6)
    w = [x for x in C['CAPS'] if x['id'] == 'd3'][0]['words']; sn = [x['show'] for x in w if 'snap' in x['w'].lower()]
    if sn: P('stamp', sn[0] - .06, -8, dur=.4); P('whoosh_fast', sn[0] - .1, -10, dur=.4)
    P('success_sting', end('d3') + .1, -15, dur=.7)
    Bx.put(filt(S('keyboard_typing_long', dur=.7), 'high', 300), on('d4') + .3, -15)
    for k in ['d5', 'd5es', 'd5fr']: P('whoosh_fast', on(k) - .12, -12, dur=.4); P('card_flip', on(k), -16, dur=.3)
    for i in range(5): P('card_flip', on('d6') + 1.4 + i * .08, -14, (i - 2) * .3, dur=.3)
    P('audience_applause', end('d6') + .1, -20, dur=1.2)
    t = on('d7'); k = 0
    while t < end('d7') + .5: P('camera_shutter' if k % 2 else 'whoosh_fast', t, -18, .3 if k % 2 else -.3, dur=.22); t += C['BEAT'] * .5; k += 1
    P('impact_deep', on('d8') + .1, -8, dur=1.0); P('braam', on('d8') + .1, -14, dur=1.4)
    P('whoosh_heavy', on('d9') - .2, -12, dur=.7); P('notification_chime', on('d9') + 1.0, -16, dur=.7)
    j = end('d9') + .25; P('mouse_click', j, -9, dur=.15); P('message_send', j + .05, -15, dur=.6)
