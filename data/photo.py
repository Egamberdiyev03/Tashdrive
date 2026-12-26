# CC0 photo materials (Poly Haven) -> evenly lit, tileable game textures.   python3 -I data/photo.py <folder with *_diff.jpg, *_nor_gl.jpg>
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], '/home/user/game/site/tex/'
rd = (lambda n, S: np.asarray(Image.open(f'{src}/{n}.jpg').convert('RGB').resize((S, S), Image.LANCZOS), np.float32))
def blur(a, s): # wraps round, so the texture still tiles
    n = a.shape[0]; f = np.fft.fftfreq(n); g = np.exp(-2 * (np.pi * s) ** 2 * (f[:, None] ** 2 + f[None] ** 2)); return np.real(np.fft.ifft2(np.fft.fft2(a, axes=(0, 1)) * (g[..., None] if a.ndim == 3 else g), axes=(0, 1)))
def colour(n, to, S=1024, sat=.5, even=.75, k=1., q=82, bl=9): # mean colour, saturation kept, how much of the large blotches to take out, contrast
    a = rd(n + '_diff', S); m = a.mean((0, 1)); b = blur(a, S / bl); a = a / (1 + even * (b / m - 1)) / m; l = a.mean(2, keepdims=True); a = 1 + (l + (a - l) * sat - 1) * k; return a * np.array(to, np.float32), q
def save(name, a, q=82): Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(out + name + '.webp', quality=q, method=5)
def normal(n, name, S=1024, q=78): save(name, rd(n + '_nor_gl', S), q)
for name, n, to, kw in [('road', 'asphalt_01', (108, 108, 107), dict(sat=.12, k=1.15, even=1., bl=40)), ('pave', 'concrete_pavement', (170, 163, 152), dict(sat=.6, k=1.25)), ('yard', 'grass_ground', (124, 119, 88), dict(sat=.8, even=.35, k=1.15)), ('wall', 'painted_plaster_wall', (226, 221, 210), dict(sat=.3, k=1.3)), ('roof', 'asphalt_04', (128, 125, 120), dict(sat=.2, even=.3, k=1.2))]: save(name, *colour(n, to, **kw))
normal('asphalt_01', 'road_n'); normal('concrete_pavement', 'pave_n'); normal('grass_ground', 'yard_n'); normal('painted_plaster_wall', 'wall_n')
g = lambda n, k: (lambda a: 128 * (1 + (a / blur(a, 60) - 1) * k))(rd(n + '_diff', 1024).mean(2))
save('detail', np.dstack([g('painted_plaster_wall', 2.2), g('brick_4', 1.), g('concrete_wall_008', 1.6)]), 85) # r plaster, g brick, b concrete: brightness only, 128 = no change
a = rd('aerial_asphalt_01_diff', 2048).mean(2); a = a / (1 + .5 * (blur(a, 260) / a.mean() - 1)); a = 128 * (1 + (a / a.mean() - 1) * 1.15); Image.fromarray(a.clip(0, 255).astype(np.uint8)).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(out + 'road_m.webp', quality=72, method=5)
