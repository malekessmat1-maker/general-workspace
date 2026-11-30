"""Film B "Hi. I'm Era." (Era speaks as a character). Voice: VoiceStudio Kokoro bf_emma (calm, precise, a little cheeky).
Music: "Getting it Done", Kevin MacLeod (incompetech.com), CC BY 4.0 (clean bloopy synths: the orb's own sound world)."""
MUSIC = '/home/user/tools/era-v2-work/music/Getting it Done.mp3'
BPM = 136.0; PHASE = 0.012
START = 1.776                 # bar line of the track's opening phrase; the film's first beat is at 0
SNAP = .5
EN = {'b4fr': 'Hello. I speak French, too.', 'b4es': 'And in Spanish, too.'}
PLAN = [('b0', 'at', 0.55), ('b1', 'after', .45), ('b2', 'after', .55), ('b2b', 'after', 1.6), ('b3', 'after', 1.6), ('b4', 'after', .9),
        ('b4fr', 'after', .25), ('b4es', 'after', .2), ('b5', 'after', .5), ('b6', 'after', 1.6), ('b7', 'after', 1.4), ('b8', 'after', .6)]
TAIL = 3.6
def music(gdb, lp, C, T):
    L = C['L']; gdb[:T(L['b1']['on'])] = -10; lp[:T(L['b1']['on'] - .05)] = 1     # "Hi": the room is quiet, the orb wakes
    gdb[T(L['b5']['on'] - .2):T(L['b5']['end'] + .3)] = -9                       # the clone moment: hushed
def sfx(P, S, Bx, C, filt, pitch):
    L = C['L']; on = lambda k: L[k]['on']; end = lambda k: L[k]['end']
    P('glass_ring', 0.1, -14, dur=1.6); P('riser_short', on('b1') - 1.0, -18, lead=False)
    P('impact_punch', on('b1'), -12, dur=.4); Bx.put(filt(S('keyboard_typing_long', dur=1.0), 'high', 300), on('b1') + .5, -14)
    P('impact_deep', on('b2') + .3, -8, dur=.9); P('whoosh_heavy', on('b2') + .1, -12, dur=.6)
    for i in range(4): P('camera_shutter', on('b2') + .45 + i * .1, -14 - i, (i - 1.5) * .3, dur=.25)
    P('whoosh_fast', on('b2b') - .1, -10, dur=.5); P('impact_punch', on('b2b') + .5, -12, dur=.4)
    P('whoosh_fast', on('b3') + .9, -10, dur=.5); P('box_lid_set_down', on('b3') + 1.5, -10, dur=.4)
    for i in range(3): P('impact_punch', on('b3') + 2.1 + i * .45, -14, dur=.3)
    P('success_sting', end('b3') + .05, -14, dur=.7)
    for k in ['b4', 'b4fr', 'b4es']: P('whoosh_fast', on(k) - .12, -12, dur=.4); P('card_flip', on(k), -16, dur=.3)
    P('heartbeat', on('b5') + .1, -20, dur=1.8); P('glass_ring', end('b5') + .1, -18, dur=1.0)
    Bx.put(filt(S('tape_rewind', dur=1.2), 'high', 600), on('b6') + .2, -20)
    for i in range(5): P('whoosh_fast', on('b6') + 1.5 + i * .08, -15, (i - 2) * .3, dur=.35)
    P('impact_punch', on('b6') + 2.0, -12, dur=.35)
    t = on('b7'); k = 0
    while t < end('b7') - .6: P('camera_shutter' if k % 2 else 'whoosh_fast', t, -18, .3 if k % 2 else -.3, dur=.22); t += C['BEAT'] * .5; k += 1
    P('gameshow_ding', end('b7') - .35, -14, dur=.8)
    P('whoosh_heavy', on('b8') - .2, -12, dur=.7); P('notification_chime', on('b8') + 1.4, -16, dur=.7)
    j = end('b8') + .25; P('mouse_click', j, -9, dur=.15); P('message_send', j + .05, -15, dur=.6)
