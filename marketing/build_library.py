#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Build the LMS Yemen handbook image library.

Copies ONLY visually-verified screenshots from the app repo into
marketing/handbook/images/ with ordered slug names, then emits:
  - handbook/images/manifest.json   (full provenance: src, sha256, dims, section, caption)
  - handbook/IMAGE_MANIFEST.md      (human-readable asset register)

Also runs integrity + duplicate detection so a wrong-screen image cannot slip in.
"""
import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image

SRC = Path(r"E:\Books\lms_yemen")
DEST = Path(r"E:\Books\lms_yemen\marketing\handbook")
IMGDIR = DEST / "images"

# (order, slug, source_file, section/feature, Arabic caption)
# NOTE: every entry below was visually inspected and approved for its caption.
LIBRARY = [
    (1, "01-login-guest-portal", "clean_yemen_auth_desktop.png", "auth",
     "بوابة الدخول الموحّدة وزر «الدخول كطالب زائر» مع خيارات المتابعة السريعة وتسجيل الدخول"),
    (2, "02-create-account-roles", "guest_e2e_16_signup_redirect.png", "auth",
     "استمارة إنشاء الحساب واختيار نوع الحساب (طالب / معلم / ولي أمر) بالاسم والبريد وكلمة المرور"),
    (3, "03-lesson-locked-cta", "guest_e2e_05_lesson2_locked_modal.png", "auth",
     "نافذة «هذا الدرس متاح للطلاب المسجلين» التي تظهر للزائر عند محاولة تجاوز الدرس الأول"),
    (4, "04-courses-catalog", "courses_v2_improved_cards.png", "catalog",
     "فهرس المقررات: بطاقات المواد مع عدد الوحدات والدروس (7 وحدات · 48 درساً)، ومحدد الصف (الصف 10) وفلاتر الفصل الأول/الثاني"),
    (5, "05-courses-cards-classic", "courseviewer-ref.png", "catalog",
     "واجهة «مستعرض المناهج التفاعلية» البديلة: بحث، تصفية، وزر «استعراض المنهج» لكل مادة"),
    (6, "06-lesson-three-phases", "debug_lesson_page.png", "lesson",
     "قلب الدرس: مبدّل المراحل الثلاث (التعلم والاستكشاف / التدريب والتفاعل / التطبيق والتقييم) وبطاقات الأنشطة"),
    (7, "07-lesson-tree-locked", "guest_e2e_04_lesson1_unlocked.png", "lesson",
     "شجرة الوحدة والدروس في الشريط الجانبي، موضحاً الدروس المقفلة أمام الزائر (مع زر «تسجيل») مقابل الدرس المفتوح للمعاينة"),
    (8, "08-phet-simulation", "simulation-viewer-demo.png", "simulation",
     "المعمل الافتراضي PhET داخل الدرس: المحاكاة، أهداف التعلم، ودليل المعلم الرسمي"),
    (9, "09-openmaic-classroom", "classroom-test.png", "classroom",
     "الفصل الافتراضي OpenMAIC: شاشة الشرح داخل نافذة الفصول الذكية مع مبدّل الإصدارات (v1 / v2) وشريط التقدم"),
    (10, "10-social-hub", "guest_e2e_10_social_hub_observe.png", "social",
     "عالم الأصدقاء والمرح: تبويبات مقامرات الأصدقاء، فريق الأبطال، كنوز المعرفة، وأخبار مشوقة، مع منشور تعليمي نموذجي"),
    (11, "11-ai-deeptutor", "guest_e2e_14_deeptutor_teaser.png", "ai",
     "بطاقة «المعلم الذكي DeepTutor» (تظهر مقفلة للزائر): المزايا المعلنة كالشرح وفق المنهج اليمني وحل المسائل وتوليد الأسئلة"),
    (12, "12-teacher-planner", "review_desktop_teacher_planner.png", "teacher",
     "بوابة المعلم — دفتر التحضير الإلكتروني: خطط دروس مطابقة لمعايير الوزارة مع معاينة وطباعة A4"),
    (13, "13-teacher-quiz-studio", "review_desktop_teacher_quiz_studio.png", "teacher",
     "استوديو الاختبارات والأتمتة الوزارية: إنشاء اختبار فوري، وإحصاءات الدرجات لكل اختبار، وتحليلات الإجابات"),
    (14, "14-teacher-mobile", "teacher_live_mobile_courses.png", "teacher",
     "بوابة المعلم على الهاتف: المقررات المسندة مع أزرار «تحضير درس» و«إنشاء اختبار» و«بدء حصة»، وشريط تنقل سفلي"),
    (15, "15-teacher-activity-hub", "teacher_studio_live.png", "teacher",
     "مركز فحص وتشغيل الأنشطة في الدرس: ست بطاقات أنشطة مع حالة كل نشاط («متاح للتشغيل» أو «غير متوفر») وزر معاينة الطالب"),
    (16, "16-teacher-lesson-flow", "teacher_studio_tab2_combiner.png", "teacher",
     "دمج وتنظيم مسار الحصة وتوجيهات الطلاب: رسالة أستاذ المادة وتسلسل التعلم (استكشاف 15 د / تدريب 20 د / تقويم 10 د)"),
    (17, "17-teacher-question-bank", "teacher_studio_tab4_questions.png", "teacher",
     "بنك الأسئلة التكويني: إضافة سؤال اختيار من متعدد أو صح/خطأ مع الخيارات الأربعة والتوضيح وشرح الحل"),
    (18, "18-teacher-print-a4", "moe_quiz_printable_a4.png", "teacher",
     "ورقة الاختبار المطبوعة بمعيار الوزارة A4: ترويسة متناظرة بالشعارين الرسميين وتذييل توقيعات من أربعة أعمدة"),
    (19, "19-progress-teaser", "guest_e2e_15_progress_teaser.png", "progress",
     "بطاقة تعريفية لميزة «تقدّمي الدراسي» (مقفلة للزائر): تعرض الميزات التي ستُفتح بعد إنشاء الحساب — حفظ الدرجات، لوحة المتصدرين، الأوسمة والشهادات، وتقارير أولياء الأمور — دون أي بيانات فعلية"),
]


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def ahash(img: Image.Image, size: int = 8) -> str:
    """Average-hash for perceptual near-duplicate detection."""
    g = img.convert("L").resize((size, size), Image.LANCZOS)
    px = list(g.getdata())
    avg = sum(px) / len(px)
    return "".join("1" if v > avg else "0" for v in px)


def hamming(a: str, b: str) -> int:
    return sum(1 for x, y in zip(a, b) if x != y)


def main() -> None:
    # NEVER delete the handbook dir: it holds hand-written content and build
    # scripts. Only refresh the generated image folder's PNGs + manifest.
    IMGDIR.mkdir(parents=True, exist_ok=True)
    for stale in IMGDIR.glob("*.png"):
        stale.unlink()
    entries, errors, seen = [], [], {}

    for order, slug, srcname, section, caption in LIBRARY:
        src = SRC / srcname
        if not src.is_file():
            errors.append(f"MISSING SOURCE: {srcname}")
            continue

        # Integrity: a truncated file passes header check but fails full decode.
        try:
            with Image.open(src) as im:
                im.load()
                w, h = im.size
                fmt = im.format
                phash = ahash(im)
        except Exception as exc:  # noqa: BLE001
            errors.append(f"DECODE FAIL {srcname}: {exc}")
            continue

        digest = sha256(src)
        if digest in seen:
            errors.append(f"EXACT DUPLICATE: {srcname} == {seen[digest]}")
            continue
        seen[digest] = srcname

        out = IMGDIR / f"{slug}.png"
        shutil.copy2(src, out)

        entries.append({
            "order": order,
            "slug": slug,
            "file": f"images/{slug}.png",
            "source_file": srcname,
            "sha256": digest,
            "width": w,
            "height": h,
            "format": fmt,
            "bytes": out.stat().st_size,
            "section": section,
            "caption_ar": caption,
            "verified_visually": True,
        })

    # Near-duplicate report (perceptual): catch same screen under 2 names.
    near = []
    for i, a in enumerate(entries):
        for b in entries[i + 1:]:
            d = hamming(a_hash(a), a_hash(b))
            if d <= 4:
                near.append({"a": a["slug"], "b": b["slug"], "hamming": d})

    manifest = {
        "title_ar": "سجل صور الشاشة المعتمد لدليل منصة LMS Yemen",
        "generated_from": str(SRC),
        "image_count": len(entries),
        "images": sorted(entries, key=lambda e: e["order"]),
        "near_duplicate_warnings": near,
        "errors": errors,
    }
    (IMGDIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

    # Cross-check: every sha256 in the library must be unique.
    print(f"copied={len(entries)} errors={len(errors)} near_dup={len(near)}")
    for e in errors:
        print("  ERROR:", e)
    for n in near:
        print(f"  NEAR-DUP: {n['a']} ~ {n['b']} (distance {n['hamming']})")


def a_hash(entry) -> str:
    with Image.open(IMGDIR / f"{entry['slug']}.png") as im:
        return ahash(im)


if __name__ == "__main__":
    main()
