---
name: engyup-integration
description: Connect/fix the engyup (English courses) integration — partner API, lesson mapping, media resolution, production deploy.
---
# Engyup (English courses) integration

The LMS (`lms_yemen`) embeds the external **engyup** app (interactive English learning, 21 activity types) as a lesson activity. The LMS is the **partner**; engyup is the provider.

## Architecture

- `LessonActivityViewer` `case 'engyup'` → `<EngyupLesson>` (in `src/components/ActivityRenderers.tsx`).
- `EngyupLesson` → `POST /api/engyup/embed-token` (backend `server.ts` + `api/index.ts`).
- Backend: resolve `lessons.metadata.engyup_lesson_id` → call engyup `POST /api/partner/embed-token` + `GET /api/partner/lessons/:id/activities` (both `X-API-Key` = `.env` `ENGYUP_API_KEY`) → reshape rows to `ActivityNode[]` and resolve media → return `{ embed_url (absolute), activities }`.
- `EngyupLesson` loads the iframe (`embed_url`) and posts `ENGYUP_INIT { context, data:{activities} }`; listens for `ENGYUP_READY`/`ENGYUP_ACTIVITY_COMPLETE`/`ENGYUP_COMPLETED`/`ENGYUP_EXIT`.

## Env

- `ENGYUP_URL` — `https://engy-up.vercel.app` (prod) or `http://localhost:3001` (local WSL dev).
- `ENGYUP_API_KEY` — partner key `477afd4d…` (registered as `lms-yemen-com` in engyup Supabase `partner_apps`).
- `ENGYUP_MEDIA_CDN` — `https://pub-97a5f93c54924fc18c9d3cbedfd29066.r2.dev`.

## Lesson mapping

`scripts/map-engyup-lessons.cjs` writes `metadata.engyup_lesson_id` by matching grade→"Grade N", module `order_index`, lesson title. Dry-run by default; `node scripts/map-engyup-lessons.cjs --apply` to write. ~478/627 English lessons map; the rest (vocab lists, reviews, unit openers) have no engyup counterpart.

## Gotchas

- **Media**: engyup `content` uses relative `/media/…` paths; the R2 layout has NO `/media` segment — the backend strips `/media` and prefixes `ENGYUP_MEDIA_CDN`. Also normalizes `/media bucket/` (a space-typo in engyup's data). engyup's own `getMediaUrl` keeps `/media` (→404), so don't rely on it for partner embeds.
- **401 partner API**: `partner_apps` is RLS service-role-only; if the deployed engyup falls back to its anon key it 401s every request. Set `SUPABASE_SERVICE_ROLE_KEY` in engyup's Vercel env.
- **iframe blocked**: engyup `vercel.json` had `X-Frame-Options: deny` — must be `Content-Security-Policy: frame-ancestors *` for the embed to load.
- **engyup player crash**: `LessonPlayer.tsx` dereferenced `currentActivity.instruction` while `null` at the intro slide (`activityIndex === -1`, and `instructionExpanded` defaults `true`). Fixed with an `&& currentActivity` guard. If the embed spins or throws on load, check this.
- **LMS `/api` whole-function crash**: `api/index.ts` must NOT statically `import` a top-level `api/*.ts` helper — Vercel treats every top-level `api/` file as a standalone serverless function, so it isn't bundled into `index.ts` → `ERR_MODULE_NOT_FOUND` → `FUNCTION_INVOCATION_FAILED` on **every** route. Helpers belong in `api/_lib/`; and the `legacy_endpoints` import is now a defensive dynamic `import().catch()` so a missing file can't take the whole backend down.

## Deploy

- **engyup source**: WSL `Ubuntu-24.04` at `/home/harby/projects/engyup`. Deploy: `npx vercel --prod` (needs node PATH `~/.nvm/versions/node/v24.18.0/bin`). Team: `halmontasers-projects`.
- **LMS source**: deployed under a DIFFERENT Vercel team (`team_WzUImL2Y2GFVEhF7s1gjsqG9`) — NOT `halmontasers-projects` and NOT the `harbypeace` GitHub remote. Local repo commits don't auto-reach production; the deploy source must be updated manually. Production env must include `ENGYUP_URL`, `ENGYUP_API_KEY`, `ENGYUP_MEDIA_CDN`.
