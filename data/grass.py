# Draws the seamless lawn texture: short blades over soil, nothing photographed. python3 data/grass.py
import random, math
from PIL import Image, ImageDraw, ImageFilter
random.seed(7); S = 1024; K = 2; N = S * K
im = Image.new('RGB', (N, N), (46, 62, 18)); d = ImageDraw.Draw(im)
def blade(x, y, a, l, w, c):
    x2, y2 = x + math.cos(a) * l, y + math.sin(a) * l; b = a + random.uniform(-.5, .5); x3, y3 = x2 + math.cos(b) * l * .7, y2 + math.sin(b) * l * .7
    for ox in ((0, N) if min(x, x2, x3) < 0 else (0, -N) if max(x, x2, x3) > N else (0,)):
        for oy in ((0, N) if min(y, y2, y3) < 0 else (0, -N) if max(y, y2, y3) > N else (0,)):
            d.line([(x + ox, y + oy), (x2 + ox, y2 + oy), (x3 + ox, y3 + oy)], fill=c, width=w)
for layer in range(4):
    for _ in range(26000):
        k = .5 + layer * .17 + random.uniform(-.13, .2); dry = random.random() < .06; c = (150, 140, 66) if dry else (random.randint(74, 112), random.randint(118, 152), random.randint(20, 42))
        blade(random.random() * N, random.random() * N, random.random() * 6.283, random.uniform(9, 21), random.choice((2, 3, 3, 4)), tuple(min(255, int(v * k)) for v in c))
im = im.resize((S, S), Image.LANCZOS); im.save('site/tex/grass.webp', quality=82, method=6)
