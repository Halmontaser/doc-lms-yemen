import fs from 'fs';
import path from 'path';

export const addLegacyEndpoints = (app: any) => {
  const finalJsonDir = process.env.LOCAL_COURSE_JSON_DIR || '';
  const classroomsDir = process.env.LOCAL_CLASSROOMS_DIR || '';
  const exportsDir = process.env.LOCAL_EXPORTS_DIR || '';

  let cachedCoursesData: any = null;

  app.get('/api/content-html', (req: any, res: any) => {
    const { subject, unit, lesson } = req.query;

    if (!subject || !unit || !lesson) {
      return res.status(400).json({ error: "Missing params" });
    }
    const safeRegex = /^[a-zA-Z0-9_\u0600-\u06FF-]+$/;
    if (!safeRegex.test(String(subject)) || !safeRegex.test(String(unit)) || !safeRegex.test(String(lesson))) {
      return res.status(400).json({ error: "Invalid parameter format" });
    }

    try {
      if (!finalJsonDir) {
        return res.status(404).json({ error: "Course JSON not found" });
      }
      const courseDataPath = path.join(finalJsonDir, `${subject}.json`);
      if (!fs.existsSync(courseDataPath)) {
        return res.status(404).json({ error: "Course JSON not found" });
      }

      const courseData = JSON.parse(fs.readFileSync(courseDataPath, 'utf8'));
      let targetLesson = null;
      let subjectCode = courseData.subject_code || subject;
      let unitId = unit;
      let lessonId = lesson;

      for (const u of (courseData.units || [])) {
        if (u.unit_code === unit || (u.slug && u.slug.endsWith(unit))) {
          unitId = u.unit_code || unit;
          for (const l of (u.lessons || [])) {
            if (l.lesson_code === lesson || (l.slug && l.slug.endsWith(lesson))) {
              targetLesson = l;
              lessonId = l.lesson_code || lesson;
              break;
            }
          }
        }
        if (targetLesson) break;
      }

      if (!targetLesson) {
        return res.status(404).json({ error: "Lesson not found in JSON" });
      }

      const imageBase = 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev';
      const widths = [600, 900, 1200];
      let contentHTML = '';

      // 1. Native content_pages
      if (targetLesson.content_pages && targetLesson.content_pages.length > 0) {
        contentHTML = targetLesson.content_pages.map((cp: any) => {
          let textHtml = cp.content || '';
          textHtml = textHtml.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
          let imagesHtml = '';
          if (cp.images && cp.images.length > 0) {
            imagesHtml = `<div class="content-images-grid">` + cp.images.map((url: string) => {
              const clean = url.split('/').pop().split('\\').pop();
              return `<img src="${imageBase}/${subjectCode}/${unitId}/${lessonId}/${clean}" class="content-grid-img" loading="lazy" />`;
            }).join('') + `</div>`;
          }
          return `<div class="content-page"><div class="content-text">${textHtml}</div>${imagesHtml}${cp.page_number ? `<div class="page-number">Page ${cp.page_number}</div>` : ''}</div>`;
        }).join('');
      }

      // 2. Printed pages fallback
      if (!contentHTML && targetLesson.start_page && targetLesson.end_page && targetLesson.subject_code) {
        const pages: number[] = [];
        for (let p = targetLesson.start_page; p <= targetLesson.end_page; p++) pages.push(p);
        const sc = targetLesson.subject_code || subjectCode;
        const ui = targetLesson.unit_code || unitId;
        const li = targetLesson.lesson_code || lessonId;
        contentHTML = pages.map((p: number) => {
          const src = `${imageBase}/${sc}/${ui}/${li}/page-${p}-w${widths[0]}.webp`;
          const srcset = widths.map((w: number) => `${imageBase}/${sc}/${ui}/${li}/page-${p}-w${w}.webp ${w}w`).join(', ');
          return `<div class="page"><img src="${src}" srcset="${srcset}" sizes="(max-width:768px) 100vw,960px" loading="lazy" alt="Page ${p}" decoding="async" /></div>`;
        }).join('');
      }

      if (!contentHTML) {
        return res.status(404).json({ error: "No content or printed pages found for this lesson" });
      }

      const html = `<!DOCTYPE html><html dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
        body{font-family:system-ui,sans-serif;margin:0;padding:24px;background:#f8fafc;color:#1e293b;line-height:2;font-size:18px;}
        .content-page,.page{margin-bottom:32px;padding:24px;background:#fff;border-radius:16px;box-shadow:0 1px 3px rgba(0,0,0,.08);}
        .content-page h2{color:#0f172a;margin:0 0 16px;font-size:22px;}
        .content-text{white-space:pre-line;}
        .content-inline-img,.page img{max-width:100%;height:auto;border-radius:12px;margin:12px 0;display:block;}
        .content-images-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:16px;margin-top:20px;}
        .content-images-grid img,.content-grid-img{width:100%;height:auto;border-radius:12px;object-fit:cover;}
        .page-number{text-align:center;font-size:.85rem;color:#94a3b8;margin-top:8px;}
        @media(prefers-color-scheme:dark){body{background:#0f172a;color:#e2e8f0;}.content-page,.page{background:#1e293b;}.content-page h2{color:#f1f5f9;}}
      </style></head><body>${contentHTML}</body></html>`;

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.send(html);
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get('/api/html/*', (req: any, res: any) => {
    const subPath = decodeURIComponent(req.path.replace(/^\/api\/html\//, ''));
    if (subPath.includes('..') || subPath.startsWith('//') || subPath.includes('\\')) {
      return res.status(400).json({ error: "Invalid path" });
    }
    const r2PublicUrl = process.env.VITE_R2_PUBLIC_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev';
    const cleanR2Url = r2PublicUrl.endsWith('/') ? r2PublicUrl.slice(0, -1) : r2PublicUrl;
    
    // Redirect to public Cloudflare R2 CDN URL (Zero serverless bandwidth)
    const targetUrl = `${cleanR2Url}/${subPath.replace(/^\/?(subcourses\/|dataof\/subcourses\/)?/, '')}`;
    return res.redirect(301, targetUrl);
  });

  app.use('/api/classrooms', (req: any, res: any) => {
    const urlPath = req.url;
    if (urlPath === '/' || urlPath === '') {
      try {
        if (!classroomsDir || !fs.existsSync(classroomsDir)) return res.json([]);
        const jsonFiles = fs.readdirSync(classroomsDir).filter((f: string) => f.endsWith('.json'));
        const list = jsonFiles.map((filename: string) => {
          const filepath = path.join(classroomsDir, filename);
          try {
            const data = JSON.parse(fs.readFileSync(filepath, 'utf8'));
            return {
              id: data.id || filename.replace('.json', ''),
              name: data.stage?.name || '',
              scenes: data.scenes?.length || 0,
            };
          } catch (_err) {
            return { id: filename.replace('.json', ''), name: '', scenes: 0 };
          }
        });
        return res.json(list);
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    }

    const match = urlPath.match(/^\/([^/]+)(.*)$/);
    if (!match) return res.status(400).json({ error: "Invalid classroom path" });

    const classroomId = match[1];
    if (!/^[a-zA-Z0-9_-]+$/.test(classroomId)) {
      return res.status(400).json({ error: "Invalid classroom identifier" });
    }
    const remainingPath = match[2];

    if (remainingPath === '/classroom.zip') {
      if (!exportsDir) return res.status(404).json({ error: "Classroom ZIP not found" });
      const filepath = path.join(exportsDir, `${classroomId}.maic.zip`);
      try {
        if (fs.existsSync(filepath)) {
          res.setHeader('Content-Type', 'application/zip');
          return res.send(fs.readFileSync(filepath));
        } else {
          return res.status(404).json({ error: "Classroom ZIP not found" });
        }
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    } else if (remainingPath === '/classroom.json') {
      if (!classroomsDir) return res.status(404).json({ error: "Classroom not found" });
      const filepath = path.join(classroomsDir, `${classroomId}.json`);
      const assetsDir = path.join(classroomsDir, classroomId);
      let hasAssets = false;
      try {
        if (fs.existsSync(assetsDir)) hasAssets = fs.readdirSync(assetsDir).length > 0;
      } catch (_e) {}

      try {
        if (fs.existsSync(filepath)) {
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('X-Has-Assets', hasAssets ? 'true' : 'false');
          return res.send(fs.readFileSync(filepath, 'utf8'));
        } else {
          return res.status(404).json({ error: "Classroom not found" });
        }
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    } else {
      if (!classroomsDir) return res.status(404).json({ error: "Asset not found" });
      const filepath = path.join(classroomsDir, classroomId, remainingPath);
      try {
        if (fs.existsSync(filepath) && fs.statSync(filepath).isFile()) {
          const ext = path.extname(filepath).toLowerCase();
          let contentType = 'application/octet-stream';
          if (ext === '.mp3') contentType = 'audio/mpeg';
          else if (ext === '.wav') contentType = 'audio/wav';
          else if (ext === '.png') contentType = 'image/png';
          else if (ext === '.jpg' || ext === '.jpeg') contentType = 'image/jpeg';
          else if (ext === '.svg') contentType = 'image/svg+xml';
          else if (ext === '.json') contentType = 'application/json';
          
          res.setHeader('Content-Type', contentType);
          return res.send(fs.readFileSync(filepath));
        } else {
          return res.status(404).json({ error: "Asset not found" });
        }
      } catch (e: any) {
        return res.status(500).json({ error: e.message });
      }
    }
  });
};
