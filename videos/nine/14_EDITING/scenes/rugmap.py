"""a Persian-style salon rug, drawn from geometry and knotted: border, guards, corner pieces, medallion, field of flowers.  python3 rugmap.py OUT.png"""
import sys, numpy as np, cv2
W, H, S = 3.60, 2.50, 1/.0025; w, h = int(W*S), int(H*S); K = 2
Y, X = np.mgrid[0:h*K, 0:w*K].astype(np.float32); X = (X+.5)/K/S-W/2; Y = (Y+.5)/K/S-H/2; ax, ay = np.abs(X), np.abs(Y)
C = {k: np.array(v, np.float32)/255 for k, v in dict(wine=(112,18,24), deep=(70,10,18), navy=(22,28,52), cream=(214,192,150), gold=(176,126,58), rose=(178,74,66), sage=(92,104,72), sky=(92,118,134)).items()}
o = np.empty((h*K, w*K, 3), np.float32); o[:] = C['wine']
e = .0016
def put(d, c):                                                   # d<0 is inside
    global o
    m = np.clip(.5-d/e, 0, 1)[..., None]; o = o*(1-m)+C[c]*m
def flower(px, py, R, n=8, a=0., cols=('navy','cream','rose','gold')):
    r = np.hypot(px, py); t = np.arctan2(py, px)+a
    for k, c, l in ((1., cols[0], .10), (.84, cols[1], .16), (.60, cols[2], .20), (.27, cols[3], .0)): put(r-R*k*(1+l*np.cos(n*t)), c)
def leaf(px, py, L, wd, a, c):
    u = px*np.cos(a)+py*np.sin(a); v = -px*np.sin(a)+py*np.cos(a); put(np.maximum(np.abs(v)-wd*np.clip(1-(u/L)**2, 0, 1), np.abs(u)-L), c)
rep = lambda v, p, q=0.: (v-q+p/2) % p-p/2
# field: a diagonal lattice of vines with a flower on every crossing
bw = .335; fx, fy = W/2-bw, H/2-bw; inf = np.maximum(ax-fx, ay-fy)
p = .27
for ph in (0., p/2):
    u, v = rep(X, p, ph), rep(Y, p, ph)
    for sg in (-1, 1): put(np.abs(v-sg*u-.018*np.sin(u*2*np.pi/p*2))/1.41-.0026, 'gold')
    for a in (.785, 2.356, 3.927, 5.498): leaf(u-.060*np.cos(a), v-.060*np.sin(a), .030, .0095, a+.5, 'sage')
    flower(u, v, .034 if ph else .027, 8 if ph else 6, 0, ('deep','cream','rose','gold') if ph else ('navy','gold','cream','rose'))
# medallion: scalloped, three skins, with pendants
r = np.hypot(X/1.28, Y); t = np.arctan2(Y, X/1.28)
for R, c, l in ((.560,'gold',.055),(.548,'navy',.055),(.440,'cream',.06),(.430,'wine',.06),(.245,'gold',.09),(.236,'navy',.09)): put(r-R*(1+l*np.cos(16*t)-l*.35*np.cos(32*t)), c)
for i in range(16):
    a = 2*np.pi*i/16; cx, cy = 1.28*.492*np.cos(a), .492*np.sin(a); flower(X-cx, Y-cy, .030, 6, a, ('gold','cream','rose','navy')); a += np.pi/16; leaf(X-1.28*.497*np.cos(a), Y-.497*np.sin(a), .030, .011, a, 'sky')
for i in range(12):
    a = 2*np.pi*i/12; flower(X-1.28*.335*np.cos(a), Y-.335*np.sin(a), .038, 8, a, ('deep','cream','sky','gold')); a += np.pi/12; leaf(X-1.28*.335*np.cos(a), Y-.335*np.sin(a), .040, .013, a+np.pi/2, 'sage')
flower(X, Y, .175, 12, 0, ('gold','cream','rose','navy')); flower(X, Y, .060, 8, .3, ('gold','cream','wine','gold'))
for s in (-1, 1): put(np.hypot((X-s*.835)/1.5, Y)-.052*(1+.12*np.cos(8*np.arctan2(Y, (X-s*.835)/1.5))), 'gold'); put(np.hypot((X-s*.835)/1.5, Y)-.045, 'navy'); flower(X-s*.835, Y, .030, 8)
# corners: quarter medallions
cr = np.hypot((ax-fx)/1.2, ay-fy); ct = np.arctan2(ay-fy, (ax-fx)/1.2)
for R, c in ((.47,'gold'),(.458,'navy'),(.33,'gold'),(.322,'rose'),(.17,'gold'),(.162,'wine')): put(np.maximum(cr-R*(1+.05*np.cos(16*ct)), inf), c)
for i in range(5):
    a = np.pi+np.pi/2*(i+.5)/5; flower(ax-fx-1.2*.395*np.cos(a), ay-fy-.395*np.sin(a), .030, 6, a, ('gold','cream','rose','navy')); 
for i in range(3):
    a = np.pi+np.pi/2*(i+.5)/3; flower(ax-fx-1.2*.245*np.cos(a), ay-fy-.245*np.sin(a), .034, 8, a, ('deep','cream','sky','gold'))
# border: navy band between striped guards, one big flower and two leaves per repeat
dE = np.minimum(W/2-ax, H/2-ay); band = lambda a, b, c: put(np.maximum(a-dE, dE-b), c)
band(-1, bw, 'gold'); band(-1, bw-.010, 'deep'); band(.026, .036, 'cream'); band(.040, .075, 'rose'); band(.080, .255, 'navy'); band(.260, .295, 'rose'); band(.299, .309, 'cream')
long = (W/2-ax) > (H/2-ay); L_ = np.where(long, X, Y); per = np.where(long, (W-.335)/18, (H-.335)/12); s_ = rep(L_, per); d_ = dE-.1675; k_ = np.where(long, W/2-ax, H/2-ay) > .1675*0+.08
sv, X_, Y_ = o.copy(), s_, d_
flower(X_, Y_, .062, 8, .39, ('gold','cream','rose','navy')); q_ = rep(L_-per/2, per)
for sg in (-1, 1): leaf(q_, Y_-sg*.034, .046, .014, sg*.6, 'sage'); leaf(q_, Y_+sg*.034, .030, .010, -sg*.9, 'gold')
flower(q_, Y_, .022, 6, 0, ('cream','rose','gold','navy')); m = ((dE > .080) & (dE < .255))[..., None]; o = np.where(m, o, sv)
sv = o.copy(); g = rep(L_, .062)
for c0 in (.0575, .2775): flower(g, dE-c0, .0135, 4, 0, ('cream','navy','gold','wine'))
o = np.where((((dE > .040) & (dE < .075)) | ((dE > .260) & (dE < .295)))[..., None], o, sv)
o = cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA)
# knots, a slow drift in the dye from one skein to the next, twenty years of sun and feet
g = np.random.default_rng(12); o *= 1+.10*(g.random((h, w, 1))-.5); ab = cv2.GaussianBlur(np.repeat(g.normal(0, 1, (h, 1)), 9, 1).astype(np.float32), (0, 0), 7)[:, :1]; o *= (1+.06*ab/ab.std())[..., None]
wear = cv2.GaussianBlur(g.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 70); wear = np.clip(wear/wear.std()*.5+.5, 0, 1)[..., None]*.13; o = o*(1-wear)+(o.mean(2, keepdims=True)*.6+np.array([.24,.20,.16]))*wear
cv2.imwrite(sys.argv[1], (np.clip(o, 0, 1)[..., ::-1]*255).astype(np.uint8)); print(w, h)
