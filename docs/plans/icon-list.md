# Icon Registry — LMS Yemen Mobile

Source of truth: `lms-yemen-mobile/src/theme/icons.ts`.
Icons are the **same ones chosen before** in the old platform (`src/lib/subjectIcons.ts`, `src/lib/kidTheme.ts`, `src/features/core/features.config.ts`), now centralized for the new app.

## Activity icons

| Activity | Emoji | Old lucide | Ionicons (native) | Tint |
| --- | --- | --- | --- | --- |
| فيديو شرح الدرس | 🎬 | Video | videocam | ocean |
| الحصة الافتراضية | 🏫 | School | school | green |
| الكتاب المدرسي | 📖 | BookOpen | book | ocean |
| الدرس التفاعلي | 💻 | Monitor | desktop | purple |
| الشرائح والعروض | 📊 | Presentation | easel | gold |
| البطاقات التعليمية | 🃏 | Layers | layers | gold |
| المعمل الافتراضي | 🔬 | FlaskConical | flask | green |
| الألعاب التعليمية | 🎮 | Gamepad2 | game-controller | rose |
| التمارين والأنشطة | ✏️ | Lightbulb | bulb | ocean |
| الاختبار التقييمي | 📝 | ClipboardCheck | clipboard | purple |
| التحديات التنافسية | 🏆 | Trophy | trophy | gold |
| حلول الكتاب | 📘 | BookOpenCheck | book | green |
| الاختبار الوزاري | 🎓 | ShieldCheck | shield-checkmark | ocean |
| المعلم الذكي | 🧠 | Bot | chatbubble-ellipses | purple |
| ملاحظاتي | 📝 | FileText | document-text | gold |
| سهرة مذاكرة | 🎉 | Timer | time | rose |
| تحميل أوفلاين | 📥 | Download | download | green |

## Feature icons (Feature Manager)

| Feature | Emoji | Old lucide |
| --- | --- | --- |
| student-tracking | 📈 | Activity |
| social-hub | 👥 | MessagesSquare |
| chat | 💬 | MessageSquare |
| study-party | ⏱️ | Timer |
| deeptutor | 🧠 | Bot |
| classroom | 🏫 | School |
| almotahib | 🛡️ | ShieldCheck |
| book-solutions | 📘 | BookOpenCheck |
| flashcards | 🃏 | Layers |
| contacts | 👥 | Users |
| teacher-dashboard-v2 | 📊 | LayoutDashboard |

## Subject & grade icons
- Subject emojis come from `kidTheme.ts` (`SUBJECT_EMOJI`): 🕌 📖 🔢 🔬 ⚛️ 🧪 🧬 📿 🇾🇪 📜 🌍 🌏 🏘️ 🌐 ✍️ 📝 💚 ⚖️ 💬 🌙 📚 🗺️ 🌳 🏛️ 🏺 🌿 💻.
- Grade emojis (`GRADE_EMOJI`): Grade 7 🌟 · Grade 8 💫 · Grade 9 🔥 · Grade 10 ⚡ · Grade 11 🎯 · Grade 12 👑.

## Platform capabilities

| Capability | Emoji | Old lucide | Status |
| --- | --- | --- | --- |
| إدارة الميزات | 🧩 | LayoutDashboard | ✅ supported |
| قفل وإخفاء الأنشطة | 🔒 | Lock | ✅ supported (`locked` / `hidden`) |
| إدارة التتبع | 📈 | Activity | ✅ stub ready |
| التسجيل والمقاعد | 🎟️ | Users | ✅ mock ready |
| تقدم الطلاب | 🏆 | Trophy | ✅ ready |
| الإشعارات | 🔔 | Bell | ✅ ready |
| الإعلانات | 📢 | Megaphone | ✅ ready |

