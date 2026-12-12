#!/usr/bin/env python3
"""Generate responsive WebP variants, PWA icons and an OG cover from marketing/images."""
import json
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(HERE, '..', '..', 'images'))
OUT = os.path.normpath(os.path.join(HERE, '..', 'assets', 'img'))
os.makedirs(OUT, exist_ok=True)

WIDTHS = [480, 960, 1440]
manifest = {}

def save_webp(im, width, dest):
    w, h = im.size
    if w == width:
        resized = im
    else:
        ratio = width / w
        resized = im.resize((width, max(1, round(h * ratio))), Image.LANCZOS)
    resized.save(dest, 'WEBP', quality=80, method=6)

for name in sorted(os.listdir(SRC)):
    if not name.lower().endswith('.png'):
        continue
    stem = os.path.splitext(name)[0]
    src = os.path.join(SRC, name)
    im = Image.open(src).convert('RGB')
    w, h = im.size
    max_w = min(w, 1440)
    widths = sorted({max_w} | {x for x in WIDTHS if x <= max_w})
    variants = []
    for vw in widths:
        fn = f'{stem}-{vw}.webp'
        save_webp(im, vw, os.path.join(OUT, fn))
        ratio = vw / w
        variants.append({'w': vw, 'h': round(h * ratio), 'file': fn})
    # largest variant doubles as the canonical asset
    largest = variants[-1]
    im.resize((largest['w'], largest['h']), Image.LANCZOS).save(
        os.path.join(OUT, f'{stem}.webp'), 'WEBP', quality=80, method=6)
    manifest[stem] = {'w': w, 'h': h, 'variants': variants}

# PWA icons from the logo
logo = Image.open(os.path.join(SRC, 'logo.png')).convert('RGBA')
for size in (192, 512):
    canvas = Image.new('RGBA', (size, size), (255, 255, 255, 255))
    ratio = min(size / logo.width, size / logo.height)
    resized = logo.resize((round(logo.width * ratio), round(logo.height * ratio)), Image.LANCZOS)
    canvas.alpha_composite(resized, ((size - resized.width) // 2, (size - resized.height) // 2))
    canvas.convert('RGB').save(os.path.join(OUT, f'icon-{size}.png'), 'PNG', optimize=True)

# OG cover 1200x630: screenshot crop + brand gradient overlay
shot = Image.open(os.path.join(SRC, '02-courses-catalog.png')).convert('RGB')
target_ratio = 1200 / 630
w, h = shot.size
crop_h = min(h, round(w / target_ratio))
shot = shot.crop((0, 0, w, crop_h)).resize((1200, 630), Image.LANCZOS)
overlay = Image.new('RGBA', (1200, 630), (7, 17, 32, 150))
shot = Image.alpha_composite(shot.convert('RGBA'), overlay)
mark = Image.open(os.path.join(SRC, 'logo.png')).convert('RGBA')
mark.thumbnail((132, 132), Image.LANCZOS)
shot.alpha_composite(mark, (48, 470))
shot.convert('RGB').save(os.path.join(OUT, 'og-cover.jpg'), 'JPEG', quality=86, optimize=True)

with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8') as f:
    json.dump(manifest, f, ensure_ascii=False, separators=(',', ':'))

total = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT))
print(f'{len(manifest)} images, {sum(len(v["variants"]) for v in manifest.values())} variants, {round(total/1024/1024, 2)} MB total')
print('largest source:', max(manifest.items(), key=lambda kv: kv[1]['w']))
