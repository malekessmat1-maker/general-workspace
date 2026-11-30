"""Film A "2:07 AM" (creator first-person POV). Narrator: VoiceStudio Kokoro am_michael (tired -> alive: pace rises line by line).
Music: "Ethernight Club", Kevin MacLeod (incompetech.com), CC BY 4.0. Its quiet intro sits under the 2 AM cold open; the full groove
enters on the bar where Era takes the first job (a1)."""
MUSIC = '/home/user/tools/era-v2-work/music/Ethernight Club.mp3'
BPM = 117.45; PHASE = 0.372
START = 16.21 - 4.70          # the track's full-groove downbeat (16.21 s) lands at film 4.70 s
SNAP = .5
EN = {'a3es': 'Done. It\'s in Spanish now.', 'a3fr': 'And in French, too.'}
PLAN = [('a0', 'at', 0.80), ('a1', 'snapat', 4.70), ('a2', 'after', .7), ('a2b', 'after', 1.0), ('a3', 'after', 2.0), ('a3es', 'after', .3),
        ('a3fr', 'after', .3), ('a4', 'after', 1.2), ('a5', 'after', 1.6), ('a6', 'after', 1.5), ('a7', 'after', 1.1), ('a8', 'after', 1.0)]
TAIL = 4.0
CAPDELAY = {'a0': {0: .2}}            # whisper times "Two-oh-seven" ("207") ~0.16 s after its energy onset
LPF = 700
def music(gdb, lp, C, T):
    L = C['L']; a1 = L['a1']['on']
    gdb[:T(a1)] = -7; lp[:T(a1 - .05)] = 1                     # 2 AM: the intro, muffled, like it's in the next room
    a7 = L['a7']['on']; gdb[T(a7 - .3):T(a7 + 1.6)] = -16           # "Two minutes." breathes
def sfx(P, S, Bx, C, filt, pitch):
    L = C['L']; on = lambda k: L[k]['on']
    Bx.put(filt(S('night_room', lead=False, dur=on('a1')), 'low', 2500), 0, -14)
    Bx.put(S('computer_fan_night', lead=False, dur=C['D']), 0, -30)
    for i, tt in enumerate([0.35, 1.55, 2.25, 2.8, 3.3, 3.75, 4.35]): P('phone_vibrate_wood', tt, -10 - i, .4, dur=.35)   # the messages keep coming
    P('notification_chime', 0.35, -16, .3, dur=.6); P('notification_chime', 3.85, -15, -.2, dur=.6); P('notification_chime', 4.4, -15, .2, dur=.6)
    P('impact_deep', on('a1') - .05, -9, dur=.9); P('whoosh_heavy', on('a1') - .35, -14, dur=.5)
    for k, d in [('a1', 1.9), ('a2', 0), ('a2b', 0), ('a3', 0), ('a4', 0), ('a5', 0), ('a6', 0)]: P('mouse_click', on(k) + d - .05, -9, dur=.15)
    for k in ['a2', 'a3', 'a4', 'a5']: P('phone_vibrate_wood', on(k) - .55, -12, .4, dur=.3)
    Bx.put(filt(S('keyboard_typing_long', dur=.8), 'high', 300), on('a2') + .1, -13, -.1)
    for i in range(4): P('camera_shutter', on('a2') + 1.05 + i * .09, -15 - i, (i - 1.5) * .3, dur=.25)
    P('whoosh_fast', on('a2b') - .05, -10, dur=.5); P('glass_ring', on('a2b'), -22, dur=1.0)
    for k in ['a3es', 'a3fr']: P('whoosh_fast', on(k) - .15, -12, dur=.4); P('card_flip', on(k) - .05, -16, dur=.3)
    Bx.put(filt(S('keyboard_typing_long', dur=.7), 'high', 300), on('a4') + .3, -14, .1)
    for i in range(5): P('whoosh_fast', on('a5') + 1.3 + i * .08, -16, (i - 2) * .3, dur=.35)
    P('impact_punch', on('a5') + 1.8, -12, dur=.35)
    t = on('a6'); k = 0
    while t < L['a6']['end'] + .2: P('camera_shutter' if k % 2 else 'whoosh_fast', t, -18, .3 if k % 2 else -.3, dur=.22); t += C['BEAT'] * .5; k += 1
    for tt in [0] + [x for x in []]: pass
    # the deadline clock jumps back on every win
    for k in ['a1', 'a2b', 'a3fr', 'a4', 'a5', 'a6']: P('tape_rewind', L[k]['end'] + .05, -17, dur=.35); P('success_sting', L[k]['end'] + .3, -17, dur=.6)
    P('clock_tick', on('a7') - .2, -12, dur=1.2); P('impact_deep', on('a7') + .55, -10, dur=1.0)
    P('whoosh_heavy', on('a8') - .3, -12, dur=.7); P('notification_chime', on('a8') + 1.3, -16, dur=.7)
    j = C['L']['a8']['end'] + .25; P('mouse_click', j, -9, dur=.15); P('message_send', j + .05, -15, dur=.6)
