---
name: senior-resilience
description: >-
  Senior workflow guidelines for zero-downtime Cloudflare R2 asset retrieval,
  safe serverless API parsing, Supabase direct queries, and persistent global state management.
---

# Senior Engineering & System Resilience Skill

This skill provides senior patterns for maintaining maximum uptime and performance on LMS Yemen.

---

## Workflow Checklist for New Features & Bug Fixes

### 1. External Media & Asset Fetching (R2 CDN)
- [ ] Direct public CDN URL is attempted first (`https://pub-cbd581fe2d9b4424a5d3855a7a5d13a2.r2.dev` for classrooms, `https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev` for HTML).
- [ ] Fallback candidate URLs are checked (`.maic.zip` -> `.zip` -> `classroom.zip`).
- [ ] If a network/CORS issue occurs, request gracefully falls back to `/api/proxy?url=...`.

### 2. API Response & JSON Validation
- [ ] `response.ok` is checked before invoking `.json()`.
- [ ] `Content-Type` is checked for `text/html` to prevent `SyntaxError: Unexpected token 'A'`.
- [ ] Supabase JS Client is prioritized over Express backend serverless routes for user data queries.

### 3. State Management & Filtering
- [ ] App-wide filters are registered in `AppContext` and persisted to `localStorage`.
- [ ] Filter choices allow toggling back to `'all'`.
- [ ] Profile defaults do not lock active user selections.
