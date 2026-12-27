# The small copies a phone starts with. Reads site/tex, site/people and site/cars; writes site/tex/*.webp (leaves, bark, grass), site/tex/s, site/people/s and site/cars/far.json.
# Run again after any of those pictures or car models change:  python3 -I data/slim.py
import json, os
from PIL import Image
S = 'site/'
# leaves, bark and grass were PNG and JPEG: the same pictures as WebP
for n in ['leaf_a.png', 'leaf_b.png', 'leaf_c.png', 'bark.jpg', 'grass.jpg']:
    f = S + 'tex/' + n
    if os.path.exists(f):
        i = Image.open(f); i.save(f.rsplit('.', 1)[0] + '.webp', quality=88 if i.mode == 'RGBA' else 82, method=6, alpha_quality=100)
# half-size ground, wall and roof pictures for the level "past"
for n in ['grass', 'road', 'road_n', 'road_m', 'pave', 'pave_n', 'yard', 'yard_n', 'wall', 'wall_n', 'roof', 'detail']:
    i = Image.open(f'{S}tex/{n}.webp').convert('RGB'); i.resize((i.width // 2, i.height // 2), Image.LANCZOS).save(f'{S}tex/s/{n}.webp', quality=84, method=6)
for n in ['m1', 'm2', 'm3', 'w1', 'w2', 'w3']:
    i = Image.open(f'{S}people/{n}.webp'); i.resize((512, 512), Image.LANCZOS).save(f'{S}people/s/{n}.webp', quality=84, method=6)
# every road car in its plainest form, all in one file: enough to start with; the closer versions follow during the drive
far = {}
for n in ['cobalt', 'gentra', 'malibu', 'damas', 'k5', 'han', 'song', 'seal']:
    J = json.load(open(f'{S}cars/{n}.json')); far[n] = {k: v for k, v in J.items() if k not in ('body', 'wheel', 'bodyLo', 'wheelLo')}
json.dump(far, open(S + 'cars/far.json', 'w'), separators=(',', ':'))
