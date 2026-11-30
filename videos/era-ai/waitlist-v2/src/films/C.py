"""Film C "The Race" (old way vs Era, split screen). Commentator: VoiceStudio Kokoro bm_george, pushed fast.
Music: "Raving Energy", Kevin MacLeod (incompetech.com), CC BY 4.0."""
MUSIC = '/home/user/tools/era-v2-work/music/Raving Energy.mp3'
BPM = 123.05; PHASE = 0.116
START = 0.116 + 16 * 60 / 123.05       # from bar 5, so the film's first beat is a downbeat
SNAP = .5
EN = {'c5es': 'And now, in Spanish!', 'c5fr': 'And now, in French!'}
PLAN = [('c0', 'at', 1.25), ('c1', 'after', .5), ('c2', 'after', 1.1), ('c3', 'after', 1.1), ('c4', 'after', 1.1), ('c5', 'after', .6),
        ('c5es', 'after', .2), ('c5fr', 'after', .2), ('c6', 'after', 1.1), ('c7', 'after', 1.1), ('c8', 'after', 1.5)]
TAIL = 4.5
MARGIN = 10.5
def music(gdb, lp, C, T):
    L = C['L']; gdb[:T(L['c0']['on'])] = -12; lp[:T(L['c0']['on'] + .2)] = 1      # the crowd hush before the gun
def sfx(P, S, Bx, C, filt, pitch):
    L = C['L']; on = lambda k: L[k]['on']; end = lambda k: L[k]['end']
    Bx.put(S('crowd_murmur_hall', lead=False, dur=1.6), 0, -18)
    for i in range(3): P('gameshow_tick', on('c0') - 1.2 + i * .4, -12, dur=.25)
    P('stamp', on('c0') + .05, -8, dur=.5); P('crowd_cheer_street', on('c0') + .1, -16, dur=1.4)   # the starting gun
    for k in ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7']:
        P('whoosh_fast', on(k) - .12, -12, dur=.4); P('impact_punch', on(k), -12, dur=.35)          # round card
    for k in ['c1', 'c2', 'c3', 'c4', 'c5fr', 'c6']:
        P('gameshow_ding', end(k) + .1, -12, dur=.8); P('impact_deep', end(k) + .1, -13, dur=.6)  # Era scores
    for k in ['c2', 'c3']: P('clock_tick', on(k) + .6, -20, dur=1.6)
    P('keyboard_typing_long', on('c3') + .3, -22, -.6, dur=1.2); P('fail_thud', end('c3') + .5, -16, -.6, dur=.5)
    P('crowd_cheer_street', end('c6') + .1, -18, dur=1.0)
    P('impact_deep', end('c7') - .4, -6, dur=1.2); P('braam', end('c7') - .4, -12, dur=1.4); P('audience_applause', end('c7') - .3, -16, dur=2.2)
    P('whoosh_heavy', on('c8') - .2, -12, dur=.7); P('notification_chime', on('c8') + 1.4, -16, dur=.7)
    j = end('c8') + .25; P('mouse_click', j, -9, dur=.15); P('message_send', j + .05, -15, dur=.6)
