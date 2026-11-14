# Enhance and Deploy via Vercel Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Enhance Vercel configuration, serverless API routing, and the GitHub Actions deployment workflow with pre-flight verification gates and caching, then deploy the fully tested application to Vercel production with automated live smoke tests.

**Architecture:** 
1. Client SPA with Vite and PWA service worker configured with precise HTTP caching and security headers in `vercel.json` to prevent stale client caching and accelerate asset delivery.
2. Serverless API on Vercel (`api/index.ts`) with hardened middleware routing in `api/_lib/moe_supervision_router.ts` ensuring clean execution without middleware hangs.
3. Automated GitHub Actions workflow (`.github/workflows/deploy-vercel.yml`) equipped with npm caching, pre-deployment quality gates (`npm run test:copyright` and `npm run build`), and post-deployment health and live HTTP 200 checks.

**Tech Stack:**
- Vercel CLI (v64+) & Vercel Serverless Functions (Node.js 22 runtime)
- GitHub Actions CI/CD (`.github/workflows/deploy-vercel.yml`)
- Vite 6 SPA + `@vite-pwa` Service Worker
- Express 4.x / Supabase JS Client v2 / TypeScript

**Spec:** User request: `/plan now please enhence and deploy using workflow vercel`

---

## Global Constraints

- Never modify protected student or teacher core files (`src/App.tsx`, `CourseViewerV2`, `LessonActivityViewer`, `OfficialQuizViewer`, `AuthContext`).
- Keep all existing test suites passing (`test:copyright`, `tests/moe-supervision.test.ts`, `scripts/evaluate-supervisor-workflow.ts`).
- Ensure all Vite build steps finish with 0 errors and zero unhandled browser imports.
- Maintain production URL stability (`https://lms-yemen.vercel.app`).

## Review Focus

1. **PWA Service Worker Stale Cache**: Browser caches `sw.js` indefinitely if headers are omitted. Solution: enforce `Cache-Control: public, max-age=0, must-revalidate` in `vercel.json`.
2. **Serverless Middleware Parameter Mismatch**: `api/index.ts` calls `registerMoeSupervisionRoutes(app, getSupabaseAdmin, authenticateUser)` while router signature expects `(app, optionalAuthMiddleware)`. Solution: normalize parameters to prevent serverless function hangs.
3. **Build Warnings on Node Modules in Browser**: `src/data/courses-cache.ts` imports `node:fs` which triggers Vite externalization warnings. Solution: use dynamic runtime resolution with `@vite-ignore`.
4. **Deploying Broken Commits**: Deploying directly to Vercel without pre-flight test verification risks pushing broken bundles. Solution: add automated test and build verification gate to `.github/workflows/deploy-vercel.yml`.
5. **Post-Deployment Verification**: Ensuring deployment is verified live via both API health (`/api/health`) and root UI response.

---

## Tasks

### Task 1: Enhance Vercel Configuration & Header Caching (`vercel.json`)

**Files:**
- Modify: `vercel.json`

**Interfaces:**
- Consumes: Vercel routing rules and headers specification.
- Produces: Optimized `vercel.json` with immutable asset caching, PWA update headers, and security headers.

- [ ] **Step 1: Inspect and update `vercel.json` with production headers**
  Add headers for:
  - `/sw.js` and `/registerSW.js`: `Cache-Control: public, max-age=0, must-revalidate`
  - `/assets/(.*)`: `Cache-Control: public, max-age=31536000, immutable`
  - Global security headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
  Keep existing rewrites for `/api/(.*)`, `/courses/(.*)`, `/course/(.*)`, and `/(.*)`.

- [ ] **Step 2: Validate JSON syntax**
  Run: `node -e "JSON.parse(fs.readFileSync('vercel.json'))"`
  Expected: Success without syntax error.

---

### Task 2: Harden Serverless Route Registration (`api/_lib/moe_supervision_router.ts`)

**Files:**
- Modify: `api/_lib/moe_supervision_router.ts:264-275`

**Interfaces:**
- Consumes: Express app and optional middlewares from `api/index.ts`.
- Produces: Resilient route registration supporting both `(app, auth)` and `(app, getSupabaseAdmin, authenticateUser)`.

- [ ] **Step 1: Update `registerMoeSupervisionRoutes` signature and middleware resolution**
  Update signature:
  ```typescript
  export function registerMoeSupervisionRoutes(app: any, getSupabaseAdminOrAuth?: any, optionalAuthMiddleware?: any) {
    const router = Router();
    const auth = optionalAuthMiddleware || 
      (typeof getSupabaseAdminOrAuth === 'function' && getSupabaseAdminOrAuth.length >= 3 ? getSupabaseAdminOrAuth : ((_req: any, _res: any, next: any) => next()));
  ```
  Ensure routes pass authentication cleanly without stalling or throwing errors.

- [ ] **Step 2: Verify unit tests pass**
  Run: `npx tsx tests/moe-supervision.test.ts`
  Expected: 10/10 tests pass.

---

### Task 3: Clean Up Browser Externalization Warnings (`src/data/courses-cache.ts`)

**Files:**
- Modify: `src/data/courses-cache.ts:85-102`

**Interfaces:**
- Consumes: Node filesystem when in SSR / CLI context, browser fetch when in client context.
- Produces: Clean Vite production build with zero warnings about externalized Node modules.

- [ ] **Step 1: Update dynamic import in `src/data/courses-cache.ts`**
  Use dynamic string variables with `/* @vite-ignore */` for `node:fs` and `node:path` so Vite does not flag them during client compilation.

- [ ] **Step 2: Run production build check**
  Run: `npm run build`
  Expected: Build succeeds without `Module "node:fs" has been externalized` warning.

---

### Task 4: Enhance GitHub Actions Deployment Workflow (`.github/workflows/deploy-vercel.yml`)

**Files:**
- Modify: `.github/workflows/deploy-vercel.yml`

**Interfaces:**
- Consumes: Push events to `main` and `workflow_dispatch`.
- Produces: Automated pipeline with npm cache, pre-flight test/build gates, Vercel production deployment, and post-deployment live verification.

- [ ] **Step 1: Add dependency caching & pre-flight quality checks to `deploy-vercel.yml`**
  - Enable `cache: 'npm'` in `actions/setup-node@v4`.
  - Add `Install Dependencies` (`npm ci --ignore-scripts || npm install --ignore-scripts`).
  - Add `Quality Gate` step:
    ```bash
    npm run test:copyright
    npm run build
    ```
  - Enhance deployment command with standard `--prod --yes --token=${{ secrets.VERCEL_TOKEN }}`.
  - Add post-deploy health check verifying both `https://lms-yemen.vercel.app/api/health` and `https://lms-yemen.vercel.app/` (HTTP 200).

- [ ] **Step 2: Validate YAML syntax**
  Run: `npx yaml-lint .github/workflows/deploy-vercel.yml` or PowerShell syntax check.

---

### Task 5: Pre-Deployment Full Test & Build Verification Gate

- [ ] **Step 1: Run complete copyright compliance suite**
  Run: `npm run test:copyright`
  Expected: 18/18 tests pass.

- [ ] **Step 2: Run full MoE supervision test suite**
  Run: `npx tsx tests/moe-supervision.test.ts`
  Expected: 10/10 tests pass.

- [ ] **Step 3: Run live supervisor end-to-end evaluation**
  Run: `npx tsx scripts/evaluate-supervisor-workflow.ts`
  Expected: All 9 steps pass 100% cleanly.

- [ ] **Step 4: Execute production build**
  Run: `npm run build`
  Expected: Clean build in `dist/` with valid `dist/index.html` and assets.

---

### Task 6: Commit and Deploy via Vercel Workflow

- [ ] **Step 1: Stage and commit all changes**
  Stage only relevant files:
  ```bash
  git add vercel.json .github/workflows/deploy-vercel.yml api/_lib/moe_supervision_router.ts src/components/MoeSupervision/ src/data/courses-cache.ts src/pages/Dashboard.tsx src/services/moeSupervisionService.ts src/utils/curriculumTaxonomy.ts vite.config.ts
  git commit -m "feat(moe): enhance supervisor portal dynamic tabs, CRUD amendments, and vercel deployment workflow"
  ```

- [ ] **Step 2: Push to `main` branch to trigger the GitHub Actions Vercel deployment**
  Run: `git push origin main`
  Expected: Successfully pushed to GitHub `origin/main`.

- [ ] **Step 3: Stream and verify GitHub Actions deployment run**
  Run: `gh run list --workflow=deploy-vercel.yml -L 1` and `gh run watch <run-id>`
  Expected: Workflow run completes with `conclusion: success`.

- [ ] **Step 4: Verify production deployment live**
  Verify HTTP 200 status on `https://lms-yemen.vercel.app` and `https://lms-yemen.vercel.app/api/health`.
