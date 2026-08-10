# Senior LMS Yemen Engineering & Architecture Guidelines

> [!IMPORTANT]
> These rules and architectural guidelines must be followed across the codebase to ensure zero-downtime, fault-tolerant web applications, and resilient Cloudflare R2 integration.

---

## 1. Zero-Single-Point-of-Failure CDN Architecture
- **Static Assets Direct First**: All static assets (HTML, virtual classrooms, images, PDFs) **MUST** target Cloudflare R2 public CDNs directly on the client side:
  - `VITE_R2_PUBLIC_URL` / `VITE_R2_HTML_BUCKET_URL`: `https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev`
  - `VITE_R2_CLASSROOM_BUCKET_URL`: `https://pub-cbd581fe2d9b4424a5d3855a7a5d13a2.r2.dev`
- **Graceful CORS Fallback Proxy**: When fetching external resources that might throw browser CORS restrictions or network errors, wrap the request in a silent fallback:
  ```typescript
  try {
    const directRes = await fetch(cdnUrl);
    if (directRes.ok) return await directRes.blob();
  } catch {
    // Fallback to Express proxy on serverless/backend
    const proxyUrl = `/api/proxy?url=${encodeURIComponent(cdnUrl)}`;
    const proxyRes = await fetch(proxyUrl);
    if (proxyRes.ok && !proxyRes.headers.get('content-type')?.includes('text/html')) {
      return await proxyRes.blob();
    }
  }
  ```

---

## 2. Serverless 500 Error Guarding & Non-JSON Defense
- **Never Parse Unchecked Server Responses**: Never call `response.json()` directly on an API response without checking `response.ok` and `Content-Type`:
  ```typescript
  // BAD:
  const data = await response.json(); // Throws SyntaxError: Unexpected token 'A' on 500 HTML

  // GOOD (Senior Pattern):
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) throw new Error('Non-JSON response from server');
  const data = await response.json();
  ```

---

## 3. Direct Client SDK Queries for Core Workflows
- **Decouple Client from Cold Serverless Functions**: For core user interactions like loading enrollments or saving course progress, use the Supabase JS client SDK directly rather than passing through express serverless functions:
  ```typescript
  const { data, error } = await supabase
    .from('enrollments')
    .select('course_id')
    .eq('user_id', userId);
  ```

---

## 4. Persistent Global State & Profile Synchronization
- **Global Context First**: App-wide filters (`selectedGrade`, `selectedStage`, `selectedSubject`, `activeTerm`) must reside in [`AppContext.tsx`](file:///E:/Books/lms_yemen/src/context/AppContext.tsx) and persist to `localStorage`.
- **Toggle-able Filters**: Always allow clicking an active filter button to toggle back to `'all'`.
- **Profile Decoupling**: Sync user profile data (`profile.grade`) to defaults only on initial load to prevent locking user UI selections.

---

## 5. Candidate File Extension Resolution
- When requesting asset files whose extensions may vary across legacy records (`.maic.zip`, `.zip`, `classroom.zip`), iterate over candidate URLs in order before failing:
  ```typescript
  const candidates = [url, url.replace('.maic.zip', '.zip'), `${baseUrl}/${data.subject_code}/${cleanUnit}/${cleanLesson}/classroom.zip`];
  ```
