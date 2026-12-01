# Oyun dokuları (çuha, ahşap ıstaka, arka planlar) — Python ile üretilir, telefona resim olarak gider.
import numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7)
OUT = '/home/claude/okeyy/mobil/assets/doku/'

def wrap_blur(a, r):
    # dikişsiz bulanıklaştırma (kenarlar sarılır)
    h, w = a.shape
    big = np.tile(a, (3, 3))
    im = Image.fromarray(((big - big.min()) / (np.ptp(big) + 1e-9) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))
    b = np.asarray(im, dtype=np.float32)[h:2*h, w:2*w] / 255.0
    return b

def colorize(t, c0, c1):
    c0 = np.array(c0, np.float32); c1 = np.array(c1, np.float32)
    return (c0[None, None, :] * (1 - t[..., None]) + c1[None, None, :] * t[..., None]).clip(0, 255).astype(np.uint8)

# 1) yeşil çuha (dikişsiz, 256x256)
N = 256
fine = rng.random((N, N)).astype(np.float32)
fib = wrap_blur(rng.random((N, N)).astype(np.float32), 0.6) * 0.55 + wrap_blur(rng.random((N, N)).astype(np.float32), 3) * 0.45
t = 0.5 * fib + 0.18 * fine
t = (t - t.min()) / np.ptp(t)
t = 0.35 + 0.3 * t
Image.fromarray(colorize(t, (6, 44, 30), (38, 120, 80))).save(OUT + 'cuha.png', optimize=True)

# 2) ahşap (ıstaka) 512x128, yatayda dikişsiz
W, Hh = 512, 128
y = np.linspace(0, 1, Hh)[:, None]; x = np.linspace(0, 1, W)[None, :]
turb = wrap_blur(rng.random((Hh, W)).astype(np.float32), 10) * 0.7 + wrap_blur(rng.random((Hh, W)).astype(np.float32), 3) * 0.3
grain = np.sin((y * 7 + turb * 4.5 + 0.35 * np.sin(x * 2 * np.pi)) * np.pi * 2)
grain = np.sign(grain) * np.abs(grain) ** 0.6
fine = wrap_blur(rng.random((Hh, W)).astype(np.float32), 0.7)
streak = wrap_blur(rng.random((Hh, W)).astype(np.float32), 1.2)
t = 0.5 + 0.24 * grain + 0.3 * (streak - 0.5) + 0.1 * (fine - 0.5)
t = t.clip(0, 1)
Image.fromarray(colorize(t, (46, 20, 9), (128, 66, 32))).save(OUT + 'ahsap.png', optimize=True)

# 3) masa arka planı: koyu mor/bordo, ortada sıcak ışık, kenarlar kararır, ince desen
W, Hh = 1280, 640
yy, xx = np.mgrid[0:Hh, 0:W].astype(np.float32)
cx, cy = W * 0.5, Hh * 0.42
d = np.sqrt(((xx - cx) / (W * 0.75)) ** 2 + ((yy - cy) / (Hh * 0.95)) ** 2)
light = np.clip(1 - d, 0, 1) ** 1.25
pat = (np.sin(xx / 22.0 + yy / 22.0) * np.sin(xx / 22.0 - yy / 22.0))   # baklava deseni
pat = (pat > 0.82).astype(np.float32) * 0.05
noise = np.asarray(Image.fromarray((rng.random((Hh, W)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
base = np.array([20, 8, 30], np.float32); warm = np.array([66, 28, 84], np.float32); amber = np.array([120, 64, 40], np.float32)
img = base[None, None] + (warm - base)[None, None] * light[..., None] + amber[None, None] * (light ** 4)[..., None] * 0.25
img += pat[..., None] * 255 * 0.35 + (noise[..., None] - 0.5) * 6
Image.fromarray(img.clip(0, 255).astype(np.uint8)).save(OUT + 'masa_arka.jpg', quality=86)

# 4) lobi arka planı: kahvehane havası (sıcak ışık halkaları, koyu ahşap alt)
img = np.zeros((Hh, W, 3), np.float32)
img[:] = (26, 10, 30)
for (px, py, r, a) in [(0.18, 0.12, 0.22, 0.55), (0.5, 0.08, 0.26, 0.65), (0.82, 0.14, 0.22, 0.55)]:
    dd = np.sqrt(((xx - px * W) / (W * r)) ** 2 + ((yy - py * Hh) / (Hh * r * 2.2)) ** 2)
    g = np.clip(1 - dd, 0, 1) ** 2 * a
    img += np.array([255, 170, 80], np.float32)[None, None] * g[..., None] * 0.45
img += pat[..., None] * 255 * 0.25
floor = (yy > Hh * 0.8).astype(np.float32)
img = img * (1 - floor[..., None] * 0.55) + floor[..., None] * np.array([40, 18, 10], np.float32) * 0.6
img += (noise[..., None] - 0.5) * 6
Image.fromarray(img.clip(0, 255).astype(np.uint8)).save(OUT + 'lobi_arka.jpg', quality=86)
print('ok')
