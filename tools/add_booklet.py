import os
from PIL import Image

BOOK = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..', 'tutorial', 'booklet'))
OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'assets', 'img'))
os.makedirs(OUT, exist_ok=True)

count = 0
for i in range(1, 9):
    src = os.path.join(BOOK, f'illustrated-page-{i}.png')
    if not os.path.exists(src):
        continue
    im = Image.open(src).convert('RGB')
    w, h = im.size
    im.resize((480, round(h * 480 / w)), Image.LANCZOS).save(
        os.path.join(OUT, f'booklet-{i}-480.webp'), 'WEBP', quality=80, method=6)
    im.save(os.path.join(OUT, f'booklet-{i}-full.webp'), 'WEBP', quality=84, method=6)
    count += 2
print('booklet variants:', count)
