/**
 * Independent Local Classroom Resolver
 * Resolves classroom manifests, audio voiceovers (CF first priority), and visual media
 * directly from local IndexedDB storage or direct R2 CDN without any remote proxy player dependency.
 */

import type { ClassroomData } from './openmaic/viewer/types';
import {
  getCvLocalLesson,
  listCvLocalLessons,
  getCvMediaObjectUrl,
  type LocalLessonRecord,
} from '../../lib/courseviewerStorage';
import {
  cleanUnitCode,
  cleanLessonCode,
  R2_COURSES_BASE,
  R2_IMAGES_BASE,
} from '../../lib/utils';
import { fetchClassroomManifestDirect } from '../../services/unitOfflineManager';

export interface LocalClassroomResolution {
  data: ClassroomData;
  record?: LocalLessonRecord;
  objectUrls: string[];
  isOffline: boolean;
}

function normalizeSubject(raw?: string): string {
  let s = String(raw || '').trim();
  if (!s) return '';
  if (/^en\d+p/i.test(s) && !/^eng\d+p/i.test(s)) {
    s = s.replace(/^en(\d+)p/i, 'eng$1p');
  }
  return s;
}

function deduplicateSpeechActions(scenes: any[]): void {
  if (!Array.isArray(scenes) || scenes.length === 0) return;

  const norm = (str: any) =>
    typeof str === 'string'
      ? str.trim().replace(/[\s\u200B-\u200D\uFEFF]+/g, ' ').toLowerCase()
      : '';

  const scene0Speeches = (scenes[0]?.actions || []).filter(
    (a: any) => a.type === 'speech' || a.type === 'speak' || a.text || a.speech
  );
  const scene0OpeningLeg = scene0Speeches.length > 0 ? norm(scene0Speeches[0].text || scene0Speeches[0].speech) : '';

  scenes.forEach((sc: any, scIdx: number) => {
    if (!Array.isArray(sc.actions)) return;
    const speechIndices: number[] = [];
    sc.actions.forEach((act: any, actIdx: number) => {
      if (act.type === 'speech' || act.type === 'speak' || act.text || act.speech || act.audio || act.audioUrl) {
        speechIndices.push(actIdx);
      }
    });
    if (speechIndices.length < 2) return;

    const toRemove = new Set<number>();
    const t0 = norm(sc.actions[speechIndices[0]]?.text || sc.actions[speechIndices[0]]?.speech);
    const t1 = norm(sc.actions[speechIndices[1]]?.text || sc.actions[speechIndices[1]]?.speech);

    if (t0 && t1 && t0 === t1) {
      toRemove.add(speechIndices[1]);
    }
    if (scIdx > 0 && scene0OpeningLeg && t0 && t0 === scene0OpeningLeg) {
      toRemove.add(speechIndices[0]);
    }
    for (let i = 0; i < speechIndices.length - 1; i++) {
      if (toRemove.has(speechIndices[i])) continue;
      const textA = norm(sc.actions[speechIndices[i]]?.text || sc.actions[speechIndices[i]]?.speech);
      const textB = norm(sc.actions[speechIndices[i + 1]]?.text || sc.actions[speechIndices[i + 1]]?.speech);
      if (textA && textB && textA === textB) {
        toRemove.add(speechIndices[i + 1]);
      }
    }
    if (toRemove.size > 0) {
      sc.actions = sc.actions.filter((_: any, idx: number) => !toRemove.has(idx));
    }
  });
}

function getAudioFilename(rawAudio?: string, audioId?: string): string {
  if (rawAudio && typeof rawAudio === 'string') {
    const clean = rawAudio.split('?')[0].trim();
    const name = clean.split(/[/\\]/).pop() || '';
    if (name) {
      return /\.(mp3|wav|ogg|m4a|aac)$/i.test(name) ? name : `${name}.mp3`;
    }
  }
  if (audioId && typeof audioId === 'string') {
    const cleanId = audioId.trim();
    return /\.(mp3|wav|ogg|m4a|aac)$/i.test(cleanId) ? cleanId : `${cleanId}.mp3`;
  }
  return '';
}

/**
 * Hydrates a locally stored classroom manifest from IndexedDB media_blobs / CacheStorage
 * into in-memory blob: URLs for 100% offline playback.
 */
export async function hydrateClassroomDataFromLocalStore(
  classroomData: ClassroomData,
  subject: string,
  unit: string,
  lesson: string,
  classroomId: string,
  basePrefixOverride?: string
): Promise<{ data: ClassroomData; activeObjectUrls: string[] }> {
  if (!classroomData || typeof classroomData !== 'object') {
    return { data: classroomData, activeObjectUrls: [] };
  }

  const clone: ClassroomData = JSON.parse(JSON.stringify(classroomData));
  const activeObjectUrls: string[] = [];
  const s = normalizeSubject(subject).toLowerCase();
  const u = cleanUnitCode(unit).toLowerCase();
  const l = cleanLessonCode(lesson).toLowerCase();
  const cId = (classroomId || clone.id || 'classroom').trim();
  const basePrefix = (basePrefixOverride || `classrooms/${s}/${u}/${l}/${cId}`).replace(/\/+$/, '');

  const lookupCachedMedia = async (keys: string[]): Promise<string | null> => {
    for (const k of keys) {
      if (!k) continue;
      const objUrl = await getCvMediaObjectUrl(k);
      if (objUrl) {
        activeObjectUrls.push(objUrl);
        return objUrl;
      }
    }
    return null;
  };

  const resolveVisualKeys = (rawSrc: string): string[] => {
    const clean = rawSrc.split('?')[0].replace(/^\/+/, '');
    const filename = clean.split(/[/\\]/).pop() || clean;
    return [
      `${basePrefix}/media/${filename}`,
      `classrooms/${s}/${u}/${l}/${cId}/media/${filename}`,
      `classroom-media/${cId}/media/${filename}`,
      clean.startsWith('media/') ? `${basePrefix}/${clean}` : '',
      rawSrc,
      clean,
      `media/${filename}`,
      filename,
    ].filter(Boolean);
  };

  const resolveAudioKeys = (rawAudio: any, audioId?: string): string[] => {
    const audioFilename = getAudioFilename(rawAudio, audioId);
    const cleanRaw = typeof rawAudio === 'string' ? rawAudio.split('?')[0].replace(/^\/+/, '') : '';
    return [
      audioFilename ? `${basePrefix}/audio/${audioFilename}` : '',
      audioFilename ? `classrooms/${s}/${u}/${l}/${cId}/audio/${audioFilename}` : '',
      audioFilename ? `classroom-media/${cId}/audio/${audioFilename}` : '',
      audioFilename ? `classroom-media/${cId}/media/${audioFilename}` : '',
      cleanRaw.startsWith('audio/') ? `${basePrefix}/${cleanRaw}` : '',
      typeof rawAudio === 'string' ? rawAudio : '',
      cleanRaw,
      audioFilename,
    ].filter(Boolean);
  };

  const isRelativeOrUnpackedRef = (rawRef: string): boolean =>
    Boolean(rawRef) &&
    !rawRef.startsWith('blob:') &&
    !rawRef.startsWith('data:') &&
    !/^https?:\/\//i.test(rawRef);

  const hydrateActionItem = async (act: any) => {
    if (!act || typeof act !== 'object') return;

    if (act.visualUrl) {
      const rawVis = String(act.visualUrl).trim();
      if (!rawVis.startsWith('blob:') && !rawVis.startsWith('data:')) {
        const localVis = await lookupCachedMedia(resolveVisualKeys(rawVis));
        if (localVis) {
          act.visualUrl = localVis;
        } else if (isRelativeOrUnpackedRef(rawVis)) {
          act.visualUrl = undefined;
        }
      }
    }

    if (act.type === 'speech' || act.type === 'speak' || act.audio || act.audioUrl || act.url || act.audioRef || act.audioId) {
      const rawAudio = act.audioUrl || act.url || act.audioRef || act.audio;
      if (typeof rawAudio === 'string' && (rawAudio.startsWith('blob:') || rawAudio.startsWith('data:'))) {
        return;
      }
      const localAudio = await lookupCachedMedia(resolveAudioKeys(rawAudio, act.audioId));

      if (localAudio) {
        act.audioUrl = localAudio;
        act.url = localAudio;
      } else {
        // When offline without cached audio blob, clear remote/relative URL so no failing network/file fetch runs
        act.audioUrl = undefined;
        act.url = undefined;
      }
    }
  };

  const hydrateContainerList = async (items: any[]) => {
    for (let idx = 0; idx < items.length; idx++) {
      const sc: any = items[idx];
      if (!sc || typeof sc !== 'object') continue;

      const elements = sc?.content?.canvas?.elements;
      if (Array.isArray(elements)) {
        for (const el of elements) {
          if ((el.type === 'image' || el.type === 'video') && el.src) {
            const rawSrc = String(el.src).trim();
            if (rawSrc.startsWith('blob:') || rawSrc.startsWith('data:')) continue;
            const localUrl = await lookupCachedMedia(resolveVisualKeys(rawSrc));
            if (localUrl) {
              el.src = localUrl;
            } else if (isRelativeOrUnpackedRef(rawSrc)) {
              el.src = '';
            }
          }
        }
      }

      if (Array.isArray(sc.actions)) {
        for (const act of sc.actions) {
          await hydrateActionItem(act);
        }
      }

      await hydrateActionItem(sc);
    }
  };

  if (Array.isArray(clone.scenes)) {
    deduplicateSpeechActions(clone.scenes);
    await hydrateContainerList(clone.scenes);
  }

  if (Array.isArray((clone as any).steps)) {
    await hydrateContainerList((clone as any).steps);
  }

  if (Array.isArray((clone as any).dialogue)) {
    for (const item of (clone as any).dialogue) {
      await hydrateActionItem(item);
    }
  }

  return { data: clone, activeObjectUrls };
}

/**
 * Checks if the requested classroom exists in client IndexedDB storage.
 */
export async function checkLocalClassroom(
  subject?: string,
  unit?: string,
  lesson?: string,
  classroomId?: string
): Promise<LocalClassroomResolution | null> {
  if (typeof indexedDB === 'undefined') return null;

  const s = (subject || '').trim();
  const sNorm = normalizeSubject(s);
  const subjectVariants = sNorm && sNorm !== s ? [s, sNorm] : (s ? [s] : []);
  const u = cleanUnitCode(unit);
  const l = cleanLessonCode(lesson);
  const cId = (classroomId || '').trim();

  if (subjectVariants.length > 0 && cId) {
    for (const subj of subjectVariants) {
      try {
        const record = await getCvLocalLesson(subj, u, l, cId);
        if (record && record.isComplete && record.classroomData) {
          const { data, activeObjectUrls } = await hydrateClassroomDataFromLocalStore(
            record.classroomData,
            subj,
            u,
            l,
            cId,
            record.basePrefix
          );
          return { data, record, objectUrls: activeObjectUrls, isOffline: true };
        }
      } catch {}
    }
  }

  if (cId) {
    try {
      const all = await listCvLocalLessons(s || undefined, u || undefined);
      const matched = all.find((r) => r.isComplete && (r.classroomId === cId || r.lessonKey.endsWith(`/${cId}`)));
      if (matched && matched.isComplete && matched.classroomData) {
        const { data, activeObjectUrls } = await hydrateClassroomDataFromLocalStore(
          matched.classroomData,
          matched.subject,
          matched.unit,
          matched.lesson,
          cId,
          matched.basePrefix
        );
        return { data, record: matched, objectUrls: activeObjectUrls, isOffline: true };
      }
    } catch {}
  } else if (subjectVariants.length > 0) {
    // Only discover any complete cached version when no specific classroomId was requested
    for (const subj of subjectVariants) {
      try {
        const unitLessons = await listCvLocalLessons(subj, u);
        const matched = unitLessons.find(
          (r) => cleanLessonCode(r.lesson) === l && r.isComplete && r.classroomData
        );
        if (matched) {
          const { data, activeObjectUrls } = await hydrateClassroomDataFromLocalStore(
            matched.classroomData,
            matched.subject,
            matched.unit,
            matched.lesson,
            matched.classroomId,
            matched.basePrefix
          );
          return { data, record: matched, objectUrls: activeObjectUrls, isOffline: true };
        }
      } catch {}
    }
  }

  return null;
}

/**
 * Normalizes a manifest for online direct playback (prioritizing Cloudflare R2 audio first).
 */
export function normalizeClassroomForOnlinePlayback(
  raw: ClassroomData,
  subject: string,
  unit: string,
  lesson: string,
  classroomId: string
): ClassroomData {
  if (!raw || typeof raw !== 'object') return raw;
  const clone: ClassroomData = JSON.parse(JSON.stringify(raw));
  const s = normalizeSubject(subject);
  const u = cleanUnitCode(unit);
  const l = cleanLessonCode(lesson);
  const cId = (classroomId || clone.id || 'classroom').trim();
  const r2Courses = R2_COURSES_BASE.replace(/\/$/, '');
  const r2Images = R2_IMAGES_BASE.replace(/\/$/, '');

  if (Array.isArray(clone.scenes)) {
    deduplicateSpeechActions(clone.scenes);
    clone.scenes.forEach((sc: any, scIdx: number) => {
      const canvasElements = sc?.content?.canvas?.elements;
      if (Array.isArray(canvasElements)) {
        canvasElements.forEach((el: any) => {
          if ((el.type === 'image' || el.type === 'video') && el.src) {
            const rawSrc = String(el.src).trim();
            if (rawSrc.startsWith('data:') || rawSrc.startsWith('blob:')) return;
            if (rawSrc.includes('open.maic.chat')) {
              const filename = rawSrc.split(/[/\\]/).pop()?.split('?')[0];
              if (filename) el.src = `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/media/${filename}`;
            } else if (/^https?:\/\//i.test(rawSrc) || rawSrc.startsWith('//')) {
              el.src = rawSrc.replace(/^http:\/\//i, 'https://');
            } else {
              const filename = rawSrc.split(/[/\\]/).pop()?.split('?')[0];
              if (filename) {
                el.src = s && u && l && cId
                  ? `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/media/${filename}`
                  : `${r2Images}/${filename}`;
              }
            }
          }
        });
      }

      if (Array.isArray(sc.actions)) {
        sc.actions.forEach((act: any) => {
          if (act.visualUrl) {
            const rawVis = String(act.visualUrl).trim();
            if (!rawVis.startsWith('data:') && !rawVis.startsWith('blob:')) {
              if (rawVis.includes('open.maic.chat')) {
                const filename = rawVis.split(/[/\\]/).pop()?.split('?')[0];
                if (filename) act.visualUrl = `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/media/${filename}`;
              } else if (/^https?:\/\//i.test(rawVis) || rawVis.startsWith('//')) {
                act.visualUrl = rawVis.replace(/^http:\/\//i, 'https://');
              } else {
                const filename = rawVis.split(/[/\\]/).pop()?.split('?')[0];
                if (filename) {
                  act.visualUrl = s && u && l && cId
                    ? `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/media/${filename}`
                    : `${r2Images}/${filename}`;
                }
              }
            }
          }

          if (act.type === 'speech' || act.type === 'speak' || act.audio || act.audioUrl || act.url || act.audioRef || act.audioId) {
            const rawAudio = act.audioUrl || act.url || act.audioRef || act.audio;

            if (typeof rawAudio === 'string' && (rawAudio.startsWith('blob:') || rawAudio.startsWith('data:'))) {
              // Keep local blob/data
            } else if (typeof rawAudio === 'string' && /^https?:\/\/[^/]*\.r2\.dev\//i.test(rawAudio)) {
              act.audioUrl = rawAudio.replace(/^http:\/\//i, 'https://');
              act.url = act.audioUrl;
            } else {
              const audioFilename = getAudioFilename(rawAudio, act.audioId);
              const externalUrl =
                typeof rawAudio === 'string' && /^https?:\/\//i.test(rawAudio) && !rawAudio.includes('.r2.dev')
                  ? rawAudio.replace(/^http:\/\//i, 'https://')
                  : cId && audioFilename
                    ? `https://open.maic.chat/api/classroom-media/${encodeURIComponent(cId)}/audio/${encodeURIComponent(audioFilename)}`
                    : undefined;

              if (audioFilename && s && u && l && cId) {
                // Priority 1: Cloudflare audio/ folder ONLY; Priority 2: fallbackAudioUrl (external link)
                act.audioUrl = `${r2Courses}/classrooms/${s}/${u}/${l}/${cId}/audio/${audioFilename}`;
                act.url = act.audioUrl;
                if (externalUrl && externalUrl !== act.audioUrl) {
                  act.fallbackAudioUrl = externalUrl;
                }
              } else if (externalUrl) {
                act.audioUrl = externalUrl;
                act.url = externalUrl;
              }
            }
          }
        });
      }
    });
  }

  return clone;
}

/**
 * Resolves a classroom directly (local offline storage first, then direct R2 online).
 * Never uses any external remote proxy player or worker.
 */
export async function resolveClassroomData(params: {
  subject: string;
  unit: string;
  lesson: string;
  classroomId: string;
  isOnline: boolean;
}): Promise<LocalClassroomResolution | null> {
  const { subject, unit, lesson, classroomId, isOnline } = params;
  const s = normalizeSubject(subject);
  const u = cleanUnitCode(unit);
  const l = cleanLessonCode(lesson);
  const cId = (classroomId || '').trim();

  // 1. Offline-first local cache check
  const local = await checkLocalClassroom(s, u, l, cId);
  if (local && Array.isArray(local.data?.scenes) && local.data.scenes.length > 0) {
    return local;
  }

  // 2. If offline and not cached locally, strictly return null (must not attempt network)
  if (!isOnline) {
    return null;
  }

  // 3. Direct asset storage fetch (no external worker / proxy)
  const remote = await fetchClassroomManifestDirect(cId, {
    subject_code: s,
    unit_code: u,
    lesson_code: l,
    classroom_id: cId,
  });

  if (!remote || !remote.classJson || !Array.isArray(remote.classJson.scenes) || remote.classJson.scenes.length === 0) {
    return null;
  }

  const normalized = normalizeClassroomForOnlinePlayback(
    remote.classJson as ClassroomData,
    s,
    u,
    l,
    remote.classroomId || cId
  );

  return {
    data: normalized,
    objectUrls: [],
    isOffline: false,
  };
}

export function revokeLocalObjectUrls(urls: string[]): void {
  if (typeof URL === 'undefined' || !Array.isArray(urls)) return;
  for (const u of urls) {
    if (u && typeof u === 'string' && u.startsWith('blob:')) {
      try {
        URL.revokeObjectURL(u);
      } catch {}
    }
  }
}
