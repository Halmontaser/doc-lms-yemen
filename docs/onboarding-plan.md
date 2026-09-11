# LMS Administrator Onboarding Plan

## Purpose

This plan gives course administrators a controlled path to prepare course data, verify lesson delivery, connect classrooms, and hand off support. It assumes interactive lesson documents remain hosted in the `courses` bucket and are mapped through course metadata.

| Stage | Administrator action | Completion evidence |
| --- | --- | --- |
| Course preparation | Confirm the course record has `subject_code`, `htmlfolder`, unit metadata, and lesson codes. | The metadata-to-HTML resolver preview points to the intended course directory. |
| Content validation | Open representative HTML lessons, printed pages, book questions, and videos before publishing. | HTML links load from the source document, page one aligns with the printed start page, and questions/videos are readable. |
| Classroom connection | Attach or validate classroom identifiers at lesson level. | The classroom activity opens the intended class without exposing unrelated course data. |
| Access review | Set lesson availability and confirm only approved audience rules are active. | An administrator review records the intended visibility and any public promotion window. |
| Support handoff | Record owner, course version, source import ID, known exceptions, and rollback contact. | The course has a concise support record for future incidents or reimports. |

## First-Run Checklist

Administrators should begin with one representative lesson per course, especially a lesson with an HTML document and a printed-page range that starts after page one. They should confirm the HTML document opens at its original URL, its internal links work, and the first visible book page uses the intended offset. They should then validate a book question, a multiple-choice test question, and a video rating interaction before enabling the course for students.

## Escalation Rule

When the metadata route is missing or the source asset does not exist, administrators should stop publication and record the course identifier, `subject_code`, `htmlfolder`, lesson code, and expected source file. They should not create a cross-course fallback path as a temporary workaround.
