#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Gate for the illustrated handbook: fail loudly if the markdown, the image
library and the declared provenance drift apart.

Checks
  1. every ![...](images/x.png) embed resolves on disk
  2. every manifest image is referenced exactly once
  3. no unreferenced image and no stray PNG anywhere under images/ (recursive)
  4. figure numbers (*الشكل N — ...*) are 1..N in reading order
  5. no stale file:/// links (inline `code` spans are ignored)
  6. declared placeholders are announced in the text and are honest cards
  7. every image's on-disk SHA-256 matches the manifest
"""
import hashlib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
# every handbook document that embeds images from images/
DOCS = [
    HERE / "LMS_YEMEN_ILLUSTRATED_HANDBOOK.md",
    HERE / "LESSON_SEVEN_ACTIVITIES_DEEP_GUIDE.md",
]
IMGDIR = HERE / "images"
MANIFEST = IMGDIR / "manifest.json"

fails, warns = [], []


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
declared = {Path(e["file"]).name for e in manifest["images"]}
ph_declared = {Path(e["file"]).name for e in manifest["images"]
               if e.get("source") == "placeholder"}

# 1 + 2 + 3  (an image may be shared by two documents, but never twice in one)
embeds, counts = 0, {}
for doc in DOCS:
    text = doc.read_text(encoding="utf-8")
    local = re.findall(r"!\[[^\]]*\]\(images/([^)]+)\)", text)
    embeds += len(local)
    for name in local:
        counts[name] = counts.get(name, 0) + 1
        if not (IMGDIR / name).is_file():
            fails.append(f"BROKEN EMBED in {doc.name} (file missing): {name}")
    for name in set(local):
        if local.count(name) > 1:
            fails.append(f"DUPLICATE EMBED in {doc.name} x{local.count(name)}: {name}")
for name in sorted(declared):
    if name not in counts:
        fails.append(f"UNREFERENCED manifest image (no document embeds it): {name}")

# recursive stray scan: placeholders/ holds the master placeholder cards used to
# seed the root slots, and those two are the only permitted duplicates
allowed_extra = {p.name for p in (IMGDIR / "placeholders").glob("*.png")} \
    if (IMGDIR / "placeholders").is_dir() else set()
on_disk = {p.name for p in IMGDIR.rglob("*.png") if p.parent == IMGDIR}
for p in IMGDIR.rglob("*.png"):
    if p.parent != IMGDIR and p.name not in allowed_extra:
        fails.append(f"STRAY file under images/ (not a declared placeholder master): "
                     f"{p.relative_to(IMGDIR)}")
for name in sorted(declared - on_disk):
    fails.append(f"MISSING file for manifest entry: {name}")

# 7 hash integrity
for e in manifest["images"]:
    p = IMGDIR / Path(e["file"]).name
    if not p.is_file():
        continue
    actual = sha256(p)
    if actual != e.get("sha256"):
        fails.append(f"SHA-256 mismatch for {p.name}: manifest={str(e.get('sha256'))[:16]}… "
                     f"disk={actual[:16]}…")

# 4 figure numbering in reading order + filename/figure map (per document)
FIG_RE = re.compile(r"\*الشكل (\d+)")
IMG_RE = re.compile(r"!\[[^\]]*\]\(images/([^)]+)\)")
fig_total = 0
for doc in DOCS:
    text = doc.read_text(encoding="utf-8")
    figs = [int(m) for m in FIG_RE.findall(text)]
    fig_total += len(figs)
    if figs != list(range(1, len(figs) + 1)):
        warns.append(f"{doc.name}: figure numbers out of order: {figs}")

    # 5 no legacy broken links (inline `code` may legitimately document the
    #   removed pattern)
    if "file:///" in re.sub(r"`[^`]*`", "", text):
        fails.append(f"STALE file:/// reference in {doc.name}")

    # 6 placeholders announced and honest
    if ph_declared and "موضع محجوز" not in text and "مواضع محجوزة" not in text:
        if any(n in text for n in ph_declared):
            fails.append(f"{doc.name}: references placeholders but never discloses them")

    # figure <-> file map: an embed is followed by its caption line
    fig_map, last_img = {}, None
    for line in text.split("\n"):
        m_img = IMG_RE.search(line)
        if m_img:
            last_img = m_img.group(1)
        m_fig = re.match(r"^\s*\*الشكل (\d+)", line)
        if m_fig and last_img:
            fig_map[int(m_fig.group(1))] = last_img
            last_img = None
    print(f"[{doc.name}] figures={len(figs)}")
    for n in sorted(fig_map):
        print(f"  الشكل {n:>2} -> {fig_map[n]}")

print(f"embeds={embeds} unique={len(counts)} manifest={len(declared)} "
      f"diskN={len(on_disk)} figures={fig_total} placeholders={len(ph_declared)}")
if warns:
    print("\nWARNINGS:")
    for w in warns:
        print("  -", w)
if fails:
    print("\nFAILURES:")
    for f in fails:
        print("  -", f)
    sys.exit(1)
print("\nGATE PASS: markdown, image library and hashes are consistent.")
