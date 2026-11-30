# ⚙️ حقيبة الأدوات البرمجية والأتمتة لإنتاج الشروحات المرئية
# LMS Yemen Tutorial Automation & Video Production Toolkit

> تتيح هذه الحزمة توليد أصوات الشروحات آلياً باللغة العربية (TTS)، تسجيل تفاعل الشاشات بسلاسة واحترافية عبر متصفح MCP، وتطبيق مؤثرات الموشن جرافيكس واستبدال الصوت بالصوت البشري فائق النقاء في ثوانٍ معدودة.

---

## 📁 محتويات الحقيبة البرمجية

| الملف | الوظيفة | التقنية المستخدمة |
|---|---|---|
| `generate_tutorial_tts.py` | توليد الصوت الآلي الطبيعي للشروحات واستبداله بالصوت البشري | Python 3 + Edge-TTS + FFmpeg |
| `render_tutorial_videos.py` | رندرة الـ 9 حلقات (16:9) و19 ريلز عمودي (9:16) والتحقق عبر `ffprobe` | Python 3 + Pillow (`libraqm`) + FFmpeg |
| `capture_hyperframe_walkthrough.js` | تسجيل الشاشة وتفاعل الفأرة الانسيابي بدقة 60 إطار | Playwright / Node.js Browser MCP |
| `remotion_overlay_template.tsx` | قالب موشن جرافيكس للخط العربي، الشارات، وشريط التقدم | React + Remotion |
| `ReelSafeFrame.tsx` | إطار الأمان الموحد ومنحنى الحركة `EASE_OUT` لمكوّنات الريلز | React + Remotion |
| `LmsYemOverviewReel.tsx` | مكوّن Remotion السينمائي لحلقة النظرة العامة (EP00) | React + Remotion |
| `LmsYemDeepTutorReel.tsx` | مكوّن Remotion التفاعلي لـ DeepTutor والـ Confetti (EP05) | React + Remotion |
| `LmsYemTeacherReel.tsx` | مكوّن Remotion للوحة المعلم وورقة A4 والمحفظة (EP06) | React + Remotion |
| `LmsYemClassroomReel.tsx` | مكوّن Remotion لمشغل الجلسات Light Mode (EP08) | React + Remotion |

---

## 🚀 التثبيت والمتطلبات السريعة

### 1. تثبيت مكتبات بايثون لتوليد الصوت:
```powershell
pip install edge-tts
```

### 2. تثبيت مكتبات المتصفح الآلي (Playwright):
```powershell
npm install playwright
npx playwright install chromium
```

---

## 🎙️ دليل توليد الصوت والتبديل الساخن (Audio Engine)

### أ. توليد الصوت الآلي الفوري لجميع المشاهد (Baseline TTS):
يقوم السكريبت بقراءة نصوص الشروحات المشكولة وتوليد ملفات MP3 نقية بصوت `ar-YE-MaryamNeural` أو `ar-SA-HamedNeural`:
```powershell
python "tutorial/05_AUTOMATION_TOOLKIT/generate_tutorial_tts.py" --synthesize-all
```
ستجد الملفات الصوتية محفوظة داخل:
`tutorial/05_AUTOMATION_TOOLKIT/audio_tracks/`

### ب. توليد مشهد صوتي محدد:
```powershell
python "tutorial/05_AUTOMATION_TOOLKIT/generate_tutorial_tts.py" --scene EP01_SC_01
```

### ج. التبديل الساخن بالصوت البشري دون إعادة رندرة الفيديو (Hot-Swap Remux):
عندما يسجل المعلم صوته الحقيقي عبر المايك، استبدل الصوت في الفيديو خلال 3 ثوانٍ فقط:
```powershell
python "tutorial/05_AUTOMATION_TOOLKIT/generate_tutorial_tts.py" --remux --video "raw_screen.mp4" --audio "ep01_human_voice.wav" --output "master_tutorial_final.mp4"
```

---

## 📹 دليل تسجيل الشاشة التلقائي (Browser MCP Automation)

### لتسجيل مقطع ريلز عمودي (9:16 Shorts/TikTok):
```powershell
node "tutorial/05_AUTOMATION_TOOLKIT/capture_hyperframe_walkthrough.js" --format=reels --url=http://localhost:5173
```

### لتسجيل شرح عريض لليوتيوب (16:9 1080p) أو مع إظهار المتصفح (`--headed`):
```powershell
node "tutorial/05_AUTOMATION_TOOLKIT/capture_hyperframe_walkthrough.js" --format=youtube --url=http://localhost:5173
```
يعمل السكريبت في الوضع الخفي (Headless) افتراضياً، وأضف `--headed` لمتابعة المتصفح حياً. يتم حفظ المقاطع داخل `recorded_videos/`.

---

## 🎨 دمج الموشن جرافيكس عبر Remotion

قبل الرندرة في مشروع Remotion مستقل، اربط أو انسخ `marketing/handbook/images` و`tutorial/05_AUTOMATION_TOOLKIT/audio_tracks` داخل مجلد `public/` الخاص بمشروع Remotion لتعمل مسارات `staticFile(...)` بسلاسة.

لاستخدام قالب `remotion_overlay_template.tsx` أو أي مكوّن ريلز:
```tsx
import { TutorialMotionOverlay } from './remotion_overlay_template';

export const MyViralReel = () => {
  return (
    <>
      {/* طبقة فيديو الشاشة المسجل */}
      <Video src="recorded_videos/screen_walkthrough.mp4" />
      {/* طبقة المؤشرات والنصوص المتحركة العربية */}
      <TutorialMotionOverlay
        badgeText="⚡ تَعْلِيمٌ حَقِيقِيٌّ أُوفْلَايْن"
        accentColor="#0284c7"
      />
    </>
  );
};
```

---

## 🎬 رندرة الفيديوهات الكاملة والتحقق عبر FFprobe (`render_tutorial_videos.py`)

يقوم سكريبت `render_tutorial_videos.py` بتجميع لقطات المنصة الحقيقية مع طبقات الشرح العربي RTL (`Pillow libraqm`) وحركة الكاميرا الانسيابية ومطابقة زمن المسارات الصوتية لإخراج جميع ملفات MP4 (9 حلقات عريضة `16:9` + 18 ريلز فيروسي + ريلز مختبري Google Play `EP09` عمودي `9:16`):

```powershell
# عرض قائمة الـ 28 فيديو ومسارات الصوت المرتبطة بها
python "tutorial/05_AUTOMATION_TOOLKIT/render_tutorial_videos.py" --list

# رندرة حلقة أو ريلز محدد (مثال: دعوة مختبري Google Play)
python "tutorial/05_AUTOMATION_TOOLKIT/render_tutorial_videos.py" --episode EP09

# رندرة السلسلة الكاملة (28 ملف MP4 داخل rendered_videos/masters و rendered_videos/reels)
python "tutorial/05_AUTOMATION_TOOLKIT/render_tutorial_videos.py" --all

# التحقق الآلي من سلامة الصوت والصورة والتزامن لكل ملفات MP4 عبر ffprobe
python "tutorial/05_AUTOMATION_TOOLKIT/render_tutorial_videos.py" --verify-outputs
```
