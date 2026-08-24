import React, { useState, useEffect } from 'react';
import { ClassroomViewer } from '@openmaic/viewer';
import { Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { cleanUnitCode, cleanLessonCode } from '../lib/utils';

interface Props {
  /** 
   * URL to the classroom. Can be:
   * 1. A ZIP file URL (e.g. ".../classroom.zip" or ".../chm11p1.zip")
   * 2. A direct JSON URL (e.g. ".../classdata.json" or ".../export.json")
   * 3. A folder URL (e.g. ".../classrooms/adb10p1/u1/l1/1v_nRmh_wh/")
   */
  classroomUrl: string;
  /** Explicit classroom ID or object */
  classroomId?: string;
  dataContext?: any;
  onComplete?: () => void;
}

function extractClassroomId(url: string): string | null {
  try {
    const cleanUrl = url.split('?')[0];
    const parts = cleanUrl.split('/').filter(Boolean);
    const idx = parts.findIndex(p => p === 'classdata.json' || p === 'export.json' || p === 'classroom.json' || p === 'classroom.zip' || p.endsWith('.zip'));
    if (idx > 0) return parts[idx - 1];
    const last = parts[parts.length - 1];
    const dotIdx = last.lastIndexOf('.');
    return dotIdx > 0 ? last.slice(0, dotIdx) : last;
  } catch {
    return null;
  }
}

/**
 * Normalizes old dead server HTTP audio URLs to migrated R2 voiceover paths.
 */
function normalizeClassroomAudio(data: any, subject?: string, unit?: string, lesson?: string, classroomId?: string): any {
  if (!data || typeof data !== 'object') return data;
  const clone = JSON.parse(JSON.stringify(data));
  const s = subject || 'adb10p1';
  const u = cleanUnitCode(unit);
  const l = cleanLessonCode(lesson);
  const cId = classroomId || clone.id || 'classroom';
  
  const baseR2Env = (import.meta.env.VITE_R2_HTML_BUCKET_URL || 'https://lesson-viewer.abduh-merzah.workers.dev/html').replace(/\/$/, '');
  const baseTts = `${baseR2Env}/classrooms/${s}/${u}/${l}/${cId}/tts`;

  if (Array.isArray(clone.scenes)) {
    clone.scenes.forEach((sc: any, scIdx: number) => {
      if (Array.isArray(sc.actions)) {
        let speechIdx = 0;
        sc.actions.forEach((act: any) => {
          if (act.type === 'speech' || act.type === 'speak' || act.audio || act.audioUrl) {
            const padScene = String(scIdx).padStart(2, '0');
            const padSpeech = String(speechIdx).padStart(2, '0');
            const audioName = `scene_${padScene}_speech_${padSpeech}.mp3`;
            act.audioUrl = `${baseTts}/${audioName}`;
            speechIdx++;
          }
        });
      }
    });
  }
  return clone;
}

export const OpenMAICClassroom: React.FC<Props> = ({ classroomUrl, onComplete, classroomId: explicitId, dataContext }) => {
  const [classroomData, setClassroomData] = useState<any>(null);
  const [zipBlobUrl, setZipBlobUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const resolvedId = explicitId || extractClassroomId(classroomUrl);

  useEffect(() => {
    let isMounted = true;

    const resolveAndLoad = async () => {
      setLoading(true);

      // Build fallback URL candidate list across JSON, ZIP, and Folder
      const urlCandidates: string[] = [];

      if (classroomUrl) urlCandidates.push(classroomUrl);

      // Extract subject/unit/lesson context
      const s = dataContext?.subject_code;
      const u = dataContext?.unit_code ? cleanUnitCode(dataContext.unit_code) : '';
      const l = dataContext?.lesson_code ? cleanLessonCode(dataContext.lesson_code) : '';
      const baseR2 = (import.meta.env.VITE_R2_HTML_BUCKET_URL || 'https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev').replace(/\/$/, '');
      const workerUrl = (import.meta.env.VITE_WORKER_URL || '').replace(/\/$/, '');

      if (s && u && l && resolvedId) {
        // Candidates in Local API, R2 & Worker
        urlCandidates.push(`/api/classrooms/${s}/${u}/${l}/${resolvedId}/classdata.json`);
        urlCandidates.push(`/api/classrooms/${resolvedId}/classroom.json`);
        if (workerUrl) {
          urlCandidates.push(`${workerUrl}/classrooms/${s}/${u}/${l}/${resolvedId}/classdata.json`);
          urlCandidates.push(`${workerUrl}/classroom/${s}/${u}/${l}/${resolvedId}/classdata.json`);
          urlCandidates.push(`${workerUrl}/classrooms/${s}/${u}/${l}/${resolvedId}/speechtext.json`);
          urlCandidates.push(`${workerUrl}/classrooms/${s}/${u}/${l}/${resolvedId}/classroom.zip`);
        }
        urlCandidates.push(`/classroom/${s}/${u}/${l}/${resolvedId}/classdata.json`);
        urlCandidates.push(`/classroom/${s}/${u}/${l}/${resolvedId}/speechtext.json`);
        urlCandidates.push(`${baseR2}/classrooms/${s}/${u}/${l}/${resolvedId}/classdata.json`);
        urlCandidates.push(`${baseR2}/classrooms/${s}/${u}/${l}/${resolvedId}/speechtext.json`);
        urlCandidates.push(`${baseR2}/classrooms/${s}/${u}/${l}/${resolvedId}/export.json`);
        urlCandidates.push(`${baseR2}/classrooms/${s}/${u}/${l}/${resolvedId}/${s}_${u}_${l}_${resolvedId}.json`);
        urlCandidates.push(`${baseR2}/classrooms/${s}/${u}/${l}/${resolvedId}/${s}_${u}_${l}_${resolvedId}.zip`);
        urlCandidates.push(`${baseR2}/classrooms/${s}/${u}/${l}/${resolvedId}/classroom.zip`);
      }

      // ── Step 1: Check Supabase DB ──
      if (resolvedId) {
        try {
          const { data: row } = await supabase
            .from('classrooms')
            .select('data')
            .eq('id', resolvedId)
            .maybeSingle();

          if (row?.data && isMounted) {
            const normalized = normalizeClassroomAudio(row.data, s, u, l, resolvedId);
            setClassroomData(normalized);
            setLoading(false);
            return;
          }
        } catch (_err) {
          // Fall through to file fetch
        }
      }

      // ── Step 2: Try JSON candidates first (classdata.json, export.json) ──
      for (const candidate of urlCandidates) {
        if (!isMounted) return;
        if (candidate.endsWith('.json')) {
          try {
            const fetchUrl = candidate.startsWith('http') ? `/api/proxy?url=${encodeURIComponent(candidate)}` : candidate;
            const res = await fetch(fetchUrl);
            if (res.ok) {
              const json = await res.json();
              if (json && (json.slides || json.elements || json.dialogue || json.title || json.canvas || json.scenes || Array.isArray(json))) {
                if (isMounted) {
                  const normalized = normalizeClassroomAudio(json, s, u, l, resolvedId || undefined);
                  setClassroomData(normalized);
                  setLoading(false);
                  return;
                }
              }
            }
          } catch (_e) {
            // continue trying next candidate
          }
        }
      }

      // ── Step 3: Try ZIP candidates (classroom.zip, *.maic.zip) ──
      for (const candidate of urlCandidates) {
        if (!isMounted) return;
        if (candidate.endsWith('.zip') || candidate.endsWith('.maic.zip')) {
          try {
            const proxyUrl = candidate.startsWith('http') ? `/api/proxy?url=${encodeURIComponent(candidate)}` : candidate;
            const res = await fetch(proxyUrl);
            if (res.ok) {
              const blob = await res.blob();
              if (isMounted) {
                const blobUrl = URL.createObjectURL(blob);
                setZipBlobUrl(blobUrl);
                setLoading(false);
                return;
              }
            }
          } catch (_e) {
            // continue
          }
        }
      }

      // ── Step 4: Fallback finish ──
      if (isMounted) {
        setLoading(false);
      }
    };

    resolveAndLoad();

    return () => {
      isMounted = false;
      if (zipBlobUrl) URL.revokeObjectURL(zipBlobUrl);
    };
  }, [classroomUrl, resolvedId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] space-y-3 bg-slate-950">
        <Loader2 className="w-9 h-9 text-emerald-400 animate-spin" />
        <p className="text-xs font-bold text-slate-400">جاري تحميل الغرفة الصفية (JSON / ZIP / مجلد)...</p>
      </div>
    );
  }

  // 1. Render directly from parsed JSON / Folder data
  if (classroomData) {
    const s = dataContext?.subject_code;
    const u = cleanUnitCode(dataContext?.unit_code);
    const l = cleanLessonCode(dataContext?.lesson_code);
    const mediaBase = (s && u && l && resolvedId)
      ? `https://pub-a7d6ac39d1654484ad48d9a264e93d51.r2.dev/classrooms/${s}/${u}/${l}/${resolvedId}/`
      : (classroomUrl.endsWith('.json') ? classroomUrl.replace(/\/[^/]+\.json$/, '/') : undefined);

    return (
      <div className="w-full h-full min-h-[calc(100vh-140px)]">
        <ClassroomViewer
          data={classroomData}
          mediaBaseUrl={mediaBase}
          darkMode
          embed
          autoPlay
          onComplete={onComplete}
        />
      </div>
    );
  }

  // 2. Render from ZIP file (unzipped in browser by ClassroomViewer)
  if (zipBlobUrl) {
    return (
      <div className="w-full h-full min-h-[calc(100vh-140px)]">
        <ClassroomViewer
          zipUrl={zipBlobUrl}
          darkMode
          embed
          autoPlay
          onComplete={onComplete}
        />
      </div>
    );
  }

  // 3. Fallback to direct classroomUrl (handles unzipped folder URL)
  return (
    <div className="w-full h-full min-h-[calc(100vh-140px)]">
      <ClassroomViewer
        classroomUrl={classroomUrl}
        darkMode
        embed
        autoPlay
        onComplete={onComplete}
      />
    </div>
  );
};
