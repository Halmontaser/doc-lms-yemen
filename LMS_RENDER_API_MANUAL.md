# 📚 LMS Yemen — Content Rendering & API Integration Manual

A comprehensive developer reference for embedding, rendering, and integrating digital curriculum assets (Printed Pages, HTML Lessons, Virtual Classrooms, Thumbnails, and Quizzes) across the LMS platform and Cloudflare Workers.

---

## 🌐 1. Architecture Overview

```mermaid
graph TD
    Client["CourseViewer / LMS Frontend"] -->|Auth & Query| Worker["Cloudflare Worker (lesson-viewer)"]
    Worker -->|Signed S3 Fetch| R2_Images["coursesimages (Private R2 Bucket)"]
    Worker -->|Signed S3 Fetch| R2_Courses["courses (Private R2 Bucket)"]
    
    R2_Images --> Thumbs["thumbnails/"]
    R2_Images --> Pages["{subject}/u{N}/l{M}/page-{P}-w{width}.webp"]
    
    R2_Courses --> Classrooms["classrooms/{subject}/u{N}/l{M}/{id}/classdata.json"]
    R2_Courses --> HTML["{folder}/{folder}_u{N}l{M}.html"]
    
    Client -->|Embed iframe| Viewer["Printed Pages / Dual Split View"]
```

---

## ⚡️ 2. Core Worker Endpoints Reference

Base Worker URL: `https://lesson-viewer.abduh-merzah.workers.dev` (or local `http://127.0.0.1:8787`)

### 2.1. Printed Pages Web Viewer (Ready for `<iframe>` Embedding)
Generates an RTL responsive textbook reader page with multi-resolution `srcset` (`w600`, `w900`, `w1200`), zoom, and print styling.

- **Endpoint:** `GET /printed-pages`
- **Query Parameters:**
  | Parameter | Type | Required | Description | Example |
  |---|---|:---:|---|---|
  | `subject` | string | **Yes** | Standard subject code | `adb10p1`, `bio10p1` |
  | `unit` | string | **Yes** | Unit code (short `u1` or legacy `c1`) | `u1` |
  | `lesson` | string | **Yes** | Lesson code (short `l1` or legacy `c1l1`) | `l1` |
  | `start` | integer | No | Start page number (default: `1`) | `11` |
  | `end` | integer | No | End page number | `15` |
  | `total` | integer | No | Total pages count (if end is unknown) | `5` |

- **Example Request:**
  ```http
  GET /printed-pages?subject=adb10p1&unit=u1&lesson=l1&start=11&end=15
  ```

---

### 2.2. Thumbnails & Course Covers API
Lists all book cover images and thumbnails stored in the `thumbnails/` folder.

- **Endpoint:** `GET /api/thumbnails`
- **Query Parameters:**
  - `grade` *(optional)*: Filter covers by grade (e.g. `7`, `8`, `9`, `10`, `11`, `12`).
  - `subject` *(optional)*: Filter for a specific subject code (e.g. `bio10p1`).

- **Example Request:**
  ```http
  GET /api/thumbnails?grade=10
  ```

- **Example JSON Response:**
  ```json
  {
    "total": 3,
    "filter": { "grade": "10", "subject": null },
    "thumbnails": [
      {
        "subject_code": "adb10p1",
        "filename": "adb10p1.webp",
        "key": "thumbnails/adb10p1.webp",
        "url": "/thumbnails/adb10p1.webp",
        "public_url": "https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/thumbnails/adb10p1.webp"
      },
      {
        "subject_code": "bio10p1",
        "filename": "bio10p1.webp",
        "key": "thumbnails/bio10p1.webp",
        "url": "/thumbnails/bio10p1.webp",
        "public_url": "https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/thumbnails/bio10p1.webp"
      }
    ]
  }
  ```

---

### 2.3. Direct Image & Asset Proxies (Private Bucket Access)
Stream assets directly from private R2 storage without needing public bucket URLs:

| Route | Source Bucket | Description | Example URL |
|---|---|---|---|
| **`/thumbnails/{file}`** | `coursesimages` | Course Cover / Thumbnail | `/thumbnails/bio10p1.webp` |
| **`/pages/{key}`** | `coursesimages` | Textbook Page Scan / Inline Image | `/pages/adb10p1/u1/l1/page-11-w900.webp` |
| **`/classroom/{key}`** | `courses` | Classroom JSON & Dialogue Data | `/classroom/adb10p1/u1/l1/1v_nRmh_wh/classdata.json` |
| **`/html/{key}`** | `courses` | Interactive HTML Lessons | `/html/bioearth10/bioearth10_u1l1.html` |

---

## 🗄️ 3. R2 Storage Key Hierarchy Standards

Always use the **Clean Standard Invariant**:

```text
coursesimages/ (Private Bucket)
├── thumbnails/
│   ├── adb10p1.webp
│   ├── bio10p1.webp
│   └── math10p1.webp
└── {subject_code}/
    └── u{N}/
        └── l{M}/
            ├── page-1-w600.webp
            ├── page-1-w900.webp
            ├── page-1-w1200.webp
            └── inline_diagram.jpeg

courses/ (Private Bucket)
├── classrooms/
│   └── {subject_code}/
│       └── u{N}/
│           └── l{M}/
│               └── {classroom_id}/
│                   ├── classdata.json
│                   └── export.json
└── {htmlfolder}/
    └── {htmlfolder}_u{N}l{M}.html
```

---

## 💻 4. Client-Side Integration Examples (React / TypeScript)

### 4.1. Embedding the Printed Pages Viewer in React

```tsx
import React from 'react';

interface PrintedViewerProps {
  subjectCode: string;
  unitCode: string;
  lessonCode: string;
  startPage?: number;
  endPage?: number;
}

export const LMSPrintedPagesViewer: React.FC<PrintedViewerProps> = ({
  subjectCode,
  unitCode,
  lessonCode,
  startPage = 1,
  endPage = 10,
}) => {
  const workerBase = 'https://lesson-viewer.abduh-merzah.workers.dev';
  const iframeSrc = `${workerBase}/printed-pages?subject=${encodeURIComponent(subjectCode)}&unit=${encodeURIComponent(unitCode)}&lesson=${encodeURIComponent(lessonCode)}&start=${startPage}&end=${endPage}`;

  return (
    <div className="w-full h-full min-h-[85vh] rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-2xl">
      <iframe
        src={iframeSrc}
        className="w-full h-full border-0"
        title="كتاب الطالب المطبوع"
        allow="fullscreen"
      />
    </div>
  );
};
```

---

### 4.2. Loading Virtual Classroom Dialogue in React

```tsx
import React, { useEffect, useState } from 'react';
import { ClassroomViewer } from '@openmaic/viewer';

export const LMSVirtualClassroom: React.FC<{
  subject: string;
  unit: string;
  lesson: string;
  classId: string;
}> = ({ subject, unit, lesson, classId }) => {
  const [classData, setClassData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const workerUrl = `https://lesson-viewer.abduh-merzah.workers.dev/classroom/${subject}/${unit}/${lesson}/${classId}/classdata.json`;
    
    fetch(workerUrl)
      .then(res => res.json())
      .then(data => {
        setClassData(data);
        setLoading(false);
      })
      .catch(err => {
        console.error('Failed to load classroom:', err);
        setLoading(false);
      });
  }, [subject, unit, lesson, classId]);

  if (loading) return <div>جاري تحميل الغرفة الصفية...</div>;
  if (!classData) return <div>لا تتوفر بيانات للفصل</div>;

  return (
    <ClassroomViewer
      data={classData}
      darkMode={true}
      embed={true}
    />
  );
};
```

---

## 🔒 5. Keeping Buckets 100% Private

To secure your educational assets:
1. In Cloudflare R2 dashboard ➔ Select `coursesimages` & `courses` ➔ **Disable Public URL (r2.dev)**.
2. The deployed worker authenticates via **internal Cloudflare bindings** or **signed S3 headers (`aws4fetch`)**, keeping all origin files private while delivering high-speed responses to authorized users.
