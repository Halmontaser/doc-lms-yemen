# Features — how to add a new feature

1. Add an entry to `featureManifests.ts` with `id`, `nameAr`, `route`, `status`, `templateScreen`, `expoScreen`, and required `backend` codes.
2. Create the HTML template screen inside `template-preview.html` (or a component screen in `src/screens/`).
3. Create the Expo screen in `src/screens/` and wire it in `App.tsx` plus the More sheet if it is secondary.
4. If the feature is gated, add it to `src/services/featureService.ts` (FEATURES) with enabled/locked/cost/subscription flags.
5. If it uses points, add rules to `src/services/pointsService.ts`.
6. If it works offline, use `src/services/offlinePlayer.ts` for caching.
7. Run the agents from `lms-yemen-mobile/agents/` to verify coverage, quality, and build readiness.

Current counts:
- ready: see `READY_COUNT` in `featureManifests.ts`
- stub: see `STUB_COUNT`
- missing: see `MISSING_COUNT`
