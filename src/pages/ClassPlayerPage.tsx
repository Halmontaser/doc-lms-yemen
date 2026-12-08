import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ClassPlayer } from '../components/ClassPlayer/ClassPlayer';
import { GifLoader } from '../components/GifLoader';
import { NoActivityAvailable } from '../components/renderers/EmptyState';
import { FeatureGuard } from '../features';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { cleanLessonCode, cleanUnitCode } from '../lib/utils';
import { fetchCourseStructure, fetchLessonData } from '../services/courseApi';
import { checkLocalClassroom, revokeLocalObjectUrls } from '../modules/local-players/localClassroomResolver';

export const ClassPlayerPage: React.FC = () => {
  const navigate = useNavigate();
  const { courseSlug, unitCode, lessonCode, classroomId: routeClassroomId } = useParams();
  const { isOnline } = useNetworkStatus();

  const normalizedCourse = (courseSlug || '').trim();
  const normalizedUnit = cleanUnitCode(unitCode || '');
  const normalizedLesson = cleanLessonCode(lessonCode || '');

  const [loading, setLoading] = useState(!routeClassroomId);
  const [title, setTitle] = useState<string>('');
  const [classroomsList, setClassroomsList] = useState<any[]>(routeClassroomId ? [routeClassroomId] : []);
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [versionOfflineMap, setVersionOfflineMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    async function loadContext() {
      if (!normalizedCourse || !normalizedUnit || !normalizedLesson) {
        if (active) setLoading(false);
        return;
      }

      if (routeClassroomId) {
        const localCheck = await checkLocalClassroom(normalizedCourse, normalizedUnit, normalizedLesson, routeClassroomId).catch(() => null);
        if (localCheck?.objectUrls) revokeLocalObjectUrls(localCheck.objectUrls);
        if (active) {
          setClassroomsList([routeClassroomId]);
          setVersionOfflineMap({ [routeClassroomId]: Boolean(localCheck?.isOffline) });
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      try {
        const structure = await fetchCourseStructure(normalizedCourse);
        let matchedLessonId = '';
        let matchedSubject = normalizedCourse;
        let matchedHtmlFolder = '';

        const rawSubCourses = Array.isArray(structure?.raw_subcourses) && structure.raw_subcourses.length > 0
          ? structure.raw_subcourses
          : [
              {
                subject_code: structure?.subject_code,
                slug: structure?.slug,
                metadata: structure?.metadata,
                units: Array.isArray(structure?.units) ? structure.units : [],
              },
            ];
        for (const sc of rawSubCourses) {
          const units = Array.isArray(sc?.units) ? sc.units : [];
          for (const unit of units) {
            if (cleanUnitCode(unit.unit_code) !== normalizedUnit) continue;
            const lessons = Array.isArray(unit?.lessons) ? unit.lessons : [];
            const foundLesson = lessons.find((ls) => cleanLessonCode(ls.lesson_code) === normalizedLesson);
            if (foundLesson?.id) {
              matchedLessonId = foundLesson.id;
              matchedSubject = sc.subject_code || sc.slug || normalizedCourse;
              matchedHtmlFolder =
                sc.metadata?.htmlfolder || structure?.metadata?.htmlfolder || sc.subject_code || '';
              break;
            }
          }
          if (matchedLessonId) break;
        }

        const lessonData: any = matchedLessonId
          ? await fetchLessonData(matchedLessonId, {
              subject_code: matchedSubject,
              unit_code: normalizedUnit,
              course_slug: normalizedCourse,
              htmlfolder: matchedHtmlFolder,
            })
          : null;
        const list =
          lessonData?.classrooms ||
          lessonData?.classroomsid ||
          (lessonData?.classroom_id ? [lessonData.classroom_id] : []);
        const offlineMap: Record<string, boolean> = {};
        if (list.length > 0) {
          await Promise.all(
            list.map(async (item: any) => {
              const id = typeof item === 'string' ? item : item?.classroom_id || item?.id || '';
              if (!id) return;
              const check = await checkLocalClassroom(normalizedCourse, normalizedUnit, normalizedLesson, id).catch(() => null);
              if (check?.objectUrls) revokeLocalObjectUrls(check.objectUrls);
              offlineMap[id] = Boolean(check?.isOffline);
            })
          );
        } else {
          const check = await checkLocalClassroom(normalizedCourse, normalizedUnit, normalizedLesson, '').catch(() => null);
          const fallbackId = check?.record?.classroomId || '';
          if (check?.objectUrls) revokeLocalObjectUrls(check.objectUrls);
          if (fallbackId) {
            list.push(fallbackId);
            offlineMap[fallbackId] = Boolean(check?.isOffline);
          }
        }
        if (active) {
          setTitle(String(lessonData?.lesson_name || ''));
          setClassroomsList(list);
          setVersionOfflineMap(offlineMap);
        }
      } catch {
        // Offline / fallback handled by LocalClassroomPlayer resolver
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadContext();
    return () => {
      active = false;
    };
  }, [normalizedCourse, normalizedUnit, normalizedLesson, routeClassroomId]);

  const activeClassroomId = useMemo(() => {
    if (routeClassroomId) return routeClassroomId;
    const item = classroomsList[selectedVersionIdx] || classroomsList[0];
    if (!item) return '';
    return typeof item === 'string' ? item : String(item?.classroom_id || item?.id || '');
  }, [routeClassroomId, classroomsList, selectedVersionIdx]);

  const handleExit = () => {
    const historyIdx = typeof window !== 'undefined' ? Number((window.history.state as any)?.idx ?? 0) : 0;
    if (historyIdx > 0) {
      navigate(-1);
    } else if (normalizedCourse) {
      navigate(`/courses-v2/${normalizedCourse}`);
    } else {
      navigate('/courses-v2');
    }
  };

  return (
    <FeatureGuard feature="classroom" mode="page">
      {loading ? (
        <div className="fixed inset-0 bg-slate-950 flex items-center justify-center">
          <GifLoader size="lg" dark label="جاري تحضير مشغل الفصل التفاعلي..." />
        </div>
      ) : !normalizedCourse ? (
        <NoActivityAvailable />
      ) : (
        <ClassPlayer
          subject={normalizedCourse}
          unit={normalizedUnit}
          lesson={normalizedLesson}
          classroomId={activeClassroomId}
          title={title}
          classroomsList={classroomsList}
          selectedVersionIdx={selectedVersionIdx}
          onSelectVersion={setSelectedVersionIdx}
          versionOfflineMap={versionOfflineMap}
          isOnline={isOnline}
          forceLandscape={true}
          onExit={handleExit}
        />
      )}
    </FeatureGuard>
  );
};
