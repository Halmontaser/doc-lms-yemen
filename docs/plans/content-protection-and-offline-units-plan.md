# Content Protection & Encrypted Offline Units — Plan & Runbook

> Status: **implemented in-repo (feature-flagged off by default)** · infra flip required for production enforcement
> Branch/scope: `main`, workspace `E:\Books\lms_yemen`

## 1. Goal

Stop mass scraping/copy/redistribution of the Yemen curriculum and let students use
**downloaded units offline** without the content being sniffable or portable:

1. **Anti-scraping** — authenticated/signed content access, rate limiting, forensic
   deterrents, no public question-bank answers, audit logging.
2. **Offline units** — encrypted-at-rest, device-bound, quota-limited (1 unit/week),
   with an offline player that decrypts only in memory.
3. **No performance regression** — WebCrypto AES-GCM (hardware-accelerated), short-TTL
   presigned URLs (no proxy overhead), pre-packaged bundles, decryption on render only.

## 2. Threat model (what we found)

| # | Hole | Severity |
|---|------|----------|
| 1 | Curriculum **page images** live in a **public** R2 bucket with predictable keys `{subject}/{unit}/{lesson}/page-{N}-w{width}.webp` → trivial `wget` harvest. | Critical |
| 2 | `GET /api/course-v2/lessons/:id` and `/:slug/structure` are **unauthenticated** and return full question banks **including answers** (`correctAnswer`/`modelAnswer`). | High |
| 3 | `vercel.json` rewrites `/courses/*` → public R2, and `src/lib/utils.ts` hardcodes `PUBLIC_R2_IMAGES`. | High |
| 4 | Client caches full lesson JSON (with answers) in plaintext `localStorage`/`CacheStorage` (`courseStorageCache.ts`); PWA caches course HTML + R2 images CacheFirst 30 days → passive plaintext offline copy. | High |
| 5 | Existing offline manager (`unitOfflineManager.ts`) is client-only, unauthenticated, unencrypted, no quota. | High |
| 6 | JWT auth util (`src/lib/jwt-auth.ts`) exists but is **never wired**; the Cloudflare Pages viewer accepts `?token=` but it is never passed. | Medium |

## 3. What is implemented now (in-repo)

All code is **feature-flagged**: `CONTENT_SIGNING_MODE=off` (current behaviour) → `shadow`
(mint + use tokens/signed URLs, log) → `enforce` (edge blocks anonymous reads). Nothing
breaks until you flip the flag and the Cloudflare infra.

### 3.1 Database migration
`supabase/migrations/20261017000000_content_protection_and_offline.sql`
- `content_devices` — device + ECDH P-256 public JWK (device-bound key).
- `unit_download_licenses` — device-wrapped content key (`epk_jwk`, `wrapped_key`, `wrap_iv`),
  status/expiry/revoke. Never stores the plaintext key.
- `content_download_quota` — weekly ledger (Monday-based ISO week).
- `content_access_audit` — append-only access log.
- `content_try_consume_download_quota(user_id, week_start, max)` — atomic quota RPC.
- RLS enabled, **no public policies** (backend only via service role).

### 3.2 Server (`src/services/contentProtection.ts` + `api/_lib/content_protection_router.ts`)
Registered in **both** `server.ts` (dev) and `api/index.ts` (Vercel).

| Endpoint | Auth | Purpose |
|---|---|---|
| `GET  /api/content/health` | public | mode/flag probe |
| `POST /api/content/device/register` | bearer | register device ECDH public key |
| `POST /api/content/access-token` | bearer | mint short-lived content JWT for iframes |
| `POST /api/content/sign` | bearer + rate-limit | presign R2 keys (120s TTL, path-validated) |
| `POST /api/units/download-license` | bearer + rate-limit | **quota** + entitlement + device-wrap content key |
| `POST /api/units/license/:id/revalidate` | bearer | renew lease while still entitled |
| `POST /api/units/license/:id/revoke` | bearer | revoke |
| `GET  /api/units/my-licenses` | bearer | list own downloads |

Hardening of the existing public endpoints: `/:slug/structure` and `/lessons/:id` now pass an
in-memory rate limiter (`createRateLimiter`, 240 req/min/IP) in **both** entry points.

### 3.3 Client
- `src/lib/deviceFingerprint.ts` — persistent opaque device id + coarse fingerprint.
- `src/lib/contentCrypto.ts` — non-extractable ECDH device keypair (IDB), `unwrapContentKey`,
  `encryptAsset`/`decryptAsset` (AES-GCM).
- `src/services/contentProtectionService.ts` — register device, access token, signed URLs,
  download license (throws `QuotaExceededError`), revalidate/revoke/list.
- `src/services/unitOfflineManager.ts` — `downloadUnit()` now branches to an **encrypted**
  path when protection is on: fetch assets → AES-GCM-encrypt each with the device-wrapped
  content key → store only ciphertext in IDB (`lms-offline-encrypted`). Legacy plaintext path
  preserved when protection is off. New playback helpers: `decryptOfflineAssetToBlob`,
  `getOfflineContentKeyFor`, `getOfflineAssetUrls`.
- `src/components/CourseOverview.tsx` — quota error surfacing (Arabic banner).
- `src/components/renderers/*` + `src/hooks/useContentToken.ts` — iframe viewers now append
  the short-lived `?token=` (printed pages, html, classroom).

### 3.4 Config
`.env.example` documents `CONTENT_SIGNING_MODE`, `CONTENT_TOKEN_SECRET`,
`CONTENT_TOKEN_TTL_SECONDS`, `DOWNLOAD_QUOTA_WEEKLY_STUDENT`, `OFFLINE_LICENSE_TTL_DAYS`,
`CONTENT_REQUIRE_ENTITLEMENT`. `vite.config.ts` injects `window.__CONTENT_SIGNING_MODE__`.

## 4. Crypto design (performance-safe)

```
device keypair : ECDH P-256  (private key non-extractable, lives in IndexedDB)
shared secret  : ECDH(server ephemeral, device public)  ==  WebCrypto deriveBits(ECDH, 256)
wrap key       : HKDF-SHA256(shared, salt=∅, info="lms-yemen/unit-content-key/v1|<kid>")
content key    : 32 random bytes, wrapped = AES-256-GCM(wrapKey, contentKey)
at-rest assets : AES-256-GCM(contentKey) per asset, 12-byte IV per asset
```

AES-GCM is hardware-accelerated (multi-GB/s); decryption is per-page on render, so there is
no measurable UI cost. The content key never touches storage in plaintext and cannot be
exported from the browser.

## 5. Weekly quota semantics

- **Students**: 1 new unit download per ISO week (`DOWNLOAD_QUOTA_WEEKLY_STUDENT`), enforced
  atomically server-side via the RPC. Re-downloading the **same unit on the same device** is
  idempotent (returns the existing license, no quota consumed).
- **Teachers / school_admin / super_admin**: unlimited.
- Grace period: while `CONTENT_REQUIRE_ENTITLEMENT != "true"`, downloads are open (mirrors
  the points-economy 4-month launch grace rule). Flip it to enforce subscriptions/pioneer/
  school-entitlement.

## 6. Remaining work (deployment / infra — outside this repo)

### 6.1 Cloudflare (blocking for real enforcement)
1. **Privatize R2 buckets** (dashboard → R2 → bucket → Settings → public access off). Keep
   the S3-compatible API tokens (already in env) so the backend can presign.
2. **Remove the `vercel.json` rewrite** `"/courses/(.*)" → pub-….r2.dev`. Point `/courses/*`
   at the API (or a Worker) so content is only reachable via signed URLs.
3. **Cloudflare Worker / Pages (`courseviewer.lms-yemen.com`)** — enforce the `?token=` JWT
   (`HS256`, secret = `CONTENT_TOKEN_SECRET`): verify `exp`, `allowedCourses`, `sub`; issue a
   short signed URL for the requested object instead of reading the public bucket. This closes
   hole #1 (the viewer currently loads public images).
4. **WAF / bot mitigation**: enable Cloudflare Bot Fight Mode / managed challenge on the app
   domain; add a rate-limiting rule; add Turnstile on signup/login. Enable Logpush to monitor
   for scrape signatures (high page-fetch velocity, headless UA).

### 6.2 Optional hardening (recommended)
- `CONTENT_HIDE_ANSWERS=true` → strip `correctAnswer`/`modelAnswer`/`explanation` from the
  lesson endpoint for the student role and grade server-side (currently kept off to avoid
  changing quiz grading flow). See `server.ts`/`api/index.ts` lesson handler.
- Forensic **per-user watermark** overlay in the viewer (visible deterrent) — trivial with the
  existing viewer; invisible LSB watermarking is possible but needs an image pipeline.
- Disable the plaintext PWA runtime caches (`courses-html-cache`, `r2-images-cache`) when
  protection is on, so no plaintext content persists.
- **Offline playback wiring** (next client milestone): route the lesson/page renderers through
  `decryptOfflineAssetToBlob` when offline + unit downloaded, instead of the service-worker
  CacheStorage. The encrypted store + decrypt helpers are ready; only the renderer's offline
  branch needs to consume them.
- **Pre-packaged encrypted bundles** (best perf): at content publish time, zip+encrypt each
  unit into one R2 object; `download-license` then returns a single signed bundle URL. Today
  the client fetches assets one-by-one and encrypts locally (functionally equivalent, more
  requests). Add later behind the same license contract.

### 6.3 Expo / native app
- `expo-secure-store` for the device private key; Play Integrity / App Attest; certificate
  pinning; `android:allowBackup=false`; jailbreak/root detection; never write plaintext
  content to external storage. (See `lms-yemen-expo/`.)

## 7. Acceptance criteria

- [x] `npx tsc --noEmit` clean (full project).
- [ ] `CONTENT_SIGNING_MODE=shadow` → iframes receive a valid `?token=`; `/api/content/sign`
      returns short-TTL presigned URLs; device register + license endpoints return 200.
- [ ] Downloading a unit stores only ciphertext in IndexedDB (no plaintext lesson JSON/images);
      clearing site data destroys the device key and requires re-registration.
- [ ] A second unit download in the same ISO week returns `429 weekly_quota_exceeded`
      (student); same unit re-download is idempotent.
- [ ] License revalidation extends `expires_at` while entitled; revocation marks `revoked`.
- [ ] `CONTENT_SIGNING_MODE=off` preserves exactly today's behaviour (regression gate).

## 8. Env vars (see `.env.example`)

```
CONTENT_SIGNING_MODE=off|shadow|enforce
CONTENT_TOKEN_SECRET=…
CONTENT_TOKEN_TTL_SECONDS=300
DOWNLOAD_QUOTA_WEEKLY_STUDENT=1
OFFLINE_LICENSE_TTL_DAYS=30
CONTENT_REQUIRE_ENTITLEMENT=false
R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY (already present)
R2_BUCKET_NAME (courses) / R2_BUCKET_NAME_IMAGES (page images)
```

## 9. Rollout order

1. Apply migration (local dev machine): `npx tsx run_migrations.js` (or Supabase dashboard).
2. Deploy backend + client with `CONTENT_SIGNING_MODE=shadow`; verify logs/audit table fill.
3. Privatize R2 buckets + deploy Worker token enforcement; remove Vercel `/courses` rewrite.
4. Flip to `enforce`; enable WAF/Turnstile; monitor Logpush.
5. Enable `CONTENT_REQUIRE_ENTITLEMENT=true` when the 4-month grace period ends.
