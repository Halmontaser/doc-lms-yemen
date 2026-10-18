#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
Assemble the handbook image library from the LIVE captures taken as
student11@lms.com (student) and hossam@lms.com (teacher).

  handbook/images/<nn-slug>.png      ordered, handbook-ready images
  handbook/images/manifest.json      provenance: capture account, url, sha256, dims
  handbook/images/placeholders/*.svg slots to be filled with a real screenshot later

Sources live in handbook-live/raw/{student,teacher}/. Missing screens get a
clearly marked placeholder so nothing silent slips through.
"""
import hashlib
import json
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent.parent          # marketing/
RAW = HERE / "handbook-live" / "raw"
BOOK = HERE / "handbook"
IMGDIR = BOOK / "images"
PH_DIR = IMGDIR / "placeholders"

ACCOUNT_STUDENT = "student11@lms.com (طالب)"
ACCOUNT_TEACHER = "hossam@lms.com (معلم)"

# (order, slug, role, source_file, section, caption_ar)
LIBRARY = [
    (1,  "01-home", "student", "13-home-capped.png", "home",
     "الصفحة الرئيسية للطالب student11 بعد تسجيل الدخول: شريط الحساب (طالب — General)، رصيد XP 120 والنقاط (34)، وقائمة لوحة التحكم (المناهج) على يمين الشاشة"),
    (2,  "02-courses-catalog", "student", "01-courses-catalog.png", "catalog",
     "فهرس المقررات لصف الطالب: فلاتر الصف والفصل، بطاقات المواد مع أزرار «استعراض المنهج» وشارات «مطبوع/HTML/تمارين»"),
    (3,  "03-my-courses", "student", "05-my-courses.png", "catalog",
     "صفحة «مقرراتي»: المقررات التي التحق بها الطالب ومسارات المتابعة"),
    (4,  "04-progress", "student", "23-progress-after.png", "progress",
     "سجل «تقدّمي الدراسي» لحساب الطالب: يظهر حالة الحساب الجديد برسالة «لا توجد مسارات تعليمية نشطة» مع زر «تصفح الدورات المتاحة»"),
    (5,  "05-social", "student", "07-social.png", "social",
     "«عالم الأصدقاء والمرح» من حساب الطالب: حائط الموارد والمنشورات التعليمية وتبويبات المجتمع"),
    (6,  "06-study-party", "student", "08-study-party.png", "social",
     "«جلسة المذاكرة والتحدي»: غرف المذاكرة الجماعية ومؤقت التركيز والتحديات"),
    (7,  "07-deeptutor", "student", "09-deeptutor.png", "ai",
     "«المعلم الذكي DeepTutor» من حساب الطالب: مساعد المذاكرة المرتبط بالمنهج اليمني"),
    (8,  "08-simulators", "student", "10-simulators-capped.png", "simulation",
     "«مختبر المحاكيات»: كتالوج المحاكيات العلمية التفاعلية المتاحة للطالب"),
    (9,  "09-subscriptions", "student", "11-subscriptions.png", "account",
     "صفحة «الاشتراك»: باقات الوصول وحالة فترة الإطلاق المجانية"),
    (10, "10-settings", "student", "12-settings.png", "account",
     "«الإعدادات»: بيانات الطالب والصف والمحافظة ومعرّف الحساب"),
    (11, "11-lesson-activities", None, None, "lesson",
     "قلب الدرس: مبدّل المراحل الثلاث في أعلى الشاشة، ثم بطاقات الأنشطة المتاحة داخل المرحلة المختارة مع حالة كل نشاط"),
    (12, "12-teacher-dashboard", "teacher", "11-teacher-overview.png", "teacher",
     "بوابة المعلم (الأستاذ Hossam) — النظرة العامة: التقييم العام 4.9، الفصول والحصص 2، الاختبارات المنشورة 2، والطلاب المتابعون 38، مع أزرار «حصة تفاعلية» و«تحضير درس» و«إنشاء اختبار» و«الملف العام»"),
    (13, "13-teacher-courses", "teacher", "12-teacher-courses.png", "teacher",
     "«المقررات والمناهج» في بوابة المعلم: جدول المقررات المسندة مع رمز المقرر والصف والشعبة وأزرار التحضير والاختبار والمعرض والتصحيح"),
    (14, "14-teacher-classes", "teacher", "13-teacher-classes.png", "teacher",
     "«فصول المقررات والخصص»: شعبتا الصفين 10 و12 (PHY10-ALROWAD وPHY12-MINISTRY) مع عدد الطلاب المسجّلين (52 من 80 و36 من 50) وعدد الحصص وشارات «متبقي 88 يوماً / 74 يوماً»"),
    (15, "15-teacher-exams", "teacher", "14-teacher-exams.png", "teacher",
     "«استوديو الاختبارات»: اختباران مؤتمتان بنمط الوزارة (الفيزياء قوانين الحركة — الصف 10، والكيمياء الروابط الكيميائية — الصف 11) مع وسم المستوى (متوسط/متقدم) ونطاق الظهور (عام/خاص بصفك) وأزرار النسخ ومشاركة واتساب وتحرير الأسئلة"),
    (16, "16-teacher-planner", "teacher", "15-teacher-planner.png", "teacher",
     "«دفتر التحضير» الإلكتروني: خطتان محفوظتان (الروابط الكيميائية والتكافؤ — الكيمياء الصف 11، وقوانين نيوتن — الفيزياء الصف 10) مع زر «معاينة وطباعة A4»"),
    (17, "17-teacher-students", "teacher", "16-teacher-students.png", "teacher",
     "«طلابي ودعوة الصف»: جدول الطلاب المسجلين لدى المعلم مع إمكانية دعوة طلاب جدد"),
    (18, "18-teacher-resources", "teacher", "17-teacher-resources.png", "teacher",
     "«ملفي التعريفي والموارد»: الصفحة العامة للمعلم وموارده التعليمية"),
    (19, "19-teacher-print-area", None, None, "teacher",
     "ورقة الاختبار المطبوعة بمعيار الوزارة A4: الترويسة المتناظرة بالشعارين الرسميين وتذييل التوقيعات"),
    (20, "20-act-html-lesson", None, None, "activity",
     "النشاط 2 — الدرس التفاعلي HTML مفتوحاً داخل الدرس: النص المنسّق وصناديق المصطلحات والقوانين"),
    (21, "21-act-question-bank", None, None, "activity",
     "النشاط 4 — بنك أسئلة الكتاب: سؤال اختيار من متعدد بالخيارات أ/ب/ج/د ثم تغذية راجعة تشرح سبب صحة الجواب"),
    (22, "22-act-flashcards", None, None, "activity",
     "النشاط 5 — البطاقات التعليمية: بطاقة بمقاس 3:2 تُقلب بالنقر، مع عدّاد «التالي/السابق» وإشارة «انقر لقلب البطاقة»"),
    (23, "23-act-videos", None, None, "activity",
     "النشاط 6 — مشغل الفيديوهات: قائمة الشروحات المنتقاة، المشغل داخل المنصة، ونموذج التقييم والملاحظات"),
    (24, "24-act-classroom", None, None, "activity",
     "النشاط 7 — الفصل الافتراضي (OpenMAIC): وسم «غرفة صفية افتراضية»، مبدّل الإصدارات v1/v2، وزر ملء الشاشة"),
]


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 20), b""):
            h.update(c)
    return h.hexdigest()


def find_font(size: int):
    for name in ("arial.ttf", "segoeui.ttf", "tahoma.ttf", "DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(name, size)
        except Exception:  # noqa: BLE001
            continue
    return ImageFont.load_default()


def make_placeholder(path: Path, order: int, title_ar: str, caption_ar: str) -> None:
    """A clearly marked 'screenshot to be added' card (1440x950, landscape)."""
    W, H = 1440, 950
    img = Image.new("RGB", (W, H), (244, 247, 250))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W - 1, H - 1], outline=(199, 207, 216), width=6)
    d.rectangle([0, 0, W - 1, 130], fill=(27, 79, 138))
    f_title = find_font(52)
    f_small = find_font(32)
    f_tiny = find_font(26)
    f_cap = find_font(24)
    d.text((W // 2, 66), f"صورة الشاشة رقم {order}", font=f_title,
           fill=(255, 255, 255), anchor="mm")
    lines = [
        title_ar,
        "",
        "مكان محجوز لإضافة لقطة شاشة حقيقية",
        "Slot reserved for a real app screenshot",
    ]
    y = 260
    for line in lines:
        f = f_small if line else f_tiny
        if line:
            d.text((W // 2, y), line, font=f, fill=(31, 42, 55), anchor="mm")
        y += 82
    # wrap the caption onto at most 3 lines
    words, line, wrapped = caption_ar.split(), "", []
    for w in words:
        trial = (line + " " + w).strip()
        if len(trial) > 92:
            wrapped.append(line)
            line = w
        else:
            line = trial
    if line:
        wrapped.append(line)
    y += 40
    for seg in wrapped[:3]:
        d.text((W // 2, y), seg, font=f_cap, fill=(91, 102, 112), anchor="mm")
        y += 44
    d.text((W // 2, H - 66), "handbook/images/placeholders", font=f_tiny,
           fill=(120, 130, 140), anchor="mm")
    img.save(path, "PNG", optimize=True)


def resolve_source(role: str, fname: str) -> Path | None:
    """Strict exact-file resolution: never silently substitute a different shot."""
    cand = RAW / role / fname
    return cand if cand.is_file() else None


def main() -> None:
    IMGDIR.mkdir(parents=True, exist_ok=True)
    PH_DIR.mkdir(parents=True, exist_ok=True)
    for stale in list(IMGDIR.glob("*.png")):
        stale.unlink()
    for stale in list(PH_DIR.glob("*.png")):
        stale.unlink()

    entries, errors = [], []
    for order, slug, role, fname, section, caption in LIBRARY:
        out = IMGDIR / f"{slug}.png"
        entry = {"order": order, "slug": slug, "file": f"images/{slug}.png",
                 "section": section, "caption_ar": caption}

        if role is None:
            # placeholder slot
            ph = PH_DIR / f"{slug}.png"
            make_placeholder(ph, order, caption[:60], caption)
            shutil.copy2(ph, out)
            with Image.open(out) as im:
                w, h = im.size
            entry.update({
                "source": "placeholder", "capture_account": None, "capture_url": None,
                "sha256": sha256(out), "width": w, "height": h,
                "status": "PLACEHOLDER — replace with a real screenshot",
            })
            entries.append(entry)
            print(f"  [{order:2}] PLACEHOLDER  {slug}")
            continue

        src = resolve_source(role, fname)
        if src is None:
            errors.append(f"missing raw capture for {slug}: {role}/{fname}")
            continue
        with Image.open(src) as im:
            im.load()
            w, h = im.size
        data = json.loads((RAW / role / "_capture_log.json").read_text(encoding="utf-8")) \
            if (RAW / role / "_capture_log.json").is_file() else {}
        url = next((r.get("url") for r in data.get("records", [])
                    if r.get("id", "").split("-")[0] == src.name.split("-")[0]), None)
        if url is None:
            p2 = RAW / "_phase2.json"
            if p2.is_file():
                for recs in json.loads(p2.read_text(encoding="utf-8")).values():
                    hit = next((r for r in recs
                                if r.get("id") and src.name.startswith(r["id"][:2] + "-")), None)
                    if hit:
                        url = hit.get("url")
                        break
        shutil.copy2(src, out)
        entry.update({
            "source": f"handbook-live/raw/{role}/{src.name}",
            "capture_account": ACCOUNT_STUDENT if role == "student" else ACCOUNT_TEACHER,
            "capture_url": url,
            "sha256": sha256(out), "width": w, "height": h,
            "status": "LIVE CAPTURE",
        })
        entries.append(entry)
        print(f"  [{order:2}] LIVE         {slug}  <- {role}/{src.name} ({w}x{h})")

    manifest = {
        "title_ar": "سجل صور الشاشة المعتمد لدليل منصة LMS Yemen",
        "source": "لقطات حية من التطبيق قيد التشغيل (localhost:3000)",
        "accounts": {"student": ACCOUNT_STUDENT, "teacher": ACCOUNT_TEACHER},
        "image_count": len(entries),
        "live_count": sum(1 for e in entries if e["status"] == "LIVE CAPTURE"),
        "placeholder_count": sum(1 for e in entries if e["source"] == "placeholder"),
        "images": sorted(entries, key=lambda e: e["order"]),
        "errors": errors,
    }
    (IMGDIR / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nimages={manifest['image_count']} live={manifest['live_count']} "
          f"placeholder={manifest['placeholder_count']} errors={len(errors)}")
    for e in errors:
        print("  ERROR:", e)


if __name__ == "__main__":
    main()
