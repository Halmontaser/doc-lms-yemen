---
name: interactive-tutorial-builder
description: >-
  Build and extend the LMS Yemen interactive documentation & academy (static Markdown generator,
  hands-on labs, guided screenshot tours, quizzes, progress tracking, PWA offline, certificate,
  responsive WebP pipeline) without a framework or backend.
---

# Interactive Tutorial Builder (LMS Yemen docs-site)

Use this skill when adding pages, labs, tours, quizzes or the academy to `marketing/docs-site`, or when cloning the pattern for another static docs product.

## Location & commands

```bash
cd marketing/docs-site
python tools/optimize_images.py   # regenerate WebP variants after screenshot changes
node build.mjs                    # 26 pages + PWA + sitemap into dist/
node verify.mjs                   # every internal link, title, description, h1
node tools/audit.cjs              # cold weight, a11y, contrast, JSON-LD (needs serve.mjs)
node tools/serve.mjs dist 4400    # NEVER python -m http.server (it chdirs and locks dist on Windows)
```

## Architecture

| Layer | Path |
| --- | --- |
| Content | `content/**/*.md` + front matter (`title,navTitle,description,section,order`) |
| Renderer | `lib/markdown.mjs` (headings+toc, tables, callouts `:::tip`, fenced code, raw HTML blocks) |
| Generator | `build.mjs` (layout, sidebar, toc, pager, search index, sitemap, sw.js, manifest.webmanifest) |
| Widgets | `assets/js/site.js` (search/theme/lightbox/progress bar/mobile toc/PWA update toast) |
| Interactive | `assets/js/interactive.js` (tours, quizzes, tutorial progress) + `assets/js/lab.js` (4 labs) |
| Academy | `assets/js/academy.js` + `assets/data/academy.json` (inlined at build into the page) |

## Authoring patterns

Tour (numbered pins over a real screenshot, coordinates in %):

```html
<div class="tour" data-tour data-image="/assets/img/01-home.png">
  <div class="tour__step" data-x="24" data-y="4" data-title="شريط الحالة" data-text="..."></div>
</div>
```

Quiz (JSON must be ONE line; blank lines break the raw-HTML block):

```html
<div data-quiz>
<script type="application/json" class="quiz-data">{"title":"...","questions":[{"q":"...","options":["أ","ب"],"answer":1,"explain":"..."}]}</script>
</div>
```

Lab mount: `<div data-lab="features|points|tracking|lesson"></div>` — JS renders the whole widget.

Academy lesson JSON: `{id,title,image,minutes,intro,steps[],tip?,code?,quiz?}` grouped in `modules[]`; each lesson needs a unique `id` because it is the URL hash.

## Non-negotiables

1. **One `h1` per page.** The academy page renders its own `h1`; a visually-hidden `h1` sits in the Markdown until JS replaces it.
2. **Heading order** must never jump (h1 → h3). Lab widgets inject an sr-only `h2`.
3. **Images**: never hand-write `<img>` for screenshots — use `![alt](/assets/img/<stem>.png)`; the build rewrites to WebP srcset.
4. **Links** are root-absolute with trailing slash (`/docs/overview/`); `verify.mjs` fails otherwise.
5. **RTL + Arabic** for every user-visible string; code blocks stay `dir="ltr"`.

## Quality gates (must pass before deploy)

```bash
node verify.mjs      # 1100+ links OK
node tools/audit.cjs # 0 missing alt, 0 heading jumps, AA contrast, mobile scrollWidth 390
```

Playwright smoke (headless, from repo node_modules): lessons advance, quiz gates the "complete" button, progress persists after reload, labs mutate state, 0 console errors.

## Pitfalls learned

- **Windows dist lock**: `python -m http.server --directory dist` chdirs into `dist`, then `rmSync(dist)` throws EPERM. Use `tools/serve.mjs` and clean contents instead of the directory.
- **Regex in edits**: inside a JS template literal `\d` collapses to `d`; write such edits with `String.raw`.
- **Service worker staleness**: bump cache id per build, precache every page, use a 4s network timeout, and show the "update now" toast (`SKIP_WAITING`) — otherwise visitors keep an old build.
- **Certificate logo**: use a variant that exists (`logo-480.webp`), not a guessed `-960`.
