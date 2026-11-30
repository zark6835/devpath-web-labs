from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "src" / "assets" / "images"
FONT_BOLD = "/usr/share/fonts/opentype/inter/Inter-ExtraBold.otf"
FONT_SEMI = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"

def gradient(w, h, c1, c2):
    img = Image.new("RGB", (w, h), c1)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = min(1.0, (x / w * 0.6 + y / h * 0.4) / 0.714)
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return img

def save(img, name, width):
    (OUT / Path(name).parent).mkdir(parents=True, exist_ok=True)
    img.save(OUT / f"{name}-{width}.webp", "WEBP", quality=82)
    img.save(OUT / f"{name}-{width}.jpg", "JPEG", quality=85, optimize=True)

def centered_text(img, text, size, font=FONT_BOLD):
    d = ImageDraw.Draw(img)
    f = ImageFont.truetype(font, size)
    box = d.textbbox((0, 0), text, font=f)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((img.width - w) / 2 - box[0], (img.height - h) / 2 - box[1]), text, font=f, fill="white")

# Course covers are generated from the Figma illustration: scripts/make-covers.py

for w in (80, 160):
    img = gradient(w, w, (245, 158, 11), (236, 72, 153))
    centered_text(img, "AK", round(w * 0.33), FONT_SEMI)
    save(img, "avatars/anna-kovalenko", w)

print("done")
