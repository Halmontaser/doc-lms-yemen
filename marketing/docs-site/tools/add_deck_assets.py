import os, glob
from PIL import Image

BASE = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..', 'tutorial', 'booklet', 'assets'))
OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'assets', 'decks', 'assets', 'gifs'))
os.makedirs(OUT, exist_ok=True)

total_in = total_out = 0
for f in sorted(glob.glob(os.path.join(BASE, 'gifs', '*.gif'))):
    name = os.path.splitext(os.path.basename(f))[0]
    im = Image.open(f)
    w, h = im.size
    frames, durations = [], []
    try:
        while True:
            fr = im.convert('RGB')
            if w > 760:
                fr = fr.resize((760, round(h * 760 / w)), Image.LANCZOS)
            frames.append(fr)
            durations.append(im.info.get('duration', 80))
            im.seek(im.tell() + 1)
    except EOFError:
        pass
    dest = os.path.join(OUT, name + '.webp')
    frames[0].save(dest, save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=62, method=4)
    total_in += os.path.getsize(f)
    total_out += os.path.getsize(dest)
print('gifs:', len(glob.glob(os.path.join(BASE, 'gifs', '*.gif'))), 'in', round(total_in/1048576,1), 'MB -> out', round(total_out/1048576,1), 'MB')
