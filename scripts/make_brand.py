"""Cut assets/brand/logopack.jpeg into separate transparent PNGs, favicons and the OG image.
Run: python scripts/make_brand.py   (needs pillow + numpy; build-time tooling only, not needed to build the site)
The pack is a JPEG on a cream background, so alpha is recovered by classifying each pixel as ink / red / gold and
solving for coverage; tiles and the pill (solid shapes) are cut with an edge flood fill instead."""
import numpy as np
from PIL import Image
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
B = ROOT / 'assets/brand'
src = Image.open(B / 'logopack.jpeg').convert('RGB')
A = np.asarray(src).astype(float)
BG = np.median(np.concatenate([A[:20, :20].reshape(-1, 3), A[-20:, :20].reshape(-1, 3), A[:20, -20:].reshape(-1, 3)]), axis=0)
LIGHT = np.array([247, 245, 240.])

# rough boxes (x0, y0, x1, y1) of each piece in the 1248x832 pack; tightened below
BOX = dict(wordmark=(95, 50, 720, 335), icon=(835, 50, 1175, 335), lockup=(45, 395, 615, 510), pill=(670, 385, 1215, 525),
           tile_black=(40, 568, 240, 768), tile_red=(263, 568, 463, 768), tile_gold=(485, 568, 685, 768))

def dist(px): return np.sqrt(((px - BG) ** 2).sum(-1))

def tighten(box, thr=40, pad=4):
    x0, y0, x1, y1 = box; d = dist(A[y0:y1, x0:x1]) > thr
    ys, xs = np.where(d)
    return (x0 + xs.min() - pad, y0 + ys.min() - pad, x0 + xs.max() + 1 + pad, y0 + ys.max() + 1 + pad)

def classes(px):
    p = px[dist(px) > 120]; mx, r, g, b = p.max(-1), p[:, 0], p[:, 1], p[:, 2]
    def med(m, fb): return np.median(p[m], 0) if m.sum() > 20 else np.array(fb, float)
    return (med(mx < 90, (32, 30, 30)), med((r > 130) & (g < 90) & (b < 100), (172, 32, 48)), med((r > 200) & (g > 140) & (b < 130), (243, 190, 72)))

def ink(box, light=False):
    """Logo drawn in ink/red/gold on cream -> RGBA. light=True swaps the dark ink for off-white (for the dark site)."""
    x0, y0, x1, y1 = box; px = A[y0:y1, x0:x1]; Fs = list(classes(px)); out = np.zeros(px.shape[:2] + (4,))
    best = np.full(px.shape[:2], 1e9); v = px - BG
    for k, F in enumerate(Fs):
        u = F - BG; a = np.clip((v * u).sum(-1) / (u * u).sum(), 0, 1); err = np.sqrt(((v - a[..., None] * u) ** 2).sum(-1))
        m = err < best; best = np.where(m, err, best)
        col = LIGHT if (light and k == 0) else F
        out[m, :3] = col; out[m, 3] = a[m] * 255
    out[dist(px) < 14, 3] = 0
    return Image.fromarray(out.astype(np.uint8), 'RGBA')

def solid(box):
    """Rounded tile / pill on cream -> RGBA with transparent surround."""
    x0, y0, x1, y1 = box; px = A[y0:y1, x0:x1]; d = dist(px); cand = d < 45; h, w = cand.shape
    bgm = np.zeros_like(cand); bgm[0, :] = bgm[-1, :] = bgm[:, 0] = bgm[:, -1] = True; bgm &= cand
    for _ in range(max(h, w)):
        n = bgm.copy(); n[1:] |= bgm[:-1]; n[:-1] |= bgm[1:]; n[:, 1:] |= bgm[:, :-1]; n[:, :-1] |= bgm[:, 1:]; n &= cand
        if (n == bgm).all(): break
        bgm = n
    band = bgm.copy()
    for _ in range(2): band[1:] |= band[:-1]; band[:-1] |= band[1:]; band[:, 1:] |= band[:, :-1]; band[:, :-1] |= band[:, 1:]
    inside = ~band; edge_col = np.median(px[inside & (d > 120)], 0) if (inside & (d > 120)).any() else px[h // 2, w // 2]
    u = edge_col - BG; a = np.clip(((px - BG) * u).sum(-1) / (u * u).sum(), 0, 1)
    alpha = np.where(bgm, 0, np.where(band, a, 1.0))
    rgb = np.where(band[..., None], edge_col, px)
    return Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8), 'RGBA')

def save(im, name, size=None):
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(B / name, optimize=True)

def fit(im, n):
    s = n / max(im.size); return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)

T = {k: tighten(v) for k, v in BOX.items()}
for k in ('wordmark', 'icon', 'lockup'):
    save(ink(T[k]), f'{k}.png'); save(ink(T[k], light=True), f'{k}-light.png')
for k in ('pill', 'tile_black', 'tile_red', 'tile_gold'):
    save(solid(T[k]), k.replace('_', '-') + '.png')

# favicons from the gold tile: rounded "any" icons, plus opaque full-bleed versions for Apple and maskable
tile = Image.open(B / 'tile-gold.png'); w, h = tile.size; sq = tile.crop((0, 0, w, h)).resize((512, 512), Image.LANCZOS) if abs(w - h) < 6 else fit(tile, 512)
for n in (16, 32, 48, 192, 512): save(sq, f'favicon-{n}.png', (n, n))
red = tuple(int(c) for c in np.asarray(Image.open(B / 'tile-gold.png').convert('RGB'))[8, w // 2])
inner = Image.open(B / 'tile-gold.png').convert('RGBA'); m = round(w * .09)
full = Image.new('RGB', (w, h), red); full.paste(inner.crop((m, m, w - m, h - m)).resize((w, h), Image.LANCZOS), (0, 0), inner.crop((m, m, w - m, h - m)).resize((w, h), Image.LANCZOS))
save(full.convert('RGBA'), 'apple-touch-icon.png', (180, 180)); save(full.convert('RGBA'), 'maskable-512.png', (512, 512))
sq.resize((48, 48), Image.LANCZOS).save(B / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])

# OG / social image: lockup on the site background
og = Image.new('RGB', (1200, 630), (32, 32, 32)); lk = fit(Image.open(B / 'lockup-light.png'), 880)
og.paste(lk, ((1200 - lk.width) // 2, (630 - lk.height) // 2), lk); og.save(B / 'og-image.png', optimize=True)
# small copies embedded in the single-file build
def h(im, px): return im.resize((round(im.width * px / im.height), px), Image.LANCZOS)
h(Image.open(B / 'lockup-light.png'), 60).save(B / 'embed-lockup.png', optimize=True)
h(Image.open(B / 'icon-light.png'), 72).save(B / 'embed-icon.png', optimize=True)
print({k: (v[2] - v[0], v[3] - v[1]) for k, v in T.items()}, 'bg', BG.round())
