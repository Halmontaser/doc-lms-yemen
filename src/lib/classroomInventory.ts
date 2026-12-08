/**
 * Shared Classroom Inventory, Discovery, Manifest Reconciliation & Strict Verification
 *
 * Implements the 5-step deterministic classroom offline pipeline:
 * 1. Discover all classroom versions (v1, v2, ...) for a lesson.
 * 2. List Cloudflare R2 classroom folder contents (strictly ignoring tts/).
 * 3. Download R2 audio/ and media/ subfolders first.
 * 4. Download classdata.json, match filenames against already-downloaded audio/ and media/,
 *    skip open.maic.chat whenever present locally, download only missing files from
 *    external links into the identical classrooms/{s}/{u}/{l}/{cId}/{audio|media}/ layout,
 *    and rewrite manifest references to canonical audio/<file> and media/<file>.
 * 5. Verify 100% of referenced audio and image/video files exist before marking complete.
 */

import { cleanUnitCode, cleanLessonCode, R2_COURSES_BASE, toApiUrl } from './utils';

export interface DiscoveredClassroom {
  classroomId: string;
  version: number;
  title: string;
  subject: string;
  unit: string;
  lesson: string;
  r2Prefix: string; // classrooms/{subject}/{unit}/{lesson}/{classroomId}
  explicitPath?: string;
  raw?: any;
}

export interface R2InventoryFile {
  filename: string;
  key: string;
  url: string;
  size: number;
}

export interface ClassroomFolderInventory {
  prefix: string;
  classroomId: string;
  manifests: R2InventoryFile[];
  audio: R2InventoryFile[];
  media: R2InventoryFile[];
  ignoredTtsCount: number;
  fromServerInventory: boolean;
}

export interface MissingExternalAsset {
  kind: 'audio' | 'media';
  filename: string;
  storageKey: string; // classrooms/{s}/{u}/{l}/{cId}/{audio|media}/{filename}
  relativeRef: string; // audio/{filename} or media/{filename}
  candidateUrls: string[];
  originalRef: string;
}

export interface ClassroomManifestReconciliation {
  rewrittenManifest: any;
  matchedLocalCount: number;
  missingExternalAssets: MissingExternalAsset[];
  expectedAudioRefs: string[]; // relative refs e.g. audio/foo.mp3
  expectedMediaRefs: string[]; // relative refs e.g. media/bar.png
  skippedForeignUrls: string[];
}

export interface ClassroomVerificationReport {
  isComplete: boolean;
  totalAudio: number;
  verifiedAudio: number;
  missingAudio: string[];
  totalMedia: number;
  verifiedMedia: number;
  missingMedia: string[];
  missingAssets: string[];
}

const FOREIGN_STREAMING_DOMAINS = [
  'youtube.com',
  'youtu.be',
  'phet.colorado.edu',
  'geogebra.org',
  'desmos.com',
  'labxchange.org',
  'vimeo.com',
  'khanacademy.org',
];

const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|opus)$/i;
const MEDIA_EXT_RE = /\.(png|jpe?g|webp|gif|svg|bmp|avif|mp4|webm|mov)$/i;

export function isForeignStreamingUrl(urlOrId?: string): boolean {
  if (!urlOrId || typeof urlOrId !== 'string') return false;
  const lower = urlOrId.toLowerCase();
  return FOREIGN_STREAMING_DOMAINS.some((d) => lower.includes(d));
}

export function isTtsStoragePath(keyOrUrl?: string): boolean {
  if (!keyOrUrl || typeof keyOrUrl !== 'string') return false;
  return /(?:^|\/)tts(?:\/|$)/i.test(keyOrUrl.split('?')[0]);
}

export function normalizeSubjectForClassroomR2(rawSubject?: string): string {
  let s = String(rawSubject || '').trim();
  if (!s) return '';
  if (/^en\d+p/i.test(s) && !/^eng\d+p/i.test(s)) {
    s = s.replace(/^en(\d+)p/i, 'eng$1p');
  }
  return s;
}

export function extractClassroomIdFromEntry(item: any, fallback?: any): string {
  let classId =
    typeof item === 'string'
      ? item
      : item?.classroom_id || item?.id || fallback?.classroom_id || '';
  if (!classId && typeof item?.url === 'string') {
    const m = item.url.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (m) classId = m[1];
  } else if (typeof classId === 'string' && /open\.maic\.chat|chat\.open\.maic/i.test(classId)) {
    const m = classId.match(/classroom\/([a-zA-Z0-9_-]+)/i);
    if (m) classId = m[1];
  }
  return String(classId || '').trim();
}

/**
 * Merges and deduplicates classroom lists across activity_data, metadata, and lesson row
 * while preserving version ordering (v1, v2, ...) and R2 path hints.
 */
export function mergeLessonClassrooms(
  ad: any = {},
  meta: any = {},
  lesson: any = {}
): { classrooms: any[]; classroomsid: string[] } {
  const byId = new Map<string, any>();
  const order: string[] = [];

  const absorbItem = (entry: any, sourcePriority: number) => {
    if (!entry) return;
    const cId = extractClassroomIdFromEntry(entry);
    if (!cId) return;

    const existing = byId.get(cId);
    const obj =
      typeof entry === 'string'
        ? { classroom_id: cId, id: cId }
        : { ...entry, classroom_id: entry.classroom_id || entry.id || cId, id: entry.id || entry.classroom_id || cId };

    if (!existing) {
      byId.set(cId, { ...obj, _prio: sourcePriority });
      order.push(cId);
    } else {
      byId.set(cId, {
        ...obj,
        ...existing,
        // Prefer explicit version/title from activity_data, and explicit path if present
        version: existing.version ?? obj.version,
        title: existing.title || obj.title,
        url: existing.url || obj.url,
        path: existing.path || obj.path,
        zip_url: existing.zip_url || obj.zip_url,
      });
    }
  };

  const lists = [
    ad?.classrooms,
    meta?.classrooms,
    lesson?.classrooms,
    ad?.classroomsid,
    meta?.classroomsid,
    lesson?.classroomsid,
    ad?.classroom ? [ad.classroom] : null,
    meta?.classroom ? [meta.classroom] : null,
    ad?.classroom_id ? [ad.classroom_id] : null,
    meta?.classroom_id ? [meta.classroom_id] : null,
  ];

  lists.forEach((list, idx) => {
    if (Array.isArray(list)) {
      list.forEach((item) => absorbItem(item, idx));
    } else if (list) {
      absorbItem(list, idx);
    }
  });

  const merged = order.map((id, idx) => {
    const item = { ...byId.get(id) };
    delete item._prio;
    if (item.version === undefined || item.version === null) {
      item.version = idx + 1;
    }
    return item;
  });

  merged.sort((a, b) => Number(a.version || 999) - Number(b.version || 999));

  return {
    classrooms: merged,
    classroomsid: merged.map((c) => c.classroom_id || c.id).filter(Boolean),
  };
}

/**
 * Step 1: Discover all classrooms and their version numbers for a lesson.
 */
export function discoverLessonClassrooms(
  lessonData: any,
  ctx?: { subject?: string; unit?: string; lesson?: string },
  extraDiscoveredIds?: string[]
): DiscoveredClassroom[] {
  const s = normalizeSubjectForClassroomR2(
    ctx?.subject || lessonData?.subject_code || lessonData?.course_slug || lessonData?.course
  );
  const u = cleanUnitCode(ctx?.unit || lessonData?.unit_code || lessonData?.unit_id);
  const l = cleanLessonCode(ctx?.lesson || lessonData?.lesson_code || lessonData?.lesson_id);

  const { classrooms } = mergeLessonClassrooms(lessonData, lessonData, lessonData);
  const seen = new Set<string>();
  const out: DiscoveredClassroom[] = [];

  for (let i = 0; i < classrooms.length; i++) {
    const item = classrooms[i];
    const cId = extractClassroomIdFromEntry(item, lessonData);
    if (!cId || seen.has(cId)) continue;
    seen.add(cId);

    const explicitPath = typeof item?.path === 'string' ? item.path.replace(/^\/+|\/+$/g, '') : undefined;
    const r2Prefix = explicitPath
      ? (explicitPath.startsWith('classrooms/') ? explicitPath : `classrooms/${explicitPath}`)
      : `classrooms/${s}/${u}/${l}/${cId}`;

    out.push({
      classroomId: cId,
      version: Number(item?.version) || out.length + 1,
      title: item?.title || `النموذج ${out.length + 1}`,
      subject: s,
      unit: u,
      lesson: l,
      r2Prefix,
      explicitPath,
      raw: item,
    });
  }

  if (Array.isArray(extraDiscoveredIds)) {
    for (const rawId of extraDiscoveredIds) {
      const cId = String(rawId || '').trim();
      if (!cId || seen.has(cId)) continue;
      seen.add(cId);
      out.push({
        classroomId: cId,
        version: out.length + 1,
        title: `النموذج ${out.length + 1}`,
        subject: s,
        unit: u,
        lesson: l,
        r2Prefix: `classrooms/${s}/${u}/${l}/${cId}`,
      });
    }
  }

  return out;
}

const DEFAULT_INVENTORY_TIMEOUT_MS = 12000;

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs: number = DEFAULT_INVENTORY_TIMEOUT_MS
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller
    ? setTimeout(() => {
        try {
          controller.abort();
        } catch {}
      }, timeoutMs)
    : null;
  try {
    return await fetch(url, {
      ...init,
      ...(controller ? { signal: controller.signal } : {}),
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Step 2: Query backend R2 folder listing for a lesson's classrooms or a single classroom.
 * Strictly filters out any /tts/ path client-side as defense-in-depth.
 */
export async function fetchLessonClassroomIdsFromR2(
  subject: string,
  unit: string,
  lesson: string
): Promise<string[]> {
  const s = normalizeSubjectForClassroomR2(subject);
  const u = cleanUnitCode(unit);
  const l = cleanLessonCode(lesson);
  if (!s || !u || !l) return [];

  try {
    const url = toApiUrl(
      `/api/r2/classroom-inventory?subject=${encodeURIComponent(s)}&unit=${encodeURIComponent(u)}&lesson=${encodeURIComponent(l)}`
    );
    const res = await fetchWithTimeout(url, { credentials: 'omit' }, 10000);
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json?.classrooms) ? json.classrooms.filter((id: any) => typeof id === 'string' && id.trim()) : [];
  } catch {
    return [];
  }
}

export async function fetchClassroomFolderInventory(params: {
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  r2Prefix?: string;
}): Promise<ClassroomFolderInventory> {
  const s = normalizeSubjectForClassroomR2(params.subject);
  const u = cleanUnitCode(params.unit);
  const l = cleanLessonCode(params.lesson);
  const cId = params.classroomId.trim();
  const defaultPrefix = (params.r2Prefix || `classrooms/${s}/${u}/${l}/${cId}`).replace(/\/+$/, '');
  const r2Base = R2_COURSES_BASE.replace(/\/$/, '');

  const fallbackInventory: ClassroomFolderInventory = {
    prefix: defaultPrefix,
    classroomId: cId,
    manifests: [
      { filename: 'classdata.json', key: `${defaultPrefix}/classdata.json`, url: `${r2Base}/${defaultPrefix}/classdata.json`, size: 0 },
      { filename: `${s}_${u}_${l}_${cId}_classdata.json`, key: `${defaultPrefix}/${s}_${u}_${l}_${cId}_classdata.json`, url: `${r2Base}/${defaultPrefix}/${s}_${u}_${l}_${cId}_classdata.json`, size: 0 },
      { filename: 'classroom.json', key: `${defaultPrefix}/classroom.json`, url: `${r2Base}/${defaultPrefix}/classroom.json`, size: 0 },
      { filename: 'manifest.json', key: `${defaultPrefix}/manifest.json`, url: `${r2Base}/${defaultPrefix}/manifest.json`, size: 0 },
    ],
    audio: [],
    media: [],
    ignoredTtsCount: 0,
    fromServerInventory: false,
  };

  try {
    const cleanPrefix = (params.r2Prefix || '').replace(/^\/+|\/+$/g, '');
    const prefixQs = cleanPrefix ? `&prefix=${encodeURIComponent(cleanPrefix)}` : '';
    const url = toApiUrl(
      `/api/r2/classroom-inventory?subject=${encodeURIComponent(s)}&unit=${encodeURIComponent(u)}&lesson=${encodeURIComponent(l)}&classroomId=${encodeURIComponent(cId)}${prefixQs}`
    );
    const res = await fetchWithTimeout(url, { credentials: 'omit' }, 12000);
    if (!res.ok) return fallbackInventory;
    const json = await res.json();
    if (!json?.success) return fallbackInventory;

    const filterNonTts = (arr: any[]): R2InventoryFile[] =>
      Array.isArray(arr)
        ? arr.filter((f) => f && typeof f.key === 'string' && !isTtsStoragePath(f.key))
        : [];

    const audio = filterNonTts(json.audio);
    const media = filterNonTts(json.media);
    const manifests = filterNonTts(json.manifests);

    return {
      prefix: (json.prefix || defaultPrefix).replace(/\/+$/, ''),
      classroomId: cId,
      manifests: manifests.length > 0 ? manifests : fallbackInventory.manifests,
      audio,
      media,
      ignoredTtsCount: Number(json.ignoredTtsCount || 0),
      fromServerInventory: true,
    };
  } catch {
    return fallbackInventory;
  }
}

export function extractFilenameFromRef(rawRef?: string): string {
  if (!rawRef || typeof rawRef !== 'string') return '';
  const clean = rawRef.split(/[?#]/)[0].trim();
  const base = clean.split(/[/\\]/).pop() || '';
  return base.trim();
}

export function getStemWithoutExt(filename: string): string {
  return filename.replace(/\.[^.]+$/, '').toLowerCase();
}

export function normalizeAudioFilename(rawAudio?: string, audioId?: string): string {
  const fromUrl = extractFilenameFromRef(rawAudio);
  if (fromUrl) {
    return AUDIO_EXT_RE.test(fromUrl) ? fromUrl : `${fromUrl}.mp3`;
  }
  if (audioId && typeof audioId === 'string') {
    const cleanId = audioId.trim();
    if (cleanId) {
      return AUDIO_EXT_RE.test(cleanId) ? cleanId : `${cleanId}.mp3`;
    }
  }
  return '';
}

function buildExternalUrls(
  rawUrl: string | undefined,
  folder: 'audio' | 'media',
  filename: string,
  classroomId: string,
  r2FallbackPrefix?: string
): string[] {
  const candidates: string[] = [];
  const rawTrimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';

  // Only probe R2 fallback URLs if server inventory was unavailable
  if (r2FallbackPrefix && filename) {
    const r2Base = R2_COURSES_BASE.replace(/\/$/, '');
    candidates.push(`${r2Base}/${r2FallbackPrefix}/${folder}/${encodeURIComponent(filename)}`);
    if (folder === 'audio' && /\.mp3$/i.test(filename)) {
      candidates.push(`${r2Base}/${r2FallbackPrefix}/${folder}/${encodeURIComponent(filename.replace(/\.mp3$/i, '.wav'))}`);
    }
  }

  if (rawTrimmed && /^https?:\/\//i.test(rawTrimmed)) {
    // Prefer HTTPS first, keep original URL (in case server uses http://open.maic.chat via proxy)
    const httpsVer = rawTrimmed.replace(/^http:\/\//i, 'https://');
    if (httpsVer !== rawTrimmed) candidates.push(httpsVer);
    candidates.push(rawTrimmed);
  }

  if (classroomId && filename && (!rawTrimmed.includes(filename) || !/^https?:\/\//i.test(rawTrimmed))) {
    candidates.push(`https://open.maic.chat/api/classroom-media/${encodeURIComponent(classroomId)}/${folder}/${encodeURIComponent(filename)}`);
    candidates.push(`http://open.maic.chat/api/classroom-media/${encodeURIComponent(classroomId)}/${folder}/${encodeURIComponent(filename)}`);
  }

  return Array.from(new Set(candidates)).filter((u) => !isForeignStreamingUrl(u));
}

/**
 * Step 4: Inspect classdata.json against the already-downloaded R2 audio/ and media/
 * maps. If a filename is present in the downloaded folders, rewrites manifest directly
 * to audio/<filename> or media/<filename> and NEVER downloads from open.maic.chat.
 * Otherwise emits a MissingExternalAsset entry to download from external links and
 * place into classrooms/{s}/{u}/{l}/{cId}/{audio|media}/{filename}.
 */
export function reconcileAndRewriteManifest(
  rawClassJson: any,
  ctx: { basePrefix: string; classroomId: string; allowR2Fallback?: boolean },
  downloadedAudioFilenames: Iterable<string>,
  downloadedMediaFilenames: Iterable<string>
): ClassroomManifestReconciliation {
  const clone = JSON.parse(JSON.stringify(rawClassJson || {}));
  const basePrefix = ctx.basePrefix.replace(/\/+$/, '');
  const cId = ctx.classroomId;
  const r2FallbackPrefix = ctx.allowR2Fallback ? basePrefix : undefined;

  const audioExact = new Map<string, string>();
  const audioStem = new Map<string, string>();
  for (const fname of downloadedAudioFilenames) {
    const clean = extractFilenameFromRef(fname);
    if (!clean) continue;
    audioExact.set(clean.toLowerCase(), clean);
    const stem = getStemWithoutExt(clean);
    if (!audioStem.has(stem) || clean.toLowerCase().endsWith('.mp3')) {
      audioStem.set(stem, clean);
    }
  }

  const mediaExact = new Map<string, string>();
  const mediaStem = new Map<string, string>();
  for (const fname of downloadedMediaFilenames) {
    const clean = extractFilenameFromRef(fname);
    if (!clean) continue;
    mediaExact.set(clean.toLowerCase(), clean);
    mediaStem.set(getStemWithoutExt(clean), clean);
  }

  const missingMap = new Map<string, MissingExternalAsset>();
  const expectedAudioSet = new Set<string>();
  const expectedMediaSet = new Set<string>();
  const skippedForeignSet = new Set<string>();
  let matchedLocalCount = 0;

  const resolveAudio = (rawUrl: string | undefined, audioId?: string): string | null => {
    const rawTrimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
    if (rawTrimmed.startsWith('blob:') || rawTrimmed.startsWith('data:')) return rawTrimmed;
    if (rawTrimmed && isForeignStreamingUrl(rawTrimmed)) {
      skippedForeignSet.add(rawTrimmed);
      return rawTrimmed;
    }

    const desiredFilename = normalizeAudioFilename(rawTrimmed, audioId);
    if (!desiredFilename) return null;

    // 1. Check downloaded R2 audio/ folder first (never hit open.maic.chat if found!)
    const matched =
      audioExact.get(desiredFilename.toLowerCase()) ||
      audioExact.get(extractFilenameFromRef(rawTrimmed).toLowerCase()) ||
      audioStem.get(getStemWithoutExt(desiredFilename));

    if (matched) {
      matchedLocalCount++;
      const rel = `audio/${matched}`;
      expectedAudioSet.add(rel);
      return rel;
    }

    // 2. Not in R2 audio/ folder -> queue download from external link into same audio/ structure
    const rel = `audio/${desiredFilename}`;
    expectedAudioSet.add(rel);
    const storageKey = `${basePrefix}/${rel}`;
    const externalCandidates = buildExternalUrls(rawTrimmed, 'audio', desiredFilename, cId, r2FallbackPrefix);
    if (!missingMap.has(storageKey) && externalCandidates.length > 0) {
      missingMap.set(storageKey, {
        kind: 'audio',
        filename: desiredFilename,
        storageKey,
        relativeRef: rel,
        candidateUrls: externalCandidates,
        originalRef: rawTrimmed || String(audioId || ''),
      });
    }
    return rel;
  };

  const resolveVisual = (rawSrc: string | undefined): string | null => {
    const rawTrimmed = typeof rawSrc === 'string' ? rawSrc.trim() : '';
    if (!rawTrimmed || rawTrimmed.startsWith('blob:') || rawTrimmed.startsWith('data:')) {
      return rawTrimmed || null;
    }
    if (isForeignStreamingUrl(rawTrimmed)) {
      skippedForeignSet.add(rawTrimmed);
      return rawTrimmed;
    }

    const desiredFilename = extractFilenameFromRef(rawTrimmed);
    if (!desiredFilename) return null;

    // 1. Check downloaded R2 media/ folder first (never hit open.maic.chat if found!)
    const matched =
      mediaExact.get(desiredFilename.toLowerCase()) ||
      mediaStem.get(getStemWithoutExt(desiredFilename));

    if (matched) {
      matchedLocalCount++;
      const rel = `media/${matched}`;
      expectedMediaSet.add(rel);
      return rel;
    }

    // 2. Not in R2 media/ folder -> queue download from external link into same media/ structure
    const rel = `media/${desiredFilename}`;
    expectedMediaSet.add(rel);
    const storageKey = `${basePrefix}/${rel}`;
    const externalCandidates = buildExternalUrls(rawTrimmed, 'media', desiredFilename, cId, r2FallbackPrefix);
    if (!missingMap.has(storageKey) && externalCandidates.length > 0) {
      missingMap.set(storageKey, {
        kind: 'media',
        filename: desiredFilename,
        storageKey,
        relativeRef: rel,
        candidateUrls: externalCandidates,
        originalRef: rawTrimmed,
      });
    }
    return rel;
  };

  // Top-level audio fields
  for (const field of ['audio_url', 'voiceover_url', 'voiceover', 'bgm_url', 'soundtrack']) {
    if (typeof clone[field] === 'string' && clone[field].trim()) {
      const rel = resolveAudio(clone[field]);
      if (rel) clone[field] = rel;
    }
  }

  // Scenes[]
  if (Array.isArray(clone.scenes)) {
    for (const sc of clone.scenes) {
      if (!sc || typeof sc !== 'object') continue;
      const elements = sc?.content?.canvas?.elements;
      if (Array.isArray(elements)) {
        for (const el of elements) {
          if ((el?.type === 'image' || el?.type === 'video') && typeof el.src === 'string' && el.src.trim()) {
            const rel = resolveVisual(el.src);
            if (rel) el.src = rel;
          }
        }
      }
      if (Array.isArray(sc.actions)) {
        for (const act of sc.actions) {
          if (!act || typeof act !== 'object') continue;
          if (typeof act.visualUrl === 'string' && act.visualUrl.trim()) {
            const rel = resolveVisual(act.visualUrl);
            if (rel) act.visualUrl = rel;
          }
          const rawAudio = act.audioUrl || act.url || act.audioRef || act.audio;
          if (rawAudio || act.audioId) {
            const rel = resolveAudio(typeof rawAudio === 'string' ? rawAudio : undefined, act.audioId);
            if (rel) {
              act.audioUrl = rel;
              act.url = rel;
              delete act.fallbackAudioUrl;
            }
          }
        }
      }
    }
  }

  // Legacy / flat arrays
  for (const key of ['steps', 'dialogue', 'dialogues', 'slides', 'timeline']) {
    const arr = clone[key];
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      for (const aField of ['audio_url', 'audio', 'voiceover', 'voiceover_url', 'narration', 'narration_url']) {
        if (typeof item[aField] === 'string' && item[aField].trim()) {
          const rel = resolveAudio(item[aField]);
          if (rel) item[aField] = rel;
        }
      }
      for (const iField of ['image_url', 'img', 'image', 'diagram_url', 'illustration_url', 'video_url']) {
        if (typeof item[iField] === 'string' && item[iField].trim()) {
          const rel = resolveVisual(item[iField]);
          if (rel) item[iField] = rel;
        }
      }
    }
  }

  return {
    rewrittenManifest: clone,
    matchedLocalCount,
    missingExternalAssets: Array.from(missingMap.values()),
    expectedAudioRefs: Array.from(expectedAudioSet),
    expectedMediaRefs: Array.from(expectedMediaSet),
    skippedForeignUrls: Array.from(skippedForeignSet),
  };
}

/**
 * Step 5: Honest verification gate.
 * Never returns isComplete: true unless every audio and image/media asset in the
 * rewritten manifest is verified present in local storage (size > 0).
 */
export async function verifyClassroomAssetsComplete(
  rewrittenManifest: any,
  expectedAudioRefs: string[],
  expectedMediaRefs: string[],
  hasAssetFn: (relativeRef: string) => Promise<boolean>
): Promise<ClassroomVerificationReport> {
  const hasScenes = Array.isArray(rewrittenManifest?.scenes) && rewrittenManifest.scenes.length > 0;
  const hasLegacyContent =
    Array.isArray(rewrittenManifest?.steps) && rewrittenManifest.steps.length > 0 ||
    Array.isArray(rewrittenManifest?.slides) && rewrittenManifest.slides.length > 0 ||
    Array.isArray(rewrittenManifest?.dialogue) && rewrittenManifest.dialogue.length > 0;

  const missingAudio: string[] = [];
  let verifiedAudio = 0;
  for (const ref of expectedAudioRefs) {
    if (await hasAssetFn(ref)) {
      verifiedAudio++;
    } else {
      missingAudio.push(ref);
    }
  }

  const missingMedia: string[] = [];
  let verifiedMedia = 0;
  for (const ref of expectedMediaRefs) {
    if (await hasAssetFn(ref)) {
      verifiedMedia++;
    } else {
      missingMedia.push(ref);
    }
  }

  const missingAssets = [...missingAudio, ...missingMedia];
  const isComplete =
    (hasScenes || hasLegacyContent) &&
    missingAudio.length === 0 &&
    missingMedia.length === 0;

  return {
    isComplete,
    totalAudio: expectedAudioRefs.length,
    verifiedAudio,
    missingAudio,
    totalMedia: expectedMediaRefs.length,
    verifiedMedia,
    missingMedia,
    missingAssets,
  };
}

export { AUDIO_EXT_RE, MEDIA_EXT_RE };
