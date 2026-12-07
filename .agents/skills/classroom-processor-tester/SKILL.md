---
name: classroom-processor-tester
description: Process, migrate, inventory, and test interactive OpenMAIC virtual classrooms (`classdata.json`, R2 `media/` & `audio/` buckets, external `open.maic.chat` asset migration, offline classroom zip bundles, and end-to-end player rendering) in LMS Yemen. Use when processing new classroom batches, fixing broken audio/images in classrooms, verifying offline classroom downloads, or testing classroom playback across web and Android WebView.
---

# Classroom Processor & Tester Agent

Use this skill whenever processing, migrating, auditing, or testing interactive classrooms (`classdata.json` + OpenMAIC scenes + R2 media/audio) in `lms_yemen`.

---

## Core Architecture & File Map

- **Classroom Inventory & Storage Paths:** [`src/lib/classroomInventory.ts`](file:///E:/Books/lms_yemen/src/lib/classroomInventory.ts) (class prefix indexing, TTS storage classification, manifest lookups)
- **External MAIC Media Migration Engine:** [`src/lib/maicMediaMigration.ts`](file:///E:/Books/lms_yemen/src/lib/maicMediaMigration.ts) (URL extraction, asset buffer validation, manifest rewriting to R2 relative paths)
- **CLI Batch Migration Runner:** [`scripts/migrate-maic-media-to-r2.ts`](file:///E:/Books/lms_yemen/scripts/migrate-maic-media-to-r2.ts)
- **Curriculum Classroom Mapping Script:** [`scripts/map-classrooms.ts`](file:///E:/Books/lms_yemen/scripts/map-classrooms.ts) (`class_{subSlug}_u{unit}l{lesson}.json`)
- **Offline Resolver & Player:**
  - [`src/modules/local-players/localClassroomResolver.ts`](file:///E:/Books/lms_yemen/src/modules/local-players/localClassroomResolver.ts)
  - [`src/modules/local-players/LocalClassroomPlayer.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/LocalClassroomPlayer.tsx)
  - [`src/modules/local-players/openmaic/viewer/ClassroomViewer.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/openmaic/viewer/ClassroomViewer.tsx)
  - [`src/components/renderers/ClassroomViewer.tsx`](file:///E:/Books/lms_yemen/src/components/renderers/ClassroomViewer.tsx)

---

## Workflow 1: Classroom Processing & Auditing

> [!NOTE]
> **All existing classrooms have already been processed by [`scripts/migrate-maic-media-to-r2.ts`](file:///E:/Books/lms_yemen/scripts/migrate-maic-media-to-r2.ts).**
> **SKIP bulk MAIC media migration by default.** Only run [`migrate-maic-media-to-r2.ts`](file:///E:/Books/lms_yemen/scripts/migrate-maic-media-to-r2.ts) with a scoped `--only-prefix=<prefix>` flag when an explicit new batch of classrooms containing external `open.maic.chat` URLs is added.

1. **Map Newly Generated Classrooms to Course Hierarchy (when local JSONs exist):**
   ```powershell
   npx tsx scripts/map-classrooms.ts
   ```

2. **(Opt-In Only — New Unmigrated Batches) Dry-Run & Scoped Media Migration:**
   ```powershell
   npx tsx scripts/migrate-maic-media-to-r2.ts --dry-run --only-prefix=<new_prefix> --report=media-audit.json
   npx tsx scripts/migrate-maic-media-to-r2.ts --rewrite-manifest --include-audio --only-prefix=<new_prefix> --concurrency=6
   ```

3. **Check Verification Standards:**
   - Every `media/` image/video referenced by slide canvas elements must resolve relative to its classroom root cleanly.
   - Offline resolution must prefer locally cached assets in `localClassroomResolver.ts` and revoke object URLs on unmount cleanly.
   - Loading transitions inside [`ClassroomViewer.tsx`](file:///E:/Books/lms_yemen/src/components/renderers/ClassroomViewer.tsx), [`LocalClassroomPlayer.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/LocalClassroomPlayer.tsx), and [`InteractiveScene.tsx`](file:///E:/Books/lms_yemen/src/modules/local-players/openmaic/viewer/InteractiveScene.tsx) must render `<GifLoader />` with offline-safe `toSafeAssetUrl('/splash-anim.gif')`.

---

## Workflow 2: Automated & Live Classroom Verification

Run all four classroom verification suites after any classroom processing, manifest rewrite, or player change:

1. **Migration & Manifest Rewrite Unit Tests:**
   ```powershell
   npx tsx --test tests/maic-media-migration.test.ts
   ```
2. **Offline Download Pipeline & Resolver Tests:**
   ```powershell
   npx tsx --test tests/classroom-download-pipeline.test.ts tests/mobile-offline-local-players.test.ts
   ```
3. **Activity Path & Rendering Tests:**
   ```powershell
   npx tsx --test tests/rendering-paths.test.ts tests/unit-offline-sync.test.ts
   ```
4. **Live Class Management & Production Typecheck:**
   ```powershell
   npx tsc --noEmit
   npx tsx --test tests/teacher-class-management.test.ts
   ```

## Stop & Report Policy

- **Never mark classrooms verified until all targeted test suites pass cleanly after the final edit.**
- Report: processed prefix/subject counts, migrated vs. already-present media/audio counts, skipped/corrupt assets from `media-migration-report.json`, and exact test counts/failures.
