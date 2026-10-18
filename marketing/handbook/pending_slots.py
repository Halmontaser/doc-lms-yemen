#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Show which handbook image slots still need a real screenshot from the user."""
import json
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
m = json.loads((HERE / "images" / "manifest.json").read_text(encoding="utf-8"))

print("SLOTS THAT NEED YOUR SCREENSHOT")
print("=" * 50)
for e in sorted(m["images"], key=lambda x: x["order"]):
    if e.get("source") == "placeholder":
        p = HERE / "images" / Path(e["file"]).name
        with Image.open(p) as im:
            w, h = im.size
        print("  slot {o}: {f}  ({w}x{h})".format(
            o=e["order"], f=p.as_posix(), w=w, h=h))
        print("     required subject: " + e["caption_ar"])
        print()

print("READY NOW: {live} live screenshots already embedded".format(live=m["live_count"]))
print("PLACEHOLDERS: {ph}".format(ph=m["placeholder_count"]))
print()
print("TO REPLACE: drop your PNG at the exact path above (same filename),")
print("then run:")
print("  python handbook/build_docx.py")
print("  node <libreoffice-kit> convert --input handbook/LMS_YEMEN_ILLUSTRATED_HANDBOOK.docx"
      " --output handbook/LMS_YEMEN_ILLUSTRATED_HANDBOOK.pdf")
