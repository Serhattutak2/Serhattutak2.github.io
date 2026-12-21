# Uygulama simgesi ve açılış ekranı üretir (Pillow)
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import math, sys
def grad(w, h, c1, c2):
    im = Image.new('RGB', (w, h), c1); d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1); d.line([(0, y), (w, y)], fill=tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)))
    return im
def rr(d, box, r, **k): d.rounded_rectangle(box, r, **k)
def card(size, color, label, rot):
    w, h = size, int(size * 1.45)
    im = Image.new('RGBA', (w + 40, h + 40), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    rr(d, (20, 20, 20 + w, 20 + h), int(w * .14), fill=(255, 255, 255, 255))
    rr(d, (20 + w * .07, 20 + w * .07, 20 + w * .93, 20 + h - w * .07), int(w * .1), fill=color)
    ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); od = ImageDraw.Draw(ov)
    cx, cy = 20 + w / 2, 20 + h / 2
    od.ellipse((cx - w * .36, cy - h * .3, cx + w * .36, cy + h * .3), fill=(255, 255, 255, 255))
    ov = ov.rotate(-28, center=(cx, cy), resample=Image.BICUBIC); im.alpha_composite(ov)
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(w * .52)); d = ImageDraw.Draw(im)
    d.text((cx, cy), label, font=f, fill=color, anchor='mm')
    return im.rotate(rot, expand=True, resample=Image.BICUBIC)
def die(size, n):
    im = Image.new('RGBA', (size + 30, size + 30), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    rr(d, (15, 15, 15 + size, 15 + size), int(size * .2), fill=(250, 247, 238, 255), outline=(200, 190, 170, 255), width=4)
    pos = {1: [(1, 1)], 2: [(0, 0), (2, 2)], 3: [(0, 0), (1, 1), (2, 2)], 4: [(0, 0), (2, 0), (0, 2), (2, 2)], 5: [(0, 0), (2, 0), (1, 1), (0, 2), (2, 2)], 6: [(0, 0), (2, 0), (0, 1), (2, 1), (0, 2), (2, 2)]}[n]
    for gx, gy in pos:
        x = 15 + size * (.24 + gx * .26); y = 15 + size * (.24 + gy * .26); r = size * .09
        d.ellipse((x - r, y - r, x + r, y + r), fill=(30, 26, 40, 255))
    return im
def shadow(im, r=18, op=120):
    a = im.split()[-1].point(lambda v: op if v > 0 else 0)
    s = Image.new('RGBA', im.size, (0, 0, 0, 0)); s.putalpha(a); return s.filter(ImageFilter.GaussianBlur(r))
def emblem(S):
    bg = grad(S, S, (44, 34, 86), (14, 12, 30)).convert('RGBA')
    d = ImageDraw.Draw(bg)
    # masa (yeşil çuha, altın kenar)
    m = S * .1
    rr(d, (m, S * .28, S - m, S * .9), int(S * .12), fill=(201, 151, 58, 255))
    rr(d, (m + S * .025, S * .305, S - m - S * .025, S * .875), int(S * .1), fill=(22, 110, 78, 255))
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); gd = ImageDraw.Draw(glow)
    gd.ellipse((S * .2, S * .35, S * .8, S * .85), fill=(60, 200, 140, 90)); bg.alpha_composite(glow.filter(ImageFilter.GaussianBlur(S * .08)))
    for im, xy in [(card(int(S * .2), (229, 56, 59, 255), '7', 16), (S * .14, S * .12)), (card(int(S * .2), (31, 111, 209, 255), '+2', -4), (S * .36, S * .07)), (card(int(S * .2), (244, 180, 0, 255), '★', -20), (S * .56, S * .13))]:
        sh = shadow(im, int(S * .015)); bg.alpha_composite(sh, (int(xy[0] + S * .01), int(xy[1] + S * .02))); bg.alpha_composite(im, (int(xy[0]), int(xy[1])))
    for n, xy, rot in [(5, (S * .25, S * .55), 12), (3, (S * .53, S * .58), -14)]:
        im = die(int(S * .2), n).rotate(rot, expand=True, resample=Image.BICUBIC)
        bg.alpha_composite(shadow(im, int(S * .02), 150), (int(xy[0] + S * .015), int(xy[1] + S * .03))); bg.alpha_composite(im, (int(xy[0]), int(xy[1])))
    return bg
S = 1024
icon = emblem(S).convert('RGB'); icon.save(sys.argv[1] + '/AppIcon-512@2x.png')
sp = grad(2732, 2732, (34, 28, 70), (14, 12, 28)).convert('RGBA')
e = emblem(900); mask = Image.new('L', (900, 900), 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, 899, 899), 200, fill=255); e.putalpha(mask)
sp.alpha_composite(e, ((2732 - 900) // 2, 2732 // 2 - 620))
d = ImageDraw.Draw(sp); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf', 150)
d.text((1366, 1366 + 420), 'AHBAP MASASI', font=f, fill=(241, 200, 107), anchor='mm')
f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 70)
d.text((1366, 1366 + 560), 'Arkadaşlarla masa oyunları', font=f2, fill=(200, 196, 220), anchor='mm')
sp = sp.convert('RGB')
for n in ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']: sp.save(sys.argv[2] + '/' + n)
icon.resize((512, 512)).save(sys.argv[3])
print('ok')
