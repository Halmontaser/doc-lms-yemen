# Rendering Data Evidence

The published course manifest at `https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/adb12p1_final.json` confirms the production course shape used by the renderer. The manifest exposes `subject_code: "adb12p1"`, `htmlfolder: "adab12p1"`, and `page_offset: 2`. Its lessons provide complete codes such as `u1l1`, use printed-book page numbers such as `start_page: 9`, and may leave `lesson_html` as `null`.

The final resolver must therefore use the course-level `htmlfolder` to select the relevant HTML course directory and retain the complete lesson code when deriving a filename. The printed-page resolver must account for both the lesson start page and the course page offset rather than assuming exported page names use absolute textbook pages.

Source: [published `adb12p1` course manifest](https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/adb12p1_final.json), inspected 2026-08-24.
