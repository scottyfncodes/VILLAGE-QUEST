"""Turns raw photographs from tools/art.mjs into journal plates: painted pictures and inked maps. python3 tools/art.py <rawdir>"""
import sys, glob, os; import numpy as np; from PIL import Image, ImageFilter, ImageEnhance, ImageOps
src, out = sys.argv[1], os.path.join(os.path.dirname(__file__), '..', 'public', 'art'); os.makedirs(out, exist_ok=True)
A = lambda i: np.asarray(i.convert('RGB')).astype(float) / 255
def noise(h, w, cell, seed): r = np.random.default_rng(seed); return np.asarray(Image.fromarray((r.random((h // cell + 2, w // cell + 2)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC)).astype(float) / 255
def ink(img, r, gain, lo): g = np.asarray(img.convert('L').filter(ImageFilter.GaussianBlur(r))).astype(float) / 255; gy, gx = np.gradient(g); return np.clip((np.hypot(gx, gy) - lo) * gain, 0, 1)
for f in sorted(glob.glob(src + '/[pmft]-*.png')):
    n = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGB')
    if n[0] in 'ft': im.resize((256, 256), Image.LANCZOS).save(f'{out}/{n}.webp', quality=84, method=6); continue
    if n[0] == 'p':  # gouache: flatten small detail, keep the light, a little line
        p = im.filter(ImageFilter.ModeFilter(5)).filter(ImageFilter.MedianFilter(3)); a = A(Image.blend(im, p, .72)); a = np.clip(a * 1.1 + .025, 0, 1); a *= (1 - .42 * ink(im, 1.1, 7, .05))[..., None]; h, w = a.shape[:2]; a *= (.93 + .11 * noise(h, w, 3, 5))[..., None]; Image.fromarray((np.clip(a, 0, 1) * 255).astype('uint8')).resize((720, 450), Image.LANCZOS).save(f'{out}/{n}.webp', quality=80, method=6); continue
    if n == 'm-cave': im = ImageEnhance.Brightness(im).enhance(2.2)
    p = im.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.ModeFilter(7)); a = A(p); h, w = a.shape[:2]; lum = a.mean(-1, keepdims=True); a = lum + (a - lum) * .85; paper = np.array([.955, .885, .745]); wash = noise(h, w, 60, 2) * .5 + noise(h, w, 18, 3) * .3
    c = paper * (0.46 + 0.6 * a) ; c = c * .74 + paper * .26; c *= (.93 + .13 * wash)[..., None]; e = np.clip(ink(im, 1.6, 9, .035) * .75, 0, .75)[..., None]; c = c * (1 - e) + np.array([.33, .19, .15]) * e
    yy, xx = np.mgrid[0:h, 0:w]; d = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy]) / w; m = np.clip((d - .015 - .05 * noise(h, w, 45, 7)) / .06, 0, 1)
    if n == 'm-cave': m *= np.clip((np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(5))).astype(float) - 3) / 14, 0, 1)
    m = (m * m * (3 - 2 * m))[..., None]; c = c * m + paper * (.97 + .04 * wash)[..., None] * (1 - m); Image.fromarray((np.clip(c, 0, 1) * 255).astype('uint8')).resize((820, 820), Image.LANCZOS).save(f'{out}/{n}.webp', quality=80, method=6)
