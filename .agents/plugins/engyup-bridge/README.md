# Engyup Bridge Plugin

This plugin connects the `lms_yemen` app to the external `engyup` (interactive language applications) project.

## Architecture
Instead of copying 100+ complex React components from `engyup` into `lms_yemen`, this plugin uses a **Micro-Frontend** approach via an `<iframe>` bridge.

1. `EngyupViewer.tsx` is rendered when a lesson contains `engyup` data.
2. It embeds the `engyup` app and securely passes the lesson data and context to it using `window.postMessage`.
3. The `engyup` app receives the `ENGYUP_INIT` message, renders the correct interactive activities, and can optionally post back scores (`ENGYUP_COMPLETED`).

## How to use:
To show the Engyup button on a lesson, simply add the `engyup` object to the lesson's data payload:

```json
{
  "lesson_name": "My English Lesson",
  "engyup": {
    "activities": [ ... ]
  }
}
```

## Deployment
By default, the iframe points to `http://localhost:5174` (which is assumed to be the local dev server of the `engyup` project).

When deploying to production, you can:
1. Build `engyup` and place the `dist` contents inside `lms_yemen/public/engyup/`, then change the `engyupUrl` default prop to `/engyup/index.html`.
2. OR deploy `engyup` to its own domain (e.g. `https://engyup.lmsyemen.com`) and update the `engyupUrl` default prop to point there.
