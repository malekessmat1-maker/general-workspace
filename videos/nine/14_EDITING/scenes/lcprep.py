"""retouches the Land Cruiser cut-out for 'Hidden': studio-neutral white paint, round tyres, plain wheel caps.  python3 lcprep.py"""
import cv2, numpy as np
P = '/home/user/nine/cars/'; a = cv2.imread(P+'lc.png', -1).astype(np.float32); K = a.shape[1]/1400; rgb, al = a[..., :3].copy(), a[..., 3].copy(); h, w = al.shape; Y, X = np.mgrid[0:h, 0:w].astype(np.float32); X /= K; Y /= K
sat = rgb.max(2)-rgb.min(2); lum = rgb.mean(2)
glass = np.zeros((h, w), np.uint8); cv2.fillPoly(glass, [(np.array(p)*K).astype(np.int32) for p in ([[208,440],[262,334],[660,336],[850,352],[960,440],[992,470],[1000,498],[925,488],[660,480],[250,470]], [[921,424],[978,424],[1000,498],[921,470]], [[1243,522],[1335,520],[1335,582],[1290,582]], [[40,476],[98,476],[98,562],[40,562]], [[22,625],[36,625],[36,662],[22,662]])], 255)
paint = ((lum > 105) & (sat < 95) & (al > 128) & (glass == 0)).astype(np.uint8); paint = cv2.morphologyEx(cv2.morphologyEx(paint, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)).astype(np.float32); paint *= 1-np.clip(1-np.minimum(np.hypot(X-341, Y-720), np.hypot(X-1160, Y-727))/112, 0, 1)**.01
paint = cv2.GaussianBlur(paint, (0, 0), 1.6*K)[..., None]
lab = cv2.cvtColor(np.clip(rgb/255, 0, 1), cv2.COLOR_BGR2LAB); L = lab[..., 0]
s = cv2.bilateralFilter(L, 0, 9, 11*K); s = cv2.bilateralFilter(s, 0, 7, 9*K); body = (X > 385) & (X < 1240) & (Y > 500) & (Y < 676); b_ = cv2.GaussianBlur(body.astype(np.float32), (0, 0), 6*K); L2 = L*(1-b_*.9)+s*b_*.9
# the mottled patch behind the front wheel and the stain at the door edge: fill its hollows from the paint around it
big = cv2.morphologyEx(np.where(paint[..., 0] > .5, s, 0).astype(np.float32), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (int(46*K)|1,)*2)); big = cv2.GaussianBlur(big, (0, 0), 9*K)
for cx, cy, rx, ry in ((965, 565, 95, 62), (1075, 570, 70, 58), (900, 590, 60, 50)):
    g = np.exp(-(((X-cx)/rx)**2+((Y-cy)/ry)**2)**2)*np.clip((L-62)/14, 0, 1); L2 = np.maximum(L2, L2*(1-g*.75)+big*g*.75)
out = lab.copy(); out[..., 0] = L*(1-paint[..., 0])+L2*paint[..., 0]; out[..., 1:] = lab[..., 1:]*(1-paint*.90)+np.array([.2, 1.6], np.float32)*paint*.90
red = np.clip((lab[..., 1]-6)/8, 0, 1)*((X > 1030) & (X < 1310) & (Y > 468) & (Y < 506)); out[..., 1:] *= (1-red)[..., None]
rgb = cv2.cvtColor(out.astype(np.float32), cv2.COLOR_LAB2BGR)*255
for cx, cy, rx, ry, x0, x1, y0 in ((341, 720, 114, 110, 222, 482, 768), (1160, 727, 109, 105, 1036, 1280, 772)):
    e = (np.hypot((X-cx)/rx, (Y-cy)/ry)-1)*rx*K; ins = np.clip(.5-e/1.6, 0, 1); z = (X > x0) & (X < x1) & (Y > y0); tyre = ins*np.clip((np.hypot((X-cx)/rx, (Y-cy)/ry)-.72)/.05, 0, 1)
    sh = 15+9*np.clip((X-cx)/rx, -1, 1)+6*np.sin(np.arctan2(Y-cy, X-cx)*46)*np.clip((np.hypot((X-cx)/rx, (Y-cy)/ry)-.92)/.04, 0, 1); m = (tyre*z)[..., None]*np.clip((40-lum)/20, 0, 1)[..., None]; m = np.where((al < 200)[..., None] & z[..., None], tyre[..., None], m*.35); rgb = rgb*(1-m)+np.stack([sh*1.05, sh, sh*.97], -1)*m; al = np.where(z, np.maximum(al*ins, 255*ins*(Y > y0)), al)
    c = np.clip(1.5-np.hypot(X-cx-(0 if cx < 500 else -1), Y-cy)/8.5, 0, 1)[..., None]; g = 52+30*np.clip(-(Y-cy)/12-(X-cx)/20, -1, 1); rgb = rgb*(1-c)+np.stack([g*1.03, g, g*.98], -1)*c
cv2.imwrite(P+'lc_clean.png', np.dstack([np.clip(rgb, 0, 255), np.clip(al, 0, 255)]).astype(np.uint8))
A = al[..., None]/255; cv2.imwrite('/tmp/claude-0/s/984406924327/scratchpad/lc.jpg', np.clip(cv2.resize(110*(1-A)+rgb*A, None, fx=1400/w, fy=1400/w, interpolation=3), 0, 255).astype(np.uint8))
