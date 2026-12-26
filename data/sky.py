# HDR sky photo -> 8 bit webp of its upper half (gamma coded), prints where the sun is.   python3 -I data/sky.py in.hdr out.webp max
import sys, numpy as np
from PIL import Image
def hdr(p):
    d = open(p, 'rb').read(); i = d.index(b'\n\n') + 2; j = d.index(b'\n', i); a = d[i:j].split(); H, W = int(a[1]), int(a[3]); b = np.frombuffer(d, np.uint8, offset=j + 1); o = np.zeros((H, W, 4), np.uint8); q = 0; m = memoryview(d)[j + 1:]
    for y in range(H):
        q += 4
        for c in range(4):
            x = 0; row = o[y, :, c]
            while x < W:
                n = m[q]; q += 1
                if n > 128: row[x:x + n - 128] = m[q]; x += n - 128; q += 1
                else: row[x:x + n] = b[q:q + n]; x += n; q += n
    return o[..., :3].astype(np.float32) * np.ldexp(1., o[..., 3].astype(np.int32) - 136)[..., None].astype(np.float32)
f = hdr(sys.argv[1]); H, W, _ = f.shape; L = f @ np.array([.2126, .7152, .0722], np.float32); y, x = np.unravel_index(L.argmax(), L.shape)
print('size', W, H, 'sun el', 90 - y / H * 180, 'u', x / W, 'max', L.max(), 'pct', np.percentile(L[:H // 2], [1, 25, 50, 75, 95, 99, 99.9]).round(3)); print('zenith', f[H // 10].mean(0), 'mid', f[H // 4].mean(0), 'horizon', f[H // 2 - 12].mean(0), 'below', f[H // 2 + 60].mean(0))
M = float(sys.argv[3]); l = L[..., None]; k = M * .55; f = np.where(l > k, f * (k + (M - k) * (1 - np.exp((k - l) / (M - k)))) / np.maximum(l, 1e-6), f) # roll the sun off
g = np.clip(f[:H // 2 + H // 64] / M, 0, 1) ** (1 / 2.2); im = Image.fromarray((g * 255 + np.random.default_rng(1).random(g.shape)).clip(0, 255).astype(np.uint8)); im = im.resize((4096, 1056), Image.LANCZOS); im.save(sys.argv[2], quality=int(sys.argv[4]) if len(sys.argv) > 4 else 88, method=5)
