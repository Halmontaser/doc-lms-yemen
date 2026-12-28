# LMS Yemen Mobile — new mobile app (template phase)

A new standalone Expo app in its own folder. The old `lms-yemen-expo` and web `src` are NOT touched.

## See the template

Open `template-preview.html` in a browser (or on a phone) to review the visual interface before integration.

## Run the Expo template

```bash
npm install
npx expo start
```

## What is inside

- `App.tsx` — entry point, screen switching.
- `src/theme/tokens.ts` — colors, spacing, radii, font (from `lms-yemen-logo.svg`).
- `src/components/` — `AppShell`, `BottomNav`, `Chip`, `CourseCard`, `ProgressRing`, `Sheet`.
- `src/screens/` — `HomeScreen`, `CoursesScreen`, `ProgressScreen`, `ProfileScreen`.
- `assets/logo.svg` — the official logo.

## Philosophy

Context-only UI · anticipatory home · autohide chrome · dynamic layout · small chips/cards/sheets · Arabic RTL first · no overload.

## Status

Template only. Data/API integration comes after template approval.
