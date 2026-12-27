# Piirtää sovelluksen kuvakkeet: python tools/build-icons.py  (vaatii Pillow-kirjaston)
import math
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "icons"
COBALT, SKY, SUN, WHITE = "#2347A8", "#BFD5F5", "#F5B335", "#FFFFFF"
S = 2048


def petal(cx, cy, angle, length, width):
    """Terälehti keskipisteestä ulospäin."""
    pts = []
    for side in (1, -1):
        rng = range(0, 61) if side == 1 else range(60, -1, -1)
        for i in rng:
            t = i / 60
            along = t * length
            across = side * width * math.sin(math.pi * t ** 0.8)
            pts.append((cx + along * math.sin(angle) + across * math.cos(angle),
                        cy - along * math.cos(angle) + across * math.sin(angle)))
    return pts


def draw(scale, corners=True):
    """scale = kuvion koko suhteessa kuvaan. Maskable-kuvakkeessa reunoille jää pyöristysvara."""
    im = Image.new("RGBA", (S, S), COBALT)
    d = ImageDraw.Draw(im)
    c = S / 2
    if corners:
        for x in (0, S):
            for y in (0, S):
                for r, col in ((0.30, SKY), (0.235, COBALT), (0.115, SUN)):
                    R = r * S
                    d.ellipse((x - R, y - R, x + R, y + R), fill=col)
    for k in range(4):
        d.polygon(petal(c, c, math.pi / 4 + k * math.pi / 2, 0.30 * S * scale, 0.055 * S * scale), fill=SKY)
    for k in range(4):
        d.polygon(petal(c, c, k * math.pi / 2, 0.40 * S * scale, 0.105 * S * scale), fill=WHITE)
    R = 0.085 * S * scale
    d.ellipse((c - R, c - R, c + R, c + R), fill=SUN)
    return im


def rounded(im, radius):
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, S - 1, S - 1), radius * S, fill=255)
    im.putalpha(mask)
    return im


OUT.mkdir(exist_ok=True)
base = rounded(draw(1), 0.14)
for size in (192, 512):
    base.resize((size, size), Image.LANCZOS).save(OUT / f"icon-{size}.png", optimize=True)
draw(0.82, corners=False).convert("RGB").resize((512, 512), Image.LANCZOS).save(OUT / "maskable-512.png", optimize=True)

# Ilmoituksen merkki: Android käyttää vain läpinäkyvyyttä.
badge = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(badge)
for k in range(4):
    d.polygon(petal(S / 2, S / 2, k * math.pi / 2, 0.47 * S, 0.14 * S), fill="white")
badge.resize((96, 96), Image.LANCZOS).save(OUT / "badge-96.png", optimize=True)
print("Kuvakkeet:", ", ".join(p.name for p in sorted(OUT.glob("*.png"))))
