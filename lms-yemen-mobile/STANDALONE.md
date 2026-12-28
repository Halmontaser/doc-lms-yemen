# LMS Yemen Mobile — standalone new app

This app lives in its own folder and runs independently from the old web app and old lms-yemen-expo.

## How it runs
- Expo SDK 54 app: `lms-yemen-mobile/`
- Own `package.json` + `node_modules` + `package-lock.json`.
- Own assets: `lms-yemen-mobile/assets/`.
- Own source: `lms-yemen-mobile/src/` (theme, data, screens, services, features).
- No imports from the old web `src/` or old `lms-yemen-expo`.

## Visual template
- `template-preview.html` is self-contained: it references only local `assets/` and public R2/YouTube/PhET URLs.
- The old web app and the new template can run at the same time without conflicts.

## Verification
Run from this folder:
- `node agents/run-all-agents.cjs` — all readiness agents.
- `node visual-test.cjs` — Playwright screen test.
- `node node_modules/typescript/bin/tsc --noEmit` — typecheck.
- `npx expo export --platform android --no-bytecode` — bundle check.
