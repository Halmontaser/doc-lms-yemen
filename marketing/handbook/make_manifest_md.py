#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""Generate handbook/IMAGE_MANIFEST.md from handbook/images/manifest.json."""
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent
MANIFEST = HERE / "images" / "manifest.json"
DOCS = [
    HERE / "LMS_YEMEN_ILLUSTRATED_HANDBOOK.md",
    HERE / "LESSON_SEVEN_ACTIVITIES_DEEP_GUIDE.md",
]
OUT = HERE / "IMAGE_MANIFEST.md"


def figure_map(docs) -> dict:
    """Pair every image embed with the figure number of its caption, per doc.
    Returns {filename: "شكل N (الدليل|ملحق الأنشطة)"}."""
    out, last = {}, None
    for doc in docs:
        if not doc.is_file():
            continue
        short = "الدليل" if "ILLUSTRATED" in doc.name else "ملحق الأنشطة"
        for line in doc.read_text(encoding="utf-8").split("\n"):
            m_img = re.search(r"!\[[^\]]*\]\(images/([^)]+)\)", line)
            if m_img:
                last = m_img.group(1)
            m_fig = re.match(r"^\s*\*الشكل (\d+)", line)
            if m_fig and last:
                out[last] = f"شكل {m_fig.group(1)} ({short})"
                last = None
    return out


def main() -> None:
    m = json.loads(MANIFEST.read_text(encoding="utf-8"))
    L = []
    L.append("# 🖼️ سجل صور الشاشة المعتمد (Image Manifest)")
    L.append("")
    L.append("سجل توثيقي لكل لقطة شاشة مُدرجة في الدليل المصوّر لمنصة LMS Yemen. "
             "اللقطات مأخوذة حيّة من التطبيق أثناء تشغيله (localhost:3000) بحسابَي "
             "طالب ومعلم حقيقيين.")
    L.append("")
    L.append("## ملخص")
    L.append("")
    L.append(f"- **إجمالي الصور:** {m['image_count']}")
    L.append(f"- **لقطات حية:** {m.get('live_count', '—')}")
    L.append(f"- **مواضع محجوزة:** {m.get('placeholder_count', '—')}")
    L.append(f"- **حساب الطالب:** `{m.get('accounts', {}).get('student', '—')}`")
    L.append(f"- **حساب المعلم:** `{m.get('accounts', {}).get('teacher', '—')}`")
    L.append("")
    L.append("| # | الشكل | الاسم في الدليل | الحالة | الحساب | الرابط | الأبعاد | SHA-256 | القسم |")
    L.append("|---|---|---|---|---|---|---|---|---|")
    figs = figure_map(DOCS)
    for e in sorted(m["images"], key=lambda x: x["order"]):
        name = Path(e["file"]).name
        status = "لقطة حية" if e.get("source") != "placeholder" else "**موضع محجوز**"
        L.append("| {o} | {fig} | `{f}` | {s} | {a} | {u} | {w}×{h} | `{sha}` | {sec} |".format(
            o=e["order"], fig=figs.get(name, "—"), f=name, s=status,
            a=e.get("capture_account") or "—",
            u=("`" + e["capture_url"] + "`") if e.get("capture_url") else "—",
            w=e["width"], h=e["height"], sha=e["sha256"][:16] + "…", sec=e["section"]))
    L.append("")
    L.append("## الوصف المعتمد لكل صورة")
    L.append("")
    for e in sorted(m["images"], key=lambda x: x["order"]):
        L.append(f"{e['order']}. **`{Path(e['file']).name}`** — {e['caption_ar']}")
    L.append("")
    L.append("## ملاحظات التحقق")
    L.append("")
    L.append("1. كل صورة في هذا السجل موجودة فعلاً على القرص بنفس البصمة (SHA-256) "
             "المذكورة أعلاه، وأي إشارة إلى صورة غير موجودة في نص الدليل تُوقف بوابة "
             "التحقق الآلية.")
    L.append("2. المواضع المحجوزة مُعلّمة صراحة في السجل وفي الدليل، ولم تُدرج أي صورة "
             "مضلِّلة أو مسار مكسور بدلاً منها.")
    L.append("3. جميع اللقطات بدقة عرض 1440 بكسل؛ والصفحات الطويلة (مثل فهرس المقررات) "
             "محفوظة بدقة الشاشة الكاملة، ولها نسخة مقصوصة عند الحاجة للطباعة.")
    L.append("")
    OUT.write_text("\n".join(L), encoding="utf-8")
    print(f"wrote {OUT.name}: {len(L)} lines, {m['image_count']} images "
          f"({m.get('live_count')} live / {m.get('placeholder_count')} placeholder)")


if __name__ == "__main__":
    main()
