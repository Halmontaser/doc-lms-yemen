# Agents — template readiness automation

Run one agent: `node agents/<agent>.cjs`
Run all: `node agents/run-all-agents.cjs`

| Agent | What it checks |
| --- | --- |
| 01-route-coverage-agent | Template screens + Expo screens coverage against the route plan |
| 02-feature-readiness-agent | Feature/points/offline services, lock/hide, points & platform screens |
| 03-ux-quality-agent | Runs the Playwright UX agent and captures the score |
| 04-build-readiness-agent | Dependencies + TypeScript + Metro bundle readiness |
| 05-icon-registry-agent | Activity/feature/subject icon coverage |

All reports are written to `agents/reports/*.json`.
