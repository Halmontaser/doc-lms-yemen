---
description: Mandatory workspace-wide rule requiring every AI agent to update PROGRESS_LOG.md, HANDOFF.md, and affected documentation after any change.
always_on: true
---

# Mandatory Post-Change Log, Progress, Handoff & Documentation Sync Rule

**Whatever you change in this repository** (features, bugfixes, migrations, APIs, UI, config, scripts, skills, or rules), **your task is NOT complete until you synchronize these 4 items before your final reply:**

## 1. Required Updates After Every Change

| Target | What to Update | Rule |
|---|---|---|
| **Progress Log** ([`PROGRESS_LOG.md`](../../PROGRESS_LOG.md)) | Add or update the chronological session entry with changed files, behavior summary, and **exact observed** test/build counts. | Never estimate, round, or fabricate unrun checks. |
| **Session Handoff** ([`HANDOFF.md`](../../HANDOFF.md)) | Update active workstream status, added/modified file inventory, pending local steps (e.g. `npx tsx run_migrations.js`), and multi-agent lock boundaries. | Preserve other active tracks; **never** run `git add -A` or `git checkout -- .`. |
| **Repo & Agent Docs** | Update whichever of `README.md`, `PAGES_AND_FEATURES_DOC.md`, `TESTING_AND_MODIFICATION_GUIDE.md`, `DEVELOPER_GUIDE.md`, `CLAUDE.md`, `AGENT.md`, `AGENTS.md`, or `.agents/skills/*` / `.agents/rules/*` is affected by your change. | Keep file paths, symbols, commands, and routes 100% accurate. |
| **Walkthrough Artifact** (`walkthrough.md`) | Summarize what changed, what was verified, and any local follow-up steps when running in plan/task workflows. | Quote only directly observed outputs after the final edit. |

## 2. Verification Before Reporting

Before closing a task:
1. Run the relevant automated tests (including `npm run test:tracking` and `npm run test:features` when touching core features, tracking, APIs, or governance docs).
2. On Windows, if `npm run build` hits an `AppData\Local\Temp\esbuild-* Access is denied` error, set `TEMP` and `TMP` to a same-drive directory (`E:\Books\lms_yemen\scratch\esbuild-tmp-web`) and verify the full `vite build` succeeds cleanly.
3. Update `PROGRESS_LOG.md`, `HANDOFF.md`, and affected docs with the real verified status before giving the final answer.
