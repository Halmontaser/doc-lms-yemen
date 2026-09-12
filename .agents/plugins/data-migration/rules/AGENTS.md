---
description: Instructions for importing legacy data, like official question bank CSVs.
always_on: true
---

# Data Migration Plugin

This plugin contains scripts for migrating legacy datasets into the `lms_yemen` Supabase database.

## Official Questions Import

When you need to import the official quizzes and questions from CSV files (`questions_with_details.csv` and `questions_with_details_lesson.csv`), run the script provided in this plugin.

It automatically maps legacy course slugs (e.g. `nahw11p2`) to the current database `courses` format (e.g. `nhw11p2`), attaches quizzes to `unit` or `lesson` parent types correctly, and marks the activities with `data: { variant: 'official' }`.

**Execution:**
From the workspace root, run:
`npx tsx .agents/plugins/data-migration/scripts/import-questions.ts`

Note: It uses idempotent logic. Running it multiple times safely skips quizzes that have already been created for a given unit/lesson.

## Official Quiz Viewer UI

Because official quizzes are considered special entities, their UI rendering component is also stored inside this plugin.

If the user wants to render an official quiz, use the `OfficialQuizViewer` component located at:
`.agents/plugins/data-migration/ui/OfficialQuizViewer.tsx`

This component is fully self-contained and implements the "Practice" vs "Test" modes along with immediate feedback mechanisms similar to standard test preparation platforms. You can dynamically import or directly link this component in the main LMS app when rendering activities with `data: { variant: 'official' }`.
