#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Review helper: downscale every raw capture to a readable preview and report
dimensions, so each screenshot can be verified before it goes in the handbook.
"""
from pathlib import Path

from PIL import Image

RAW = Path(__file__).resolve().parent.parent / "handbook-live" / "raw"
OUT = Path(__file__).resolve().parent.parent / "handbook-live" / "preview"
MAX_W = 900


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for role in ("student", "teacher"):
        d = RAW / role
        if not d.is_dir():
            continue
        for p in sorted(d.glob("*.png")):
            with Image.open(p) as im:
                w, h = im.size
                scale = min(1.0, MAX_W / w)
                prev = im.convert("RGB").resize(
                    (max(1, int(w * scale)), max(1, int(h * scale))), Image.LANCZOS)
            pv = OUT / f"{role}-{p.name}"
            prev.save(pv, optimize=True)
            rows.append((role, p.name, w, h, pv.name, pv.stat().st_size))
    rows.sort()
    print(f"{'role':8} {'file':32} {'orig':>12} {'preview':>10}")
    for role, name, w, h, pv, sz in rows:
        print(f"{role:8} {name:32} {w}x{h:<7} {sz/1024:9.0f}K")
    print(f"\n{len(rows)} previews in {OUT}")


if __name__ == "__main__":
    main()
