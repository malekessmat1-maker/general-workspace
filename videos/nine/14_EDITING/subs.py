"""writes Arabic and English .srt files for every ad straight from the edits, so subtitles always match the picture.  python3 subs.py"""
import ast, os, re
O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../18_FINAL_DELIVERABLES/subtitles/'); os.makedirs(O, exist_ok=True)
SOUND = [(0.0, 1.42, '٣ الفجر. إنت صاحي ليه؟', '3 am. why are you awake?'), (1.5, 2.9, 'هدوء', 'silence')] + [(a, a + l + .45, ar, en) for a, l, ar, en in [
    (3.0, 3.2, 'موتوسيكل معدّي… لازق فيها', 'a motorbike squeezing past her'), (6.9, 2.2, 'كورة. عيال الجيران', 'a football. the neighbours’ kids'),
    (9.8, 3.0, 'مفاتيح في إيد حد ماشي جنبها', 'keys, in the hand of someone walking past her'), (13.4, 2.4, 'باب عربية بيتفتح. اللي راكنة جنبك', 'a car door opening. the one parked next to yours'),
    (16.4, 2.2, 'قطة نطّت. على إيه؟', 'a cat jumped. onto what?')]] + [(19.0, 21.9, 'إنت، قايم تبص من البلكونة. تالت مرة', 'you, getting up to check from the balcony. third time'),
    (24.4, 25.8, 'نفس الموتوسيكل', 'the same motorbike'), (26.0, 27.05, 'نفس العيال', 'the same kids'), (27.2, 28.55, 'نفس المفاتيح', 'the same keys'), (28.7, 29.8, 'نفس الباب', 'the same door'), (30.4, 33.1, 'شخير', 'snoring')]
SOUND = [(a, b, f'[{x}]', f'[{y}]') for a, b, x, y in SOUND]
tc = lambda t: '%02d:%02d:%02d,%03d' % (t // 3600, t % 3600 // 60, t % 60, round(t % 1 * 1000) % 1000)
for n in 'ask dirt people mistake covered sound distance fabrika'.split():
    s = open(n + '.py').read(); T = {t.id: x.value for x in ast.parse(s).body if isinstance(x, ast.Assign) for t in x.targets if isinstance(t, ast.Name)}
    if n == 'sound': C = list(SOUND)
    elif 'CAP' in T: C = [tuple(c[:4]) for c in ast.literal_eval(T['CAP'])]
    else: C = []
    E0, D = [float(re.search(k + r'=([\d.]+)', s)[1]) for k in ('E0', 'DUR')]; m = re.search(r"(?:takai|sk)_end\([^,]*,'([^']*)','([^']*)'\)", s); C.append((E0 + (1.2 if n == 'ask' else .6), D - .3, m[1], m[2]))
    if n == 'fabrika': C[:0] = [(28.5, 29.2, 'آخر كام؟', 'Final price?'), (29.3, 29.95, 'آخر كام؟', 'Final price?'), (30.0, 31.6, 'آخر كام يا ريّس؟', 'Final price, boss?')]
    C = [(max(0.0, c[0]), *c[1:]) for c in C]; C.sort()
    for i in range(len(C) - 1): C[i] = (C[i][0], min(C[i][1], C[i + 1][0] - .04), *C[i][2:])
    for k, l in ((2, 'ar'), (3, 'en')): open(f'{O}{n}.{l}.srt', 'w').write('\n'.join(f'{i}\n{tc(c[0])} --> {tc(c[1])}\n{c[k]}\n' for i, c in enumerate(C, 1)))
    print(n, len(C), 'lines', 'overlap!' if any(a[1] > b[0] for a, b in zip(C, C[1:])) else 'ok', 'short!' if any(c[1] - c[0] < .5 for c in C) else '')
