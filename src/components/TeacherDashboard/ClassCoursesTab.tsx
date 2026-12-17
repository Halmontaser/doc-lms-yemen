import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Plus, 
  Users, 
  Calendar, 
  Clock, 
  Share2, 
  Video, 
  Copy, 
  Check, 
  Sparkles, 
  Lock, 
  Globe, 
  Trash2, 
  X, 
  CheckCircle2, 
  Radio, 
  Send,
  Play,
  QrCode,
  Printer,
  Download,
  Filter,
  UserPlus,
  FileSpreadsheet,
  Layers,
  GraduationCap,
  Search,
  Edit3,
  FileEdit,
  Upload,
  KeyRound,
  CheckSquare,
  Square,
  ToggleLeft,
  ToggleRight,
  ArrowRightLeft,
  ChevronDown,
  Settings,
  MoreVertical
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { aiClient } from '../../services/aiClient';
import { TeacherItemActionSheet } from './TeacherItemActionSheet';
import { PrintableStudentCards } from './PrintableStudentCards';
import { PrintableClassRoster } from './PrintableClassRoster';
import { printMoeDocument } from '../../lib/printHelper';
import { EditClassModal } from './ClassCourses/EditClassModal';
import { MoveCopyStudentModal } from './ClassCourses/MoveCopyStudentModal';
import { GifLoader } from '../GifLoader';
import { CsvImportModal } from './ClassCourses/CsvImportModal';
import { FollowersEnrollModal } from './ClassCourses/FollowersEnrollModal';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ClassCourse, 
  ClassSession, 
  ClassStudent, 
  StudentBatch, 
  TeacherProfile,
  TeacherStudentContact,
  teacherService 
} from '../../services/teacherService';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CourseData } from '../CourseCard';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import { filterCoursesByStageAndSpecialization, StageTier } from '../../utils/curriculumTaxonomy';
import { BatchManagementModal } from './BatchManagementModal';
import { WhatsAppIcon } from '../ui';
import { buildSupportWhatsappUrl } from '../../lib/supportContact';
import { copyTextToClipboard } from '../../lib/clipboard';

export type ClassroomSubView = 'classes' | 'students' | 'batches';

interface ClassCoursesTabProps {
  teacherId: string;
  teacherName?: string;
  specialization?: string;
  stageTier?: StageTier;
  initialSubView?: ClassroomSubView;
}

export const ClassCoursesTab: React.FC<ClassCoursesTabProps> = ({
  teacherId,
  teacherName,
  specialization = 'الفيزياء',
  stageTier = 'secondary',
  initialSubView
}) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCourseSlug = searchParams.get('courseSlug');

  // Unified Classroom Sub-View: 'classes' | 'students' | 'batches'
  const [activeSubView, setActiveSubView] = useState<ClassroomSubView>(() => {
    const fromUrl = searchParams.get('subtab') as ClassroomSubView;
    if (fromUrl === 'students' || fromUrl === 'batches' || fromUrl === 'classes') return fromUrl;
    return initialSubView || 'classes';
  });

  // Sync activeSubView if URL subtab or initialSubView prop changes
  useEffect(() => {
    const fromUrl = searchParams.get('subtab') as ClassroomSubView;
    if (fromUrl === 'students' || fromUrl === 'batches' || fromUrl === 'classes') {
      setActiveSubView(fromUrl);
    } else if (initialSubView) {
      setActiveSubView(initialSubView);
    }
  }, [searchParams, initialSubView]);

  const handleSubViewChange = (view: ClassroomSubView) => {
    setActiveSubView(view);
    const next = new URLSearchParams(searchParams);
    next.set('subtab', view);
    setSearchParams(next, { replace: true });
  };

  // Filters for Students sub-view
  const [studentClassFilter, setStudentClassFilter] = useState<string>('all');
  const [studentBatchFilter, setStudentBatchFilter] = useState<string>('all');
  const [studentListSearch, setStudentListSearch] = useState<string>('');
  const [showQrInviteModal, setShowQrInviteModal] = useState<boolean>(false);
  const [copiedInviteLink, setCopiedInviteLink] = useState<boolean>(false);

  // New Batch inline state
  const [isCreatingBatchInline, setIsCreatingBatchInline] = useState(false);
  const [newBatchName, setNewBatchName] = useState('');
  const [newBatchGrade, setNewBatchGrade] = useState('10');
  const [newBatchYear, setNewBatchYear] = useState('2026-2027');
  const [newBatchSchool, setNewBatchSchool] = useState('');

  const [classes, setClasses] = useState<ClassCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiClassSummary, setAiClassSummary] = useState<string | null>(null);
  const [aiInsightMode, setAiInsightMode] = useState<'summary' | 'groups' | 'schedule'>('summary');
  const [loadingAiSummary, setLoadingAiSummary] = useState(false);
  const [isAiInsightOpen, setIsAiInsightOpen] = useState(false);

  // AI Classroom Draft Studio (Generate -> Preview -> Publish)
  const [isAiClassroomOpen, setIsAiClassroomOpen] = useState(false);
  const [aiDraftCourseSlug, setAiDraftCourseSlug] = useState('');
  const [aiDraftLessonCode, setAiDraftLessonCode] = useState('');
  const [aiDraftTitle, setAiDraftTitle] = useState('');
  const [generatingAiClassroom, setGeneratingAiClassroom] = useState(false);
  const [publishingDraftId, setPublishingDraftId] = useState<string | null>(null);
  const [aiClassroomDrafts, setAiClassroomDrafts] = useState<any[]>([]);
  const [activeAiDraft, setActiveAiDraft] = useState<any | null>(null);

  const loadAiClassroomDrafts = async () => {
    const res = await aiClient.listTeacherDrafts().catch(() => ({ ok: false, data: null as any }));
    if (res.ok && Array.isArray(res.data?.classroomDrafts)) {
      setAiClassroomDrafts(res.data.classroomDrafts);
      if (!activeAiDraft && res.data.classroomDrafts.length > 0) {
        setActiveAiDraft(res.data.classroomDrafts[0]);
      }
    }
  };

  const handleGenerateAiClassroomDraft = async () => {
    const slug = aiDraftCourseSlug || teacherAssignedCourses[0]?.subject_code || 'math10p1';
    const title = aiDraftTitle.trim() || `عرض تفاعلي لمقرر ${slug}`;
    setGeneratingAiClassroom(true);
    try {
      const res = await aiClient.generateClassroomDraft({
        courseSlug: slug,
        lessonCode: aiDraftLessonCode.trim() || undefined,
        title,
      });
      if (!res.ok) {
        showToast((res.data as any)?.error || 'تعذر توليد مسودة الفصل التفاعلي بالذكاء.', 'error');
        return;
      }
      const draft = (res.data as any)?.draft;
      if (draft) {
        setActiveAiDraft(draft);
        setAiClassroomDrafts((prev) => [draft, ...prev.filter((d) => d.id !== draft.id)]);
        showToast('تم إنشاء مسودة الفصل التفاعلي للمراجعة قبل النشر ✨');
      }
    } finally {
      setGeneratingAiClassroom(false);
    }
  };

  const handlePublishAiClassroomDraft = async (draftId: string) => {
    setPublishingDraftId(draftId);
    try {
      const res = await aiClient.publishClassroomDraft(draftId);
      if (!res.ok) {
        showToast((res.data as any)?.error || 'تعذر نشر مسودة الفصل التفاعلي.', 'error');
        return;
      }
      const updated = (res.data as any)?.draft;
      setAiClassroomDrafts((prev) => prev.map((d) => (d.id === draftId ? { ...d, ...(updated || {}), status: 'published' } : d)));
      if (activeAiDraft?.id === draftId) {
        setActiveAiDraft((prev: any) => (prev ? { ...prev, ...(updated || {}), status: 'published' } : prev));
      }
      showToast('تم اعتماد ونشر الفصل التفاعلي للطلاب بنجاح 🚀');
    } finally {
      setPublishingDraftId(null);
    }
  };

  const handleGenerateAiClassSummary = async (mode: 'summary' | 'groups' | 'schedule' = aiInsightMode) => {
    setAiInsightMode(mode);
    setLoadingAiSummary(true);
    try {
      const avg = teacherDirectoryStudents.length > 0
        ? Math.round(teacherDirectoryStudents.reduce((acc, s) => acc + (s.avg_score || 90), 0) / teacherDirectoryStudents.length)
        : 0;
      const summaryText = `عدد الفصول: ${classes.length}، عدد الشُعب: ${batches.length}، عدد الطلاب: ${teacherDirectoryStudents.length}، متوسط الأداء: ${avg}%`;
      const res = await aiClient.generateClassInsight(mode, {
        courseSlug: selectedCourseFilter !== 'all' ? selectedCourseFilter : undefined,
        classSummaryText: summaryText,
      });
      if (res.ok && res.data?.output) {
        setAiClassSummary(String(res.data.output));
        setIsAiInsightOpen(true);
      } else {
        showToast((res.data as any)?.error || 'تعذر توليد التحليل الذكي حالياً.', 'error');
      }
    } finally {
      setLoadingAiSummary(false);
    }
  };
  const [isCreatingClass, setIsCreatingClass] = useState(false);
  const [showAdvancedClassOptions, setShowAdvancedClassOptions] = useState(false);
  const [isCreatingSession, setIsCreatingSession] = useState<ClassCourse | null>(null);
  const [managingClass, setManagingClass] = useState<ClassCourse | null>(null);
  const [isManagingBatchesModal, setIsManagingBatchesModal] = useState(false);
  const [flyerClass, setFlyerClass] = useState<ClassCourse | null>(null);
  const [actionSheetClass, setActionSheetClass] = useState<ClassCourse | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3200);
  };

  // Curriculum courses from cache
  const [allCourses, setAllCourses] = useState<CourseData[]>([]);
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [courseFilterMode, setCourseFilterMode] = useState<'assigned' | 'all'>('assigned');

  // Teacher Batches
  const [batches, setBatches] = useState<StudentBatch[]>([]);

  // Class Students state for the management modal
  const [enrolledStudents, setEnrolledStudents] = useState<ClassStudent[]>([]);
  const [loadingEnrolled, setLoadingEnrolled] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentModalTab, setStudentModalTab] = useState<'roster' | 'batch_auto' | 'roster_select' | 'bulk_text' | 'share'>('roster');

  // Generation & Student Management Suite States
  const [isPrintCardsOpen, setIsPrintCardsOpen] = useState(false);
  const [isPrintRosterOpen, setIsPrintRosterOpen] = useState(false);
  const [isWhatsAppBroadcastOpen, setIsWhatsAppBroadcastOpen] = useState(false);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [movingStudent, setMovingStudent] = useState<ClassStudent | null>(null);
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [targetClassId, setTargetClassId] = useState<string>('');
  const [moveCopyMode, setMoveCopyMode] = useState<'move' | 'copy'>('move');
  const [isExecutingMove, setIsExecutingMove] = useState(false);
  const [isGeneratingCodes, setIsGeneratingCodes] = useState(false);

  const loadEnrolled = async (classId: string) => {
    setLoadingEnrolled(true);
    try {
      const updated = await teacherService.getClassCourseEnrolledStudents(classId);
      setEnrolledStudents(updated);
    } catch (err) {
      console.warn('Error reloading enrolled students:', err);
    } finally {
      setLoadingEnrolled(false);
    }
  };

  const handleToggleSelectStudent = (id: string) => {
    setSelectedStudentIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const handleSelectAllStudents = () => {
    if (selectedStudentIds.length === enrolledStudents.length) {
      setSelectedStudentIds([]);
    } else {
      setSelectedStudentIds(enrolledStudents.map(s => s.id));
    }
  };

  const handleBulkRemoveStudents = async () => {
    if (!managingClass || selectedStudentIds.length === 0) return;
    if (!window.confirm(`هل أنت متأكد من حذف ${selectedStudentIds.length} طالب من الفصل الدراسي؟`)) return;

    for (const sid of selectedStudentIds) {
      const student = enrolledStudents.find(s => s.id === sid);
      if (student) {
        await teacherService.removeStudentFromClass(
          managingClass.id, 
          student.student_id || student.id || student.student_code || ''
        );
      }
    }
    setSelectedStudentIds([]);
    await loadEnrolled(managingClass.id);
    await loadData();
    showToast('تم حذف الطلاب المحددين من الفصل بنجاح.');
  };

  const handleExecuteMoveStudent = async () => {
    if (!managingClass || !targetClassId) return;
    setIsExecutingMove(true);
    try {
      if (movingStudent) {
        const res = await teacherService.moveStudentBetweenClasses({
          studentIdOrCode: movingStudent.student_id || movingStudent.student_code || movingStudent.id,
          fromClassId: managingClass.id,
          toClassId: targetClassId,
          copyOnly: moveCopyMode === 'copy'
        });
        showToast(res.message);
      } else if (selectedStudentIds.length > 0) {
        let count = 0;
        for (const sid of selectedStudentIds) {
          const s = enrolledStudents.find(x => x.id === sid);
          if (s) {
            await teacherService.moveStudentBetweenClasses({
              studentIdOrCode: s.student_id || s.student_code || s.id,
              fromClassId: managingClass.id,
              toClassId: targetClassId,
              copyOnly: moveCopyMode === 'copy'
            });
            count++;
          }
        }
        showToast(`تم ${moveCopyMode === 'copy' ? 'نسخ' : 'نقل'} ${count} طالب إلى الفصل الجديد بنجاح!`);
        setSelectedStudentIds([]);
      }
      setIsMoveModalOpen(false);
      setMovingStudent(null);
      setTargetClassId('');
      await loadEnrolled(managingClass.id);
      await loadData();
    } catch (e) {
      console.error(e);
      showToast('حدث خطأ أثناء نقل الطالب.', 'error');
    } finally {
      setIsExecutingMove(false);
    }
  };

  const handleGenerateCodes = async () => {
    if (!managingClass) return;
    setIsGeneratingCodes(true);
    try {
      const res = await teacherService.generateMissingStudentCodes(managingClass.id);
      await loadEnrolled(managingClass.id);
      if (res.updatedCount > 0) {
        showToast(`تم توليد وتحديث ${res.updatedCount} كود تسجيل بنجاح! ✨`);
      } else {
        showToast('جميع الطلاب يملكون أكواد تسجيل مسبقاً.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsGeneratingCodes(false);
    }
  };

  // Multi-select roster state
  const [teacherDirectoryStudents, setTeacherDirectoryStudents] = useState<any[]>([]);
  const [selectedDirectoryStudentIds, setSelectedDirectoryStudentIds] = useState<string[]>([]);
  const [selectedBatchForEnrollment, setSelectedBatchForEnrollment] = useState<string>('');

  // Bulk paste text state
  const [bulkText, setBulkText] = useState('');
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  // New Class Form State
  const [selectedCourseSlug, setSelectedCourseSlug] = useState<string>('');
  const [classTitle, setClassTitle] = useState('');
  const [sectionSuffix, setSectionSuffix] = useState('شعبة المتفوقين');
  const [subject, setSubject] = useState(specialization);
  const [grade, setGrade] = useState('10');
  const [term, setTerm] = useState('1');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 4);
    return d.toISOString().split('T')[0];
  });
  const [durationMonths, setDurationMonths] = useState(4);
  const [maxStudents, setMaxStudents] = useState(60);
  const [description, setDescription] = useState('');
  const [initialBatchId, setInitialBatchId] = useState<string>('');
  const [isActive, setIsActive] = useState(true);
  const [isPublished, setIsPublished] = useState(true);

  // Edit Class Form State
  const [editingClass, setEditingClass] = useState<ClassCourse | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editGrade, setEditGrade] = useState('10');
  const [editTerm, setEditTerm] = useState('1');
  const [editStartDate, setEditStartDate] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editMaxStudents, setEditMaxStudents] = useState(60);
  const [editDescription, setEditDescription] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [editIsPublished, setEditIsPublished] = useState(true);

  // CSV File & Structured Import State
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [parsedCsvStudents, setParsedCsvStudents] = useState<Array<{ name: string; phone?: string; school?: string }>>([]);
  const [importedCodesSummary, setImportedCodesSummary] = useState<ClassStudent[]>([]);

  // Followers & Direct Contacts State
  const [followersList, setFollowersList] = useState<TeacherStudentContact[]>([]);
  const [loadingFollowers, setLoadingFollowers] = useState(false);
  const [followerSearch, setFollowerSearch] = useState('');
  const [selectedFollowerIds, setSelectedFollowerIds] = useState<string[]>([]);

  // New Session Form State
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionDesc, setSessionDesc] = useState('');
  const [sessionDuration, setSessionDuration] = useState(60);


  // 1. Load Classes, Batches, Curriculum Courses, and Students
  const handledUrlSlugRef = React.useRef<string | null>(null);
  const loadData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [classList, batchList, dirStudents] = await Promise.all([
        teacherService.getClassCourses(teacherId),
        teacherService.getTeacherBatches(teacherId),
        teacherService.getTeacherStudents(teacherId)
      ]);
      setClasses(classList);
      setBatches(batchList);
      setTeacherDirectoryStudents(dirStudents || []);

      const cached = getCsvCacheSync();
      if (cached && cached.length > 0) {
        setAllCourses(cached);
      } else {
        const fresh = await loadCsvCache();
        setAllCourses(fresh || []);
      }
    } catch (err) {
      console.warn('Failed to load classes or courses:', err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadData(classes.length > 0);
  }, [teacherId]);

  // Teacher's Assigned Courses filtered by specialization and stage
  const teacherAssignedCourses = useMemo(() => {
    return filterCoursesByStageAndSpecialization(
      allCourses,
      specialization,
      stageTier
    );
  }, [allCourses, specialization, stageTier]);

  // Handle URL courseSlug deep-link (from "حصة" button in TeacherAssignedCoursesTable) — fire once per slug
  useEffect(() => {
    if (urlCourseSlug && allCourses.length > 0 && handledUrlSlugRef.current !== urlCourseSlug) {
      const matched = allCourses.find(c => c.subject_code === urlCourseSlug);
      if (matched) {
        handledUrlSlugRef.current = urlCourseSlug;
        setSelectedCourseSlug(matched.subject_code);
        setSubject(matched.subject || specialization);
        setGrade(String(matched.grade || '10'));
        setTerm(String(matched.part || '1'));
        setClassTitle(`فصل: ${matched.title} - ${sectionSuffix}`);
        setIsCreatingClass(true);
      }
    }
  }, [urlCourseSlug, allCourses]);

  // Handle course selection in create modal
  const handleCourseSelection = (slug: string) => {
    setSelectedCourseSlug(slug);
    const matched = allCourses.find(c => c.subject_code === slug);
    if (matched) {
      setSubject(matched.subject || specialization);
      setGrade(String(matched.grade || '10'));
      setTerm(String(matched.part || '1'));
      setClassTitle(`فصل: ${matched.title} - ${sectionSuffix}`);
    }
  };

  // Filter classes shown on the dashboard by course
  const displayedClasses = useMemo(() => {
    if (selectedCourseFilter === 'all') return classes;
    return classes.filter(c => c.course_slug === selectedCourseFilter);
  }, [classes, selectedCourseFilter]);

  // Load enrolled students when opening the student management modal
  const handleOpenStudentsModal = async (cls: ClassCourse) => {
    setManagingClass(cls);
    setLoadingEnrolled(true);
    setStudentModalTab('roster');
    try {
      const [enrolled, directory] = await Promise.all([
        teacherService.getClassCourseEnrolledStudents(cls.id),
        teacherService.getTeacherStudents(teacherId)
      ]);
      setEnrolledStudents(enrolled);
      setTeacherDirectoryStudents(directory);
      setSelectedDirectoryStudentIds([]);
    } catch (err) {
      console.warn('Error loading class students:', err);
    } finally {
      setLoadingEnrolled(false);
    }
  };

  // 1-Click Auto-Enroll Batch
  const handleAutoEnrollBatch = async (batchId: string) => {
    if (!managingClass || !batchId) return;
    setSaving(true);
    try {
      const res = await teacherService.enrollBatchInClassCourse(managingClass.id, batchId, teacherId);
      showToast(res.message, 'success');
      const updated = await teacherService.getClassCourseEnrolledStudents(managingClass.id);
      setEnrolledStudents(updated);
      setStudentModalTab('roster');
      loadData();
    } catch (err) {
      console.error('Batch auto-enroll error:', err);
      showToast('حدث خطأ أثناء إضافة الدفعة.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Auto-Enroll Multi-Selected Students from Directory
  const handleEnrollSelectedStudents = async () => {
    if (!managingClass || selectedDirectoryStudentIds.length === 0) return;
    setSaving(true);
    try {
      await teacherService.autoEnrollStudentsInClass(
        managingClass.id,
        selectedDirectoryStudentIds,
        teacherId,
        selectedBatchForEnrollment || undefined,
        'roster_select'
      );
      showToast(`تمت إضافة ${selectedDirectoryStudentIds.length} طالب إلى الفصل بنجاح!`, 'success');
      const updated = await teacherService.getClassCourseEnrolledStudents(managingClass.id);
      setEnrolledStudents(updated);
      setSelectedDirectoryStudentIds([]);
      setStudentModalTab('roster');
      loadData();
    } catch (err) {
      console.error('Enroll selected error:', err);
      showToast('حدث خطأ أثناء إضافة الطلاب المحددين.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Bulk Text / CSV Import
  const handleBulkTextImport = async () => {
    if (!managingClass || !bulkText.trim()) return;
    setSaving(true);
    try {
      const res = await teacherService.bulkImportStudentsFromText(
        managingClass.id,
        bulkText,
        teacherId,
        selectedBatchForEnrollment || undefined
      );
      setBulkFeedback(`تم استيراد ${res.addedCount} طالب بنجاح!`);
      showToast(`تم استيراد ${res.addedCount} طالب بنجاح!`, 'success');
      setBulkText('');
      const updated = await teacherService.getClassCourseEnrolledStudents(managingClass.id);
      setEnrolledStudents(updated);
      loadData();
    } catch (err) {
      console.error('Bulk import error:', err);
      showToast('حدث خطأ أثناء استيراد الكشف.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Remove student from class
  const handleRemoveStudent = async (studentId: string) => {
    if (!managingClass || !window.confirm('هل أنت متأكد من رغبتك في إزالة هذا الطالب من الفصل؟')) return;
    try {
      await teacherService.removeStudentFromClass(managingClass.id, studentId);
      setEnrolledStudents(prev => prev.filter(s => s.student_id !== studentId));
      showToast('تمت إزالة الطالب من الفصل', 'info');
      loadData();
    } catch (err) {
      console.error('Remove student error:', err);
      showToast('حدث خطأ أثناء إزالة الطالب', 'error');
    }
  };

  // Create new ClassCourse
  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classTitle.trim()) {
      showToast('يرجى إدخال اسم الفصل.', 'error');
      return;
    }

    if (startDate && endDate && new Date(endDate).getTime() <= new Date(startDate).getTime()) {
      showToast('تاريخ نهاية الفصل الدراسي يجب أن يكون بعد تاريخ البداية.', 'error');
      return;
    }

    setSaving(true);
    const matchedCourse = allCourses.find(c => c.subject_code === selectedCourseSlug);

    try {
      const created = await teacherService.createClassCourse(teacherId, {
        title: classTitle,
        course_id: matchedCourse?.id || matchedCourse?.subject_code,
        course_slug: selectedCourseSlug || undefined,
        course_title: matchedCourse?.title || undefined,
        subject,
        grade,
        term,
        start_date: startDate,
        end_date: endDate,
        max_students: maxStudents,
        is_public: isPublished,
        is_active: isActive,
        is_published: isPublished,
        tenant_id: null,
        description
      });

      // If teacher selected an initial batch, auto-enroll them right away!
      if (initialBatchId) {
        await teacherService.enrollBatchInClassCourse(created.id, initialBatchId, teacherId);
      }

      showToast('تم إنشاء فصل المقرر بنجاح!', 'success');
      setIsCreatingClass(false);
      loadData();
      setClassTitle('');
      setDescription('');
      setSelectedCourseSlug('');
      setInitialBatchId('');
    } catch (err) {
      console.error('Create class error:', err);
      showToast('حدث خطأ أثناء إنشاء الفصل.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Start Editing Class
  const handleStartEditClass = (cls: ClassCourse) => {
    setEditingClass(cls);
    setEditTitle(cls.title);
    setEditSubject(cls.subject);
    setEditGrade(cls.grade);
    setEditTerm(cls.term || '1');
    setEditStartDate(cls.start_date || new Date().toISOString().split('T')[0]);
    setEditEndDate(cls.end_date || '');
    setEditMaxStudents(cls.max_students || 60);
    setEditDescription(cls.description || '');
    setEditIsActive(cls.is_active !== false);
    setEditIsPublished(cls.is_published !== false);
  };

  // Save Class Edits
  const handleSaveEditClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass) return;
    setSaving(true);
    try {
      const updated = await teacherService.updateClassCourse(
        editingClass.id,
        {
          title: editTitle.trim(),
          subject: editSubject,
          grade: editGrade,
          term: editTerm,
          start_date: editStartDate,
          end_date: editEndDate,
          max_students: editMaxStudents,
          description: editDescription.trim(),
          is_active: editIsActive,
          is_published: editIsPublished
        },
        teacherId
      );
      setClasses(prev => prev.map(c => c.id === updated.id ? updated : c));
      if (managingClass && managingClass.id === updated.id) {
        setManagingClass(updated);
      }
      setEditingClass(null);
      showToast('تم تحديث وتعديل بيانات الفصل بنجاح! 💾', 'success');
    } catch (err) {
      console.error('Save edit class error:', err);
      showToast('حدث خطأ أثناء حفظ تعديلات الفصل.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Toggle Class Active Status
  const handleToggleClassActive = async (cls: ClassCourse, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextVal = !(cls.is_active !== false);
    try {
      const updated = await teacherService.updateClassCourse(cls.id, { is_active: nextVal }, teacherId);
      setClasses(prev => prev.map(c => c.id === cls.id ? updated : c));
      if (managingClass?.id === cls.id) setManagingClass(updated);
      showToast(nextVal ? 'تم تفعيل الفصل بنجاح 🟢' : 'تم إيقاف الفصل مؤقتاً ⏸️', 'info');
    } catch (err) {
      showToast('تعذر تغيير حالة تفعيل الفصل', 'error');
    }
  };

  // Toggle Class Published Status
  const handleToggleClassPublished = async (cls: ClassCourse, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const nextVal = !(cls.is_published !== false);
    try {
      const updated = await teacherService.updateClassCourse(cls.id, { is_published: nextVal }, teacherId);
      setClasses(prev => prev.map(c => c.id === cls.id ? updated : c));
      if (managingClass?.id === cls.id) setManagingClass(updated);
      showToast(nextVal ? 'تم نشر الفصل للطلاب 🌐' : 'تم جعل الفصل مسودة خاصة 🔒', 'info');
    } catch (err) {
      showToast('تعذر تغيير حالة نشر الفصل', 'error');
    }
  };

  // Delete Class
  const handleDeleteClass = async (cls: ClassCourse) => {
    if (typeof window !== 'undefined' && !window.confirm(`هل أنت متأكد من حذف الفصل "${cls.title}"؟`)) {
      return;
    }
    try {
      await supabase.from('class_courses').delete().eq('id', cls.id);
    } catch (err) {
      console.warn('DB delete class_course fallback:', err);
    }
    setClasses(prev => {
      const remaining = prev.filter(c => c.id !== cls.id);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(`lms_teacher_class_courses_${teacherId}`, JSON.stringify(remaining));
        }
      } catch {}
      return remaining;
    });
    if (managingClass?.id === cls.id) setManagingClass(null);
    showToast('تم حذف الفصل الدراسي بنجاح', 'info');
  };

  // Parse CSV Lines
  const parseCsvContent = (content: string) => {
    const lines = content.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parsed: Array<{ name: string; phone?: string; school?: string }> = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (i === 0 && (line.includes('الاسم') || line.toLowerCase().includes('name') || line.includes('اسم الطالب'))) {
        continue;
      }
      const parts = line.split(/[,;\t]+/).map(p => p.trim());
      if (parts.length === 0 || !parts[0]) continue;

      let name = parts[0];
      let phone = parts[1] || '';
      let school = parts[2] || '';

      if (/^[0-9+]{7,}$/.test(name) && parts[1]) {
        phone = name;
        name = parts[1];
      }

      parsed.push({ name, phone, school });
    }
    return parsed;
  };

  // Handle CSV file selection
  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const parsed = parseCsvContent(text);
      setParsedCsvStudents(parsed);
      setBulkText(text);
      if (parsed.length > 0) {
        showToast(`تم التعرف على (${parsed.length}) طالب من الملف بنجاح!`, 'info');
      } else {
        showToast('تعذر استخراج بيانات الطلاب من الملف. يرجى التأكد من التنسيق.', 'error');
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  // Execute Structured CSV Import
  const handleExecuteCsvImport = async () => {
    if (!managingClass) return;
    let listToImport = parsedCsvStudents;
    if (listToImport.length === 0 && bulkText.trim()) {
      listToImport = parseCsvContent(bulkText);
    }
    if (listToImport.length === 0) {
      showToast('يرجى اختيار ملف CSV أو لصق أسماء وأرقام الطلاب.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await teacherService.importStudentsFromCsv(
        managingClass.id,
        listToImport,
        teacherId,
        selectedBatchForEnrollment || undefined
      );
      setImportedCodesSummary(res.importedStudents);
      setBulkFeedback(`تم استيراد ${res.addedCount} طالب بنجاح وتوليد أكواد التسجيل الخاصة بهم! 🚀`);
      showToast(`تم استيراد ${res.addedCount} طالب وتوليد الأكواد بنجاح!`, 'success');
      setBulkText('');
      setParsedCsvStudents([]);
      setCsvFile(null);
      const updated = await teacherService.getClassCourseEnrolledStudents(managingClass.id);
      setEnrolledStudents(updated);
      loadData();
    } catch (err) {
      console.error('CSV import error:', err);
      showToast('حدث خطأ أثناء استيراد الكشف.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Load followers & contacts
  const handleLoadFollowers = async () => {
    setLoadingFollowers(true);
    try {
      const list = await teacherService.getTeacherFollowersAndStudents(teacherId);
      setFollowersList(list);
    } catch (e) {
      console.warn('Load followers error:', e);
    } finally {
      setLoadingFollowers(false);
    }
  };

  // Enroll selected followers
  const handleEnrollSelectedFollowers = async () => {
    if (!managingClass || selectedFollowerIds.length === 0) return;
    setSaving(true);
    try {
      await teacherService.autoEnrollStudentsInClass(
        managingClass.id,
        selectedFollowerIds,
        teacherId,
        selectedBatchForEnrollment || undefined,
        'roster_select'
      );
      showToast(`تمت إضافة (${selectedFollowerIds.length}) طلاب من المتابعين بنجاح!`, 'success');
      setSelectedFollowerIds([]);
      const updated = await teacherService.getClassCourseEnrolledStudents(managingClass.id);
      setEnrolledStudents(updated);
      loadData();
    } catch (err) {
      console.error('Enroll followers error:', err);
      showToast('تعذر إضافة الطلاب المحددين.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Copy single student code
  const handleCopyStudentCode = (codeStr: string) => {
    copyTextToClipboard(codeStr);
    showToast(`تم نسخ كود الطالب: ${codeStr}`, 'success');
  };

  // 1-Tap WhatsApp Student Invite
  const handleWhatsAppStudentInvite = (cls: ClassCourse, student: ClassStudent) => {
    const codeVal = student.student_code || cls.invite_code;
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/join-class/${codeVal}`;
    const text = `🇾🇪 *دعوة انضمام خاصة لفصل دراسي - LMS Yemen*
عزيزي الطالب *${student.student_name}*، تمت إضافتك إلى فصل:
📚 *${cls.title}*
👨‍🏫 *المعلم:* الأستاذ ${teacherName || 'معلمك'}
🔑 *كودك الخاص لتفعيل المقعد والتسجيل:* *${codeVal}*

اضغط على الرابط التالي لتفعيل مقعدك والدخول فوراً:
${link}

أهلاً بك معنا ونتمنى لك التوفيق والنجاح! 🌟`;

    const phone = student.student_phone ? (student.student_phone.startsWith('967') ? student.student_phone : `967${student.student_phone.replace(/^0+/, '')}`) : '';
    const url = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // Launch live session
  const handleLaunchNewSession = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCreatingSession || !sessionTitle.trim()) return;

    setSaving(true);
    try {
      const sess = await teacherService.createClassSession({
        class_course_id: isCreatingSession.id,
        class_title: isCreatingSession.title,
        teacher_id: teacherId,
        teacher_name: teacherName || 'المعلم',
        subject: isCreatingSession.subject || specialization || 'الفيزياء',
        grade: isCreatingSession.grade || '10',
        course_slug: isCreatingSession.course_slug,
        course_id: isCreatingSession.course_id || isCreatingSession.course_slug,
        title: sessionTitle.trim(),
        description: sessionDesc?.trim(),
        duration_minutes: sessionDuration,
        session_type: 'study_party',
        is_private: false
      });

      setIsCreatingSession(null);
      setSessionTitle('');
      setSessionDesc('');
      navigate(`/session/${sess.share_token}`);
    } catch (err) {
      console.error('Launch session error:', err);
      showToast('حدث خطأ أثناء إطلاق الحصة.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyInviteCode = (cls: ClassCourse) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/join-class/${cls.invite_code}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      copyTextToClipboard(link).catch(() => {
        fallbackCopyText(link);
      });
    } else {
      fallbackCopyText(link);
    }
    setCopiedCode(cls.id);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const fallbackCopyText = (text: string) => {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    try {
      document.execCommand('copy');
    } catch (err) {
      console.warn('Fallback copy error:', err);
    }
    document.body.removeChild(textArea);
  };

  const handleWhatsAppClassInvite = (cls: ClassCourse) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/join-class/${cls.invite_code}`;
    const msg = `🇾🇪 دعوة خاصة من الأستاذ ${teacherName || ''} للانضمام إلى فصل المقرر:\n"${cls.title}" (مادة ${cls.subject} - الصف ${cls.grade})\nكود الانضمام: ${cls.invite_code}\n⏳ المدة: الفصل الدراسي الأول (متبقي ${cls.days_remaining || 90} يوماً)\nرابط الانضمام المباشر:\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleTelegramClassInvite = (cls: ClassCourse) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/join-class/${cls.invite_code}`;
    const msg = `🇾🇪 دعوة خاصة من الأستاذ ${teacherName || ''} للانضمام إلى فصل المقرر:\n"${cls.title}" (مادة ${cls.subject} - الصف ${cls.grade})\nكود الانضمام: ${cls.invite_code}\n⏳ متبقي ${cls.days_remaining || 90} يوماً\n${link}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleGeneralWhatsAppInvite = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/teachers/${teacherId}`;
    const msg = `🇾🇪 مرحباً بكم! يسر الأستاذ ${teacherName || ''} (${specialization}) دعوتكم لمتابعة فصوله الدراسية والمقررات الرسمية والواجبات المعتمدة عبر منصة مدرستي اليمن:\n${link}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const handleCopyGeneralInviteLink = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
    const link = `${origin}/teachers/${teacherId}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      copyTextToClipboard(link).catch(() => fallbackCopyText(link));
    } else {
      fallbackCopyText(link);
    }
    setCopiedInviteLink(true);
    showToast('تم نسخ رابط الانضمام العام بنجاح!', 'success');
    setTimeout(() => setCopiedInviteLink(false), 2500);
  };

  const handleCreateBatchInline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBatchName.trim()) {
      showToast('يرجى كتابة اسم الشُعبة/الدفعة', 'error');
      return;
    }
    setSaving(true);
    try {
      await teacherService.createStudentBatch(teacherId, {
        name: newBatchName.trim(),
        grade: newBatchGrade,
        school_name: newBatchSchool.trim() || 'مدارس الجمهورية اليمنية',
        academic_year: newBatchYear,
        description: 'تم الإنشاء من لوحة الفصول الموحدة'
      });
      showToast('تم إنشاء الشُعبة بنجاح!', 'success');
      setNewBatchName('');
      setIsCreatingBatchInline(false);
      await loadData();
    } catch (err) {
      console.error('Create batch error:', err);
      showToast('تعذر إنشاء الشُعبة', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAssignBatchToClass = async (batchId: string, classId: string) => {
    if (!batchId || !classId) return;
    setSaving(true);
    try {
      const res = await teacherService.enrollBatchInClassCourse(classId, batchId, teacherId);
      showToast(res.message || 'تم ربط طلاب الشُعبة بالفصل بنجاح!', 'success');
      await loadData();
    } catch (err) {
      console.error('Assign batch error:', err);
      showToast('تعذر ربط الشُعبة بالفصل', 'error');
    } finally {
      setSaving(false);
    }
  };

  const filteredStudents = useMemo(() => {
    let list = teacherDirectoryStudents;
    if (studentListSearch.trim()) {
      const q = studentListSearch.toLowerCase().trim();
      list = list.filter((s: any) => 
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.school && s.school.toLowerCase().includes(q)) ||
        (s.grade != null && String(s.grade).includes(q)) ||
        (s.phone != null && String(s.phone).includes(q))
      );
    }
    return list;
  }, [teacherDirectoryStudents, studentListSearch]);

  return (
    <div className="space-y-6" dir="rtl">
      {/* 3-WAY SUB-VIEW SWITCHER: Classes & Courses | Students Roster | Batches & Sections */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 shadow-sm">
        <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="أقسام الفصول والطلاب">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'classes'}
            onClick={() => handleSubViewChange('classes')}
            className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer ${
              activeSubView === 'classes'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">الفصول والمقررات</span>
            <span className="sm:hidden font-bold">الفصول</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${activeSubView === 'classes' ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              {classes.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'students'}
            onClick={() => handleSubViewChange('students')}
            className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer ${
              activeSubView === 'students'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">سجل الطلاب</span>
            <span className="sm:hidden font-bold">الطلاب</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${activeSubView === 'students' ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              {teacherDirectoryStudents.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'batches'}
            onClick={() => handleSubViewChange('batches')}
            className={`min-h-[44px] px-2 sm:px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer ${
              activeSubView === 'batches'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">الشُعب والدفع</span>
            <span className="sm:hidden font-bold">الشُعب</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${activeSubView === 'batches' ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              {batches.length}
            </span>
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 1. CLASSES SUB-VIEW */}
      {/* ======================================================== */}
      {activeSubView === 'classes' && (
        <div className="space-y-6">

      {/* Course Filter Bar (Filter classes by Teacher Assigned Courses) */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 text-xs">
        <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap flex-1 min-w-0 pb-0.5">
          <span className="hidden sm:flex text-slate-700 dark:text-slate-300 font-bold text-xs items-center gap-1 ml-1 shrink-0">
            <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            تصفية بالمقرر:
          </span>

          <button
            type="button"
            onClick={() => setSelectedCourseFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] shrink-0 whitespace-nowrap ${
              selectedCourseFilter === 'all'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            جميع الفصول ({classes.length})
          </button>

          {teacherAssignedCourses.slice(0, 6).map(c => {
            const isSelected = selectedCourseFilter === c.subject_code;
            const count = classes.filter(cls => cls.course_slug === c.subject_code).length;
            const gradeLabel = c.grade ? ` (صف ${c.grade})` : '';
            return (
              <button
                key={c.subject_code}
                type="button"
                onClick={() => setSelectedCourseFilter(c.subject_code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] flex items-center gap-1.5 shrink-0 whitespace-nowrap ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{c.title}{gradeLabel}</span>
                {count > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setIsAiClassroomOpen(true);
              if (!aiDraftCourseSlug && teacherAssignedCourses[0]?.subject_code) {
                setAiDraftCourseSlug(teacherAssignedCourses[0].subject_code);
              }
              loadAiClassroomDrafts();
            }}
            className="px-3 py-1.5 min-h-[36px] bg-purple-600/10 hover:bg-purple-600/20 text-purple-700 dark:text-purple-300 border border-purple-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">فصل تفاعلي AI</span>
            <span className="sm:hidden">AI</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCreatingClass(true)}
            className="px-3 sm:px-3.5 py-1.5 min-h-[36px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">+ فصل جديد</span>
            <span className="sm:hidden">فصل</span>
          </button>
        </div>
      </div>

      {/* ClassCourses Grid */}
      {loading ? (
        <GifLoader size="md" label="جاري تحميل فصول المقررات والشُعب..." className="py-16" />
      ) : displayedClasses.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-3 shadow-sm">
          <BookOpen className="w-12 h-12 text-slate-400 dark:text-slate-500 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">لا توجد فصول دراسية في هذا التصنيف</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto font-medium">
            أنشئ فصلاً دراسياً لمادتك لدعوة الطلاب أو إضافة شُعبتك تلقائياً، واستضافة الحصص التفاعلية.
          </p>
          <button
            onClick={() => setIsCreatingClass(true)}
            className="px-4 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-500 transition-colors cursor-pointer shadow-md min-h-[40px]"
          >
            إنشاء أول فصل
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-5">
          {displayedClasses.map(cls => (
            <div
              key={cls.id}
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth < 640) {
                  setActionSheetClass(cls);
                }
              }}
              className="group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-sm transition-all flex flex-col justify-between cursor-pointer sm:cursor-default"
            >
              {/* ── Mobile Ultra-Clean Card (< sm) ── */}
              <div className="sm:hidden flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border inline-flex items-center gap-1 ${
                      cls.is_active !== false
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                        : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                    }`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${cls.is_active !== false ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                      <span>{cls.is_active !== false ? 'نشط' : 'متوقف'}</span>
                    </span>

                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      cls.is_published !== false
                        ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20'
                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                    }`}>
                      {cls.is_published !== false ? 'منشور' : 'مسودة'}
                    </span>

                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/20">
                      {cls.subject} • الصف {cls.grade}
                    </span>
                  </div>

                  <h3 className="font-black text-slate-900 dark:text-white text-sm leading-snug truncate">
                    {cls.title}
                  </h3>

                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 truncate">
                    <span>👥 {cls.students_count ?? 0} طالب</span>
                    <span>•</span>
                    <span className="font-mono text-blue-600 dark:text-blue-300">كود: {cls.invite_code}</span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setActionSheetClass(cls);
                  }}
                  aria-label="خيارات الفصل"
                  title="خيارات الفصل"
                  className="min-h-[44px] min-w-[44px] -ml-1 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>
              </div>

              {/* ── Desktop Rich Card (sm+) ── */}
              <div className="hidden sm:flex flex-col justify-between h-full">
                <div>
                  {/* Badges */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-300 border border-blue-500/20">
                        {cls.subject} • الصف {cls.grade}
                      </span>
                      {cls.course_title && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20 truncate max-w-[150px]">
                          {cls.course_title}
                        </span>
                      )}

                      {/* Active Property Badge & Toggle */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleClassActive(cls, e)}
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 transition-all cursor-pointer ${
                          cls.is_active !== false
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 hover:bg-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20 hover:bg-rose-500/20'
                        }`}
                        title="انقر لتبديل حالة تفعيل الفصل"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${cls.is_active !== false ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                        <span>{cls.is_active !== false ? 'نشط' : 'متوقف'}</span>
                      </button>

                      {/* Publish Property Badge & Toggle */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleClassPublished(cls, e)}
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 transition-all cursor-pointer ${
                          cls.is_published !== false
                            ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20 hover:bg-sky-500/20'
                            : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20 hover:bg-amber-500/20'
                        }`}
                        title="انقر لتبديل حالة نشر الفصل"
                      >
                        <span>{cls.is_published !== false ? '🌐 منشور' : '🔒 مسودة'}</span>
                      </button>
                    </div>

                    {/* Edit Class Button */}
                    <button
                      type="button"
                      onClick={() => handleStartEditClass(cls)}
                      className="p-2 min-h-[36px] min-w-[36px] text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 hover:bg-blue-500/10 rounded-xl transition-colors cursor-pointer shrink-0 flex items-center justify-center"
                      title="تعديل بيانات الفصل"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </div>

                  <h3 className="font-bold text-slate-900 dark:text-white text-base mb-1.5">{cls.title}</h3>
                  {cls.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-3 leading-relaxed">{cls.description}</p>
                  )}

                  {/* Class Stats, Start Date & Code Bar */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl my-3 space-y-2 text-xs border border-slate-200 dark:border-slate-800/60">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
                        <Calendar className="w-3.5 h-3.5 text-blue-500" />
                        <span>البداية:</span>
                        <strong className="text-slate-900 dark:text-white font-bold">{cls.start_date || 'اليوم'}</strong>
                        {cls.end_date && (
                          <span className="text-slate-400 text-[11px] mr-1">(النهاية: {cls.end_date})</span>
                        )}
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20">
                        متبقي {cls.days_remaining ?? 60} يوماً
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="flex items-center gap-4">
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          الطلاب: <strong className="text-slate-900 dark:text-white font-bold">{cls.students_count ?? 0} / {cls.max_students}</strong>
                        </span>
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          الحصص: <strong className="text-emerald-700 dark:text-emerald-400 font-bold">{cls.sessions_count ?? 0}</strong>
                        </span>
                      </div>

                      <div className="flex items-center gap-1 font-mono text-xs bg-slate-100 dark:bg-slate-900 px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-700">
                        <span className="text-slate-700 dark:text-slate-300 font-medium">كود:</span>
                        <span className="text-blue-600 dark:text-blue-300 font-bold">{cls.invite_code}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Desktop Hover-Reveal Action Strip + Quick Sheet Trigger */}
                <div className="hidden sm:flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100 transition-opacity">
                    <button
                      type="button"
                      onClick={() => handleOpenStudentsModal(cls)}
                      className="min-h-[38px] px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-blue-600 dark:text-blue-300 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer border border-blue-500/20"
                      title="الطلاب والشُعب"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>الطلاب ({cls.students_count ?? 0})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsCreatingSession(cls)}
                      className="min-h-[38px] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                      title="بدء حصة تفاعلية"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>حصة تفاعلية</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleWhatsAppClassInvite(cls)}
                      className="w-9 h-9 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl flex items-center justify-center transition-colors cursor-pointer border border-emerald-500/20"
                      title="مشاركة واتساب"
                      aria-label="مشاركة واتساب"
                    >
                      <WhatsAppIcon className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyInviteCode(cls)}
                      className="w-9 h-9 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl flex items-center justify-center transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
                      title="نسخ رابط الانضمام"
                      aria-label="نسخ رابط الانضمام"
                    >
                      {copiedCode === cls.id ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => setFlyerClass(cls)}
                      className="w-9 h-9 bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded-xl flex items-center justify-center transition-colors cursor-pointer border border-purple-500/20"
                      title="ملصق التسجيل"
                      aria-label="ملصق التسجيل"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActionSheetClass(cls)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer mr-auto shrink-0"
                    title="المزيد من الخيارات"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                    <span>المزيد</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )}

  {/* ======================================================== */}
  {/* 2. STUDENTS ROSTER SUB-VIEW (سجل وإدارة الطلاب) */}
  {/* ======================================================== */}
  {activeSubView === 'students' && (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Quick Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">إجمالي الطلاب</div>
            <div className="text-lg font-black text-slate-900 dark:text-white">{teacherDirectoryStudents.length} طالب</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">الفصول النشطة</div>
            <div className="text-lg font-black text-slate-900 dark:text-white">{classes.length} فصل</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">الشُعب المعتمدة</div>
            <div className="text-lg font-black text-slate-900 dark:text-white">{batches.length} شعبة</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">متوسط الأداء</div>
            <div className="text-lg font-black text-slate-900 dark:text-white">
              {teacherDirectoryStudents.length > 0
                ? `${Math.round(teacherDirectoryStudents.reduce((acc, s) => acc + (s.avg_score || 90), 0) / teacherDirectoryStudents.length)}%`
                : '—'}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <button
                type="button"
                onClick={() => handleGenerateAiClassSummary('summary')}
                disabled={loadingAiSummary}
                className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
              >
                {loadingAiSummary && aiInsightMode === 'summary' ? 'جاري التحليل...' : 'ملخص ذكي'}
              </button>
              <span className="text-slate-400">·</span>
              <button
                type="button"
                onClick={() => handleGenerateAiClassSummary('groups')}
                disabled={loadingAiSummary}
                className="text-[11px] font-bold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                {loadingAiSummary && aiInsightMode === 'groups' ? 'جاري التقسيم...' : 'تقسيم مجموعات'}
              </button>
              <span className="text-slate-400">·</span>
              <button
                type="button"
                onClick={() => handleGenerateAiClassSummary('schedule')}
                disabled={loadingAiSummary}
                className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
              >
                {loadingAiSummary && aiInsightMode === 'schedule' ? 'جاري الجدولة...' : 'خطة مراجعة'}
              </button>
            </div>
            {aiClassSummary && (
              <button
                type="button"
                onClick={() => setIsAiInsightOpen(true)}
                className="mt-1 text-right text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 hover:text-amber-500 cursor-pointer"
              >
                {aiClassSummary} (عرض التفاصيل ↗)
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Search, Filter & Quick Share Suite */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={studentListSearch}
              onChange={(e) => setStudentListSearch(e.target.value)}
              placeholder="ابحث باسم الطالب أو المدرسة أو الهاتف..."
              className="w-full pr-10 pl-9 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 min-h-[44px]"
            />
            {studentListSearch && (
              <button
                onClick={() => setStudentListSearch('')}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Class Jump Filter & Actions */}
          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            {classes.length > 0 && (
              <select
                value={studentClassFilter}
                onChange={(e) => setStudentClassFilter(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 outline-none cursor-pointer min-h-[44px]"
              >
                <option value="all">كل الفصول ({classes.length})</option>
                {classes.map(cls => (
                  <option key={cls.id} value={cls.id}>
                    {cls.title}
                  </option>
                ))}
              </select>
            )}

            {/* Quick Share Buttons */}
            <button
              type="button"
              onClick={handleGeneralWhatsAppInvite}
              className="px-3.5 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-all border border-emerald-500/30 flex items-center gap-1.5 cursor-pointer min-h-[44px] shrink-0"
              title="دعوة الطلاب للانضمام عبر واتساب"
            >
              <WhatsAppIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>دعوة واتساب</span>
            </button>

            <button
              type="button"
              onClick={() => setShowQrInviteModal(true)}
              className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer min-h-[44px] shrink-0"
              title="رمز QR للدعوة والانضمام"
            >
              <QrCode className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>رمز QR</span>
            </button>

            <button
              type="button"
              onClick={handleCopyGeneralInviteLink}
              className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer min-h-[44px] shrink-0"
              title="نسخ رابط الدعوة المباشر"
            >
              {copiedInviteLink ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              <span>نسخ الرابط</span>
            </button>
          </div>
        </div>
      </div>

      {/* Student Roster: Desktop Table + Mobile Cards */}
      {filteredStudents.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-3 shadow-sm">
          <Users className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">لم يتم العثور على طلاب مطابِقين</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto font-medium">
            شارك رابط الانضمام أو كود الفصل مع طلابك لدخول المنصة تلقائياً، أو أضف شُعبة من كشف المدرسة.
          </p>
          <div className="flex items-center justify-center gap-2 pt-2 flex-wrap">
            <button
              onClick={handleGeneralWhatsAppInvite}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-md min-h-[44px] flex items-center gap-2"
            >
              <WhatsAppIcon className="w-4 h-4" />
              <span>دعوة الطلاب عبر واتساب</span>
            </button>
            <button
              onClick={() => {
                handleSubViewChange('batches');
                setIsCreatingBatchInline(true);
              }}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-md min-h-[44px] flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة شُعبة جديدة</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Cards View (sm:hidden) */}
          <div className="grid grid-cols-1 sm:hidden gap-3">
            {filteredStudents.map((st: any) => (
              <div
                key={st.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-500/20 to-purple-500/20 text-blue-600 dark:text-blue-400 font-black text-sm flex items-center justify-center border border-blue-500/20">
                      {st.name ? st.name.charAt(0) : 'ط'}
                    </div>
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white text-sm">{st.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                        <span>الصف {st.grade || '10'}</span>
                        <span>•</span>
                        <span className="truncate max-w-[140px]">{st.school || 'مدارس الجمهورية'}</span>
                      </div>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                    {st.avg_score || 90}%
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-500 dark:text-slate-400 text-[11px]">الاختبارات:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{st.quizzes_taken || 0}</span>
                  </div>
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60">
                    <span className="text-slate-500 dark:text-slate-400 text-[11px]">آخر نشاط:</span>
                    <span className="font-bold text-slate-900 dark:text-white text-[11px]">{st.last_active || 'اليوم'}</span>
                  </div>
                </div>

                {st.phone && (
                  <div className="pt-1">
                    <a
                      href={buildSupportWhatsappUrl(String(st.phone), `السلام عليكم ${st.name || ''}، رسالة من الأستاذ ${teacherName || ''}`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[44px] py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1.5 border border-emerald-500/20"
                    >
                      <WhatsAppIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>تواصل عبر واتساب</span>
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table View (hidden sm:block) */}
          <div className="hidden sm:block bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3.5 px-4 font-bold">الطالب والمدرسة</th>
                  <th className="py-3.5 px-4 font-bold text-center">الصف</th>
                  <th className="py-3.5 px-4 font-bold text-center">الاختبارات المنجزة</th>
                  <th className="py-3.5 px-4 font-bold text-center">متوسط الأداء</th>
                  <th className="py-3.5 px-4 font-bold text-center">آخر نشاط</th>
                  <th className="py-3.5 px-4 font-bold text-left">التواصل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredStudents.map((st: any) => (
                  <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 font-black text-xs flex items-center justify-center shrink-0 border border-blue-500/20">
                          {st.name ? st.name.charAt(0) : 'ط'}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{st.name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{st.school || 'مدارس الجمهورية اليمنية'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="font-bold text-slate-700 dark:text-slate-300">الصف {st.grade || '10'}</span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-block px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200">
                        {st.quizzes_taken || 0} اختبار
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="inline-block px-2.5 py-1 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-black border border-emerald-500/20">
                        {st.avg_score || 90}%
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-600 dark:text-slate-400 text-[11px]">
                      {st.last_active || 'اليوم'}
                    </td>
                    <td className="py-3.5 px-4 text-left">
                      {st.phone ? (
                        <a
                          href={buildSupportWhatsappUrl(String(st.phone), `السلام عليكم ${st.name || ''}، رسالة من الأستاذ ${teacherName || ''}`)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-colors border border-emerald-500/20 min-h-[38px]"
                        >
                          <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>مراسلة</span>
                        </a>
                      ) : (
                        <button
                          onClick={handleGeneralWhatsAppInvite}
                          className="inline-flex items-center gap-1 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors min-h-[38px] cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5 text-blue-500" />
                          <span>دعوة</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )}

  {/* ======================================================== */}
  {/* 3. BATCHES & SECTIONS SUB-VIEW (الدفع والشُعب الدراسية) */}
  {/* ======================================================== */}
  {activeSubView === 'batches' && (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Top Banner for Batches */}
      <div className="bg-gradient-to-r from-blue-900/40 via-purple-900/30 to-slate-900/50 border border-blue-500/20 rounded-3xl p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-purple-400" />
            <span>إدارة الشُعب والدفع المدرسية ({batches.length})</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-xl">
            نظم طلابك في شُعب دراسية محددة (أ، ب، ج) ومراحل تعليمية، لربطهم تلقائياً بأي فصل مقرر بنقرة واحدة دون الحاجة لإعادة إدخال الأسماء.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setIsCreatingBatchInline(!isCreatingBatchInline)}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center gap-1.5 cursor-pointer min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>{isCreatingBatchInline ? 'إغلاق النموذج' : 'إنشاء شُعبة جديدة'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsManagingBatchesModal(true)}
            className="px-3.5 py-2.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer min-h-[44px]"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-500" />
            <span>إدارة تفصيلية واستيراد Excel</span>
          </button>
        </div>
      </div>

      {/* Inline Batch Creation Form */}
      {isCreatingBatchInline && (
        <motion.form
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          onSubmit={handleCreateBatchInline}
          className="bg-white dark:bg-slate-900 border border-blue-500/30 rounded-3xl p-5 shadow-lg space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <span className="font-bold text-xs text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
              <Plus className="w-4 h-4" />
              بيانات الشُعبة الجديدة
            </span>
            <button
              type="button"
              onClick={() => setIsCreatingBatchInline(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">اسم الشُعبة / الدفعة *</label>
              <input
                type="text"
                required
                value={newBatchName}
                onChange={(e) => setNewBatchName(e.target.value)}
                placeholder="مثال: شعبة أ - علمي"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500/30 min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">الصف الدراسي</label>
              <select
                value={newBatchGrade}
                onChange={(e) => setNewBatchGrade(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-white outline-none min-h-[44px]"
              >
                <optgroup label="المرحلة الثانوية">
                  <option value="12">الصف الثاني عشر (الثالث الثانوي)</option>
                  <option value="11">الصف الحادي عشر (الثاني الثانوي)</option>
                  <option value="10">الصف العاشر (الأول الثانوي)</option>
                </optgroup>
                <optgroup label="المرحلة الأساسية العليا (الإعدادية)">
                  <option value="9">الصف التاسع الأساسي</option>
                  <option value="8">الصف الثامن الأساسي</option>
                  <option value="7">الصف السابع الأساسي</option>
                </optgroup>
                <optgroup label="المرحلة الأساسية الأولى (الابتدائية)">
                  <option value="6">الصف السادس الأساسي</option>
                  <option value="5">الصف الخامس الأساسي</option>
                  <option value="4">الصف الرابع الأساسي</option>
                  <option value="3">الصف الثالث الأساسي</option>
                  <option value="2">الصف الثاني الأساسي</option>
                  <option value="1">الصف الأول الأساسي</option>
                </optgroup>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">اسم المدرسة (اختياري)</label>
              <input
                type="text"
                value={newBatchSchool}
                onChange={(e) => setNewBatchSchool(e.target.value)}
                placeholder="مثال: مدرسة الكويت النموذجية"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium text-slate-900 dark:text-white outline-none min-h-[44px]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsCreatingBatchInline(false)}
              className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer min-h-[44px]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 cursor-pointer min-h-[44px] disabled:opacity-50"
            >
              {saving ? 'جاري الحفظ...' : 'حفظ الشُعبة'}
            </button>
          </div>
        </motion.form>
      )}

      {/* Batches Cards Grid */}
      {batches.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 space-y-3 shadow-sm">
          <Layers className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">لا توجد شُعب أو دفع مسجلة حتى الآن</h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto font-medium">
            قم بإنشاء شُعب فصولك الدراسية لإدارة قوائم الطلاب وربطهم مباشرة بفصول المقررات.
          </p>
          <button
            type="button"
            onClick={() => setIsCreatingBatchInline(true)}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-md min-h-[44px] inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء أول شعبة</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {batches.map((batch) => (
            <div
              key={batch.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-purple-500/40 rounded-3xl p-5 shadow-sm transition-all flex flex-col justify-between space-y-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20">
                    الصف {batch.grade}
                  </span>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {batch.academic_year || '2026-2027'}
                  </span>
                </div>

                <h4 className="font-bold text-slate-900 dark:text-white text-base">{batch.name}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{batch.school_name || 'مدارس الجمهورية اليمنية'}</p>

                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl my-3 flex items-center justify-between text-xs border border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300 font-medium">عدد الطلاب المقيدين:</span>
                  <span className="font-black text-slate-900 dark:text-white bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    {batch.students_count || 0} طالب
                  </span>
                </div>
              </div>

              {/* 1-Click Link to ClassCourse or View in Students */}
              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                {classes.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-600 dark:text-slate-400 block">
                      ⚡ ربط مباشر بفصل مقرر:
                    </label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) {
                          handleAssignBatchToClass(batch.id, e.target.value);
                          e.target.value = '';
                        }
                      }}
                      className="w-full px-2.5 py-2 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-blue-600 dark:text-blue-400 outline-none cursor-pointer min-h-[40px]"
                    >
                      <option value="">-- اختر فصلاً لإضافة الشعبة إليه فوراً --</option>
                      {classes.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.title} ({c.students_count || 0} طالب)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStudentBatchFilter(batch.id);
                      handleSubViewChange('students');
                    }}
                    className="min-h-[44px] py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-slate-200 dark:border-slate-700"
                  >
                    <Users className="w-3.5 h-3.5 text-blue-500" />
                    <span>سجل الطلاب</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsManagingBatchesModal(true)}
                    className="min-h-[44px] py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-purple-500/20"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>إدارة وتعديل</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )}

  {/* QR CODE INVITE MODAL */}
  <AnimatePresence>
    {showQrInviteModal && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm cursor-pointer"
        onClick={(e) => {
          if (e.target === e.currentTarget) setShowQrInviteModal(false);
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4 cursor-default"
        >
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h4 className="font-black text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <QrCode className="w-4 h-4 text-blue-500" />
              <span>رمز QR لدعوة الطلاب</span>
            </h4>
            <button
              onClick={() => setShowQrInviteModal(false)}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 bg-white rounded-2xl border-2 border-dashed border-blue-500/30 inline-block mx-auto shadow-inner">
            <div className="w-44 h-44 flex flex-col items-center justify-center bg-slate-50 rounded-xl p-2">
              <QrCode className="w-36 h-36 text-slate-900" />
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-900 dark:text-white">
              الأستاذ {teacherName || 'المعلم'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              امسح الرمز بكاميرا الهاتف للانضمام المباشر لجميع الفصول والمقررات المعتمدة.
            </div>
          </div>

          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={handleCopyGeneralInviteLink}
              className="w-full min-h-[44px] py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedInviteLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedInviteLink ? 'تم نسخ الرابط!' : 'نسخ رابط الانضمام'}</span>
            </button>

            <button
              type="button"
              onClick={handleGeneralWhatsAppInvite}
              className="w-full min-h-[44px] py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer border border-emerald-500/20"
            >
              <WhatsAppIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>مشاركة عبر واتساب</span>
            </button>
          </div>
        </motion.div>
      </div>
    )}
  </AnimatePresence>

      {/* CREATE CLASSCOURSE MODAL */}
      <AnimatePresence>
        {isCreatingClass && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-2xl text-right my-8 text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-5">
                <button
                  onClick={() => setIsCreatingClass(false)}
                  className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-slate-900 dark:text-white">إنشاء فصل دراسي جديد لطلابك</h3>
                  <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                </div>
              </div>

              <form onSubmit={handleCreateClass} className="space-y-4">
                {/* ١. اختيار الكتاب أو المادة */}
                <div className="space-y-2 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <label className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      ١. اختر الكتاب / المادة
                    </label>

                    <div className="flex items-center gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setCourseFilterMode('assigned')}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-all ${
                          courseFilterMode === 'assigned'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        مقرراتي المسندة ({teacherAssignedCourses.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCourseFilterMode('all')}
                        className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer transition-all ${
                          courseFilterMode === 'all'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        كافة المناهج
                      </button>
                    </div>
                  </div>

                  <select
                    value={selectedCourseSlug}
                    onChange={(e) => handleCourseSelection(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500/30"
                  >
                    <option value="">-- اختر الكتاب الذي ستدرّسه في هذا الفصل --</option>
                    {(courseFilterMode === 'assigned' ? teacherAssignedCourses : allCourses).map(c => (
                      <option key={c.subject_code} value={c.subject_code}>
                        {c.title} (الصف {c.grade}{c.part ? ` - فصل ${c.part}` : ''})
                      </option>
                    ))}
                  </select>
                </div>

                {/* ٢. اسم الفصل والشعبة */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-black text-slate-900 dark:text-slate-200 mb-1">٢. اسم الفصل أو الشعبة *</label>
                    <input
                      type="text"
                      required
                      value={classTitle}
                      onChange={(e) => setClassTitle(e.target.value)}
                      placeholder="مثال: فيزياء الصف العاشر - شعبة أ"
                      className="w-full min-h-[44px] px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs font-bold focus:ring-2 focus:ring-blue-500/30 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">اسم الشعبة (اختياري)</label>
                    <input
                      type="text"
                      value={sectionSuffix}
                      onChange={(e) => {
                        setSectionSuffix(e.target.value);
                        if (selectedCourseSlug) {
                          const matched = allCourses.find(c => c.subject_code === selectedCourseSlug);
                          if (matched) setClassTitle(`فصل: ${matched.title} - ${e.target.value}`);
                        }
                      }}
                      placeholder="شعبة أ"
                      className="w-full min-h-[44px] px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs font-medium outline-none"
                    />
                  </div>
                </div>

                {/* Initial Batch Auto-Enroll Option */}
                {batches.length > 0 && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 rounded-xl space-y-1">
                    <label className="block text-xs font-bold text-emerald-800 dark:text-emerald-300">
                      إضافة دفعة طلاب تلقائياً فور إنشاء الفصل (اختياري)
                    </label>
                    <select
                      value={initialBatchId}
                      onChange={(e) => setInitialBatchId(e.target.value)}
                      className="w-full min-h-[42px] px-3 py-2 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-500/30 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                    >
                      <option value="">بدون إضافة دفعة فورية (يمكنك الإضافة لاحقاً)</option>
                      {batches.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.name} ({b.students_count || 0} طالب)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* زر الخيارات المتقدمة */}
                <button
                  type="button"
                  onClick={() => setShowAdvancedClassOptions(v => !v)}
                  className="w-full py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-between cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Settings className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>خيارات المواعيد والإعدادات (بدء اليوم • نشط ومنشور تلقائياً)</span>
                  </span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${showAdvancedClassOptions ? 'rotate-180' : ''}`} />
                </button>

                {/* الإعدادات التفصيلية المطوية افتراضياً مع الحفاظ الكامل على الحقول */}
                <div className={showAdvancedClassOptions ? 'space-y-4 pt-1' : 'hidden'}>
                  {/* Starting Date & Ending Date in Create Modal */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
                        تاريخ بدء الفصل (Starting Date)
                      </label>
                      <input
                        type="date"
                        required
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">تاريخ انتهاء الفصل</label>
                      <input
                        type="date"
                        required
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                      />
                    </div>
                  </div>

                  {/* Duration & Capacity */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">المدة التقديرية</label>
                      <select
                        value={durationMonths}
                        onChange={(e) => {
                          const m = Number(e.target.value);
                          setDurationMonths(m);
                          const d = new Date(startDate || Date.now());
                          d.setMonth(d.getMonth() + m);
                          setEndDate(d.toISOString().split('T')[0]);
                        }}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                      >
                        <option value={4}>فصل دراسي كامل (4 أشهر)</option>
                        <option value={3}>دورة مكثفة (3 أشهر)</option>
                        <option value={2}>مراجعة نهائية (شهران)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الحد الأقصى للطلاب</label>
                      <input
                        type="number"
                        min={10}
                        max={200}
                        value={maxStudents}
                        onChange={(e) => setMaxStudents(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                      />
                    </div>
                  </div>

                  {/* Active and Publish Properties in Create Modal */}
                  <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-white">حالة الفصل (Active):</span>
                      <button
                        type="button"
                        onClick={() => setIsActive(!isActive)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          isActive ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                        {isActive ? 'نشط' : 'متوقف'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800 dark:text-white">النشر (Publish):</span>
                      <button
                        type="button"
                        onClick={() => setIsPublished(!isPublished)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                          isPublished ? 'bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/30' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {isPublished ? '🌐 منشور' : '🔒 مسودة'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">وصف الفصل وخطة الدراسة</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="نبذة عن محتوى الفصل ومواعيد الحصص التفاعلية..."
                      className="w-full p-2.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingClass(false)}
                    className="px-4 py-2.5 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 sm:flex-initial px-6 py-2.5 min-h-[46px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black transition-all shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الإنشاء...' : 'أنشئ الفصل وابدأ دعوة الطلاب ✨'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT CLASSCOURSE MODAL (MODULAR) */}
      <EditClassModal
        isOpen={Boolean(editingClass)}
        classCourse={editingClass}
        onClose={() => setEditingClass(null)}
        onSave={async (updated) => {
          if (!editingClass) return;
          try {
            await teacherService.updateClassCourse(editingClass.id, updated, teacherId);
            showToast('تم تحديث بيانات الفصل بنجاح! 💾', 'success');
            loadData();
          } catch (err: any) {
            showToast(err.message || 'حدث خطأ أثناء تحديث الفصل.', 'error');
            throw err;
          }
        }}
      />

      {/* STUDENT & BATCH MANAGEMENT MODAL */}
      <AnimatePresence>
        {managingClass && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto cursor-pointer"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setManagingClass(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8 space-y-4 cursor-default"
            >
              {/* Header with Start Date, Badges and Edit Button */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800 flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-black text-white">{managingClass.title}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        managingClass.is_active !== false
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                      }`}>
                        {managingClass.is_active !== false ? '🟢 نشط' : '⏸️ متوقف'}
                      </span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        managingClass.is_published !== false
                          ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                      }`}>
                        {managingClass.is_published !== false ? '🌐 منشور' : '🔒 مسودة'}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-300 mt-1 flex-wrap">
                      <span className="flex items-center gap-1 font-bold text-blue-300">
                        <Calendar className="w-3.5 h-3.5" />
                        تاريخ البداية: {managingClass.start_date || 'اليوم'}
                      </span>
                      {managingClass.end_date && (
                        <span>• النهاية: {managingClass.end_date}</span>
                      )}
                      <span>• كود الفصل: <strong className="font-mono text-white">{managingClass.invite_code}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleStartEditClass(managingClass)}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-blue-300 hover:text-white rounded-xl text-xs font-bold border border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer min-h-[36px]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل الفصل</span>
                  </button>

                  <button
                    onClick={() => setManagingClass(null)}
                    className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex items-center gap-1.5 border-b border-slate-800 pb-2 overflow-x-auto text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setStudentModalTab('roster')}
                  className={`px-3 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                    studentModalTab === 'roster'
                      ? 'bg-blue-600 text-white font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>الطلاب المسجلون ({enrolledStudents.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudentModalTab('batch_auto')}
                  className={`px-3 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                    studentModalTab === 'batch_auto'
                      ? 'bg-blue-600 text-white font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 text-emerald-400" />
                  <span>إضافة دفعة كاملة تلقائياً</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudentModalTab('roster_select')}
                  className={`px-3 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                    studentModalTab === 'roster_select'
                      ? 'bg-blue-600 text-white font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5 text-blue-400" />
                  <span>تحديد من قائمتي المدرسية</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudentModalTab('bulk_text')}
                  className={`px-3 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                    studentModalTab === 'bulk_text'
                      ? 'bg-blue-600 text-white font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-purple-400" />
                  <span>استيراد كشف (أرقام / أسماء)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStudentModalTab('share')}
                  className={`px-3 py-1.5 rounded-xl cursor-pointer transition-all flex items-center gap-1.5 shrink-0 min-h-[36px] ${
                    studentModalTab === 'share'
                      ? 'bg-blue-600 text-white font-black'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5 text-amber-400" />
                  <span>كود ورابط الدعوة</span>
                </button>
              </div>

              {/* Tab 1: Enrolled Roster */}
              {studentModalTab === 'roster' && (
                <div className="space-y-3">
                  {/* Generation & Printing Suite Bar */}
                  <div className="flex items-center gap-1.5 flex-wrap p-2.5 bg-slate-800/60 rounded-2xl border border-slate-700/60">
                    <span className="text-[11px] font-bold text-slate-300 ml-1">حزمة التوليد والطباعة ⚡:</span>
                    
                    <button
                      type="button"
                      onClick={() => setIsPrintCardsOpen(true)}
                      className="px-2.5 py-1.5 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                      title="طباعة بطاقات دخول الطلاب الرقمية A4"
                    >
                      <Printer className="w-3.5 h-3.5 text-blue-400" />
                      <span>بطاقات الدخول (A4)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsPrintRosterOpen(true)}
                      className="px-2.5 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                      title="كشف الحضور وتقويم الطلاب الوزاري A4 وإكسل"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
                      <span>كشف الحضور الوزاري</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleGenerateCodes}
                      disabled={isGeneratingCodes}
                      className="px-2.5 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 disabled:opacity-50"
                      title="توليد وتحديث أكواد STU الفريدة لجميع الطلاب غير المسجلين"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                      <span>{isGeneratingCodes ? 'جاري التوليد...' : 'توليد الأكواد'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsWhatsAppBroadcastOpen(true)}
                      className="px-2.5 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                      title="توليد رسالة دعوة جماعية لأولياء الأمور عبر واتساب"
                    >
                      <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-400" />
                      <span>دعوة واتساب جماعية</span>
                    </button>
                  </div>

                  {/* Search and Select-All Bar */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="relative flex-1">
                      <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                      <input
                        type="text"
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        placeholder="بحث في طلاب الفصل المسجلين..."
                        className="w-full pr-9 pl-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-bold outline-none focus:border-blue-500 min-h-[40px]"
                      />
                    </div>

                    {enrolledStudents.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSelectAllStudents}
                        className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shrink-0 min-h-[40px]"
                      >
                        {selectedStudentIds.length === enrolledStudents.length ? (
                          <CheckSquare className="w-4 h-4 text-blue-400" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400" />
                        )}
                        <span>تحديد الكل ({selectedStudentIds.length})</span>
                      </button>
                    )}
                  </div>

                  {/* Bulk Actions Floating Bar */}
                  {selectedStudentIds.length > 0 && (
                    <div className="flex items-center justify-between p-2.5 bg-blue-950/80 border border-blue-500/40 rounded-xl text-xs font-bold text-blue-200">
                      <span>تم تحديد {selectedStudentIds.length} طالب</span>
                      <div className="flex items-center gap-2">
                        {classes.filter(c => c.id !== managingClass?.id).length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setMovingStudent(null);
                              setIsMoveModalOpen(true);
                            }}
                            className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                          >
                            نقل / نسخ المحددين لفصل آخر
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleBulkRemoveStudents}
                          className="px-3 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
                        >
                          حذف المحددين من الفصل
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedStudentIds([])}
                          className="text-slate-400 hover:text-white text-xs px-1 cursor-pointer"
                        >
                          إلغاء التحديد
                        </button>
                      </div>
                    </div>
                  )}

                  {loadingEnrolled ? (
                    <div className="text-center py-10 text-xs text-slate-300 font-bold">جاري تحميل الطلاب...</div>
                  ) : enrolledStudents.length === 0 ? (
                    <div className="text-center py-8 px-4 bg-slate-800/40 rounded-2xl border border-slate-700/80 space-y-3">
                      <Users className="w-9 h-9 text-blue-400 mx-auto" />
                      <p className="text-sm font-black text-white">الفصل جاهز — أضف طلابك الآن بضغطة واحدة</p>
                      <p className="text-xs text-slate-300 font-medium max-w-md mx-auto">
                        أرسل رابط الانضمام لقروب الفصل في واتساب، أو أضف أسماء الطلاب مباشرة من كشف جاهز.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-w-md mx-auto pt-1">
                        <button
                          type="button"
                          onClick={() => handleWhatsAppClassInvite(managingClass)}
                          className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-emerald-600/20 active:scale-95 transition-all"
                        >
                          <WhatsAppIcon className="w-4 h-4 shrink-0" />
                          <span>📲 أرسل رابط الفصل بالواتساب</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setStudentModalTab('bulk_text')}
                          className="min-h-[48px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-blue-600/20 active:scale-95 transition-all"
                        >
                          <UserPlus className="w-4 h-4 shrink-0" />
                          <span>👥 أضف طلاباً من كشف أو دفعة</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-900/60">
                      {enrolledStudents
                        .filter(s => !studentSearch || (s.student_name || '').toLowerCase().includes(studentSearch.toLowerCase()))
                        .map(s => (
                          <div key={s.id} className="p-3 text-xs flex items-center justify-between hover:bg-slate-800/40 transition-colors gap-2">
                            <div className="flex items-center gap-2.5 flex-1 min-w-0">
                              {/* Selection Checkbox */}
                              <button
                                type="button"
                                onClick={() => handleToggleSelectStudent(s.id)}
                                className="text-slate-400 hover:text-blue-400 cursor-pointer shrink-0"
                              >
                                {selectedStudentIds.includes(s.id) ? (
                                  <CheckSquare className="w-4 h-4 text-blue-400" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-500" />
                                )}
                              </button>

                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-white text-xs truncate">{s.student_name}</span>
                                  {s.batch_name && (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                      {s.batch_name}
                                    </span>
                                  )}
                                  {s.is_registered ? (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                      ✓ مسجل بالمنصة
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                                      ⏳ بانتظار التسجيل بالكود
                                    </span>
                                  )}
                                </div>

                                <div className="text-[11px] text-slate-400 flex items-center gap-2 flex-wrap">
                                  {s.student_phone && <span>الهاتف: {s.student_phone} •</span>}
                                  {s.school_name && <span>{s.school_name} •</span>}
                                  <span>طريقة الانضمام: <strong className="text-slate-300">{s.enrollment_type === 'batch_auto' ? 'دفعة' : s.enrollment_type === 'csv_import' ? 'استيراد CSV' : s.enrollment_type === 'roster_select' ? 'متابعون' : 'رابط'}</strong></span>
                                </div>

                                {/* Student Code & 1-Tap WhatsApp Actions */}
                                {s.student_code && (
                                  <div className="flex items-center gap-2 pt-1 flex-wrap">
                                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-800 text-blue-300 border border-slate-700">
                                      كود الطالب: {s.student_code}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleCopyStudentCode(s.student_code!)}
                                      className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded text-[10px] font-bold transition-colors cursor-pointer"
                                    >
                                      نسخ الكود
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleWhatsAppStudentInvite(managingClass, s)}
                                      className="px-2 py-0.5 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 rounded text-[10px] font-bold transition-colors flex items-center gap-1 cursor-pointer border border-emerald-500/20"
                                      title="إرسال كود التسجيل للطالب عبر واتساب"
                                    >
                                      <WhatsAppIcon className="w-3 h-3 text-emerald-400" />
                                      <span>واتساب</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {/* Move to another Class */}
                              {classes.filter(c => c.id !== managingClass?.id).length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMovingStudent(s);
                                    setIsMoveModalOpen(true);
                                  }}
                                  className="p-2 text-slate-400 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                                  title="نقل أو نسخ الطالب إلى فصل آخر"
                                >
                                  <ArrowRightLeft className="w-4 h-4" />
                                </button>
                              )}

                              {/* Remove from Class */}
                              <button
                                onClick={() => handleRemoveStudent(s.student_id || s.id || s.student_code || '')}
                                className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                                title="إزالة الطالب من الفصل"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Auto-Enroll Batch */}
              {studentModalTab === 'batch_auto' && (
                <div className="space-y-4 p-4 bg-slate-800/30 rounded-2xl border border-slate-800">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-white text-xs">إضافة كامل طلاب الشعبة تلقائياً بنقرة واحدة ⚡</h4>
                      <p className="text-xs text-slate-300 mt-0.5 font-medium">
                        سيتم تسجيل كافة طلاب الشعبة المحددة في هذا الفصل فوراً دون الحاجة لمطالبتهم بالانضمام يدوياً.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsManagingBatchesModal(true)}
                      className="px-2.5 py-1 bg-slate-800 text-blue-300 rounded-lg text-xs font-bold border border-slate-700 hover:text-white"
                    >
                      إدارة الشُعب
                    </button>
                  </div>

                  {batches.length === 0 ? (
                    <div className="text-center py-6 text-xs text-slate-300 font-medium">
                      ليس لديك شُعب محفوظة بعد. أنشئ شعبة أولاً لتتمكن من إضافتها دفعة واحدة.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <select
                        value={selectedBatchForEnrollment}
                        onChange={(e) => setSelectedBatchForEnrollment(e.target.value)}
                        className="w-full px-3 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                      >
                        <option value="">-- اختر الشعبة المراد إضافتها --</option>
                        {batches.map(b => (
                          <option key={b.id} value={b.id}>
                            {b.name} (الصف {b.grade} • {b.students_count || 0} طالب)
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={!selectedBatchForEnrollment || saving}
                        onClick={() => handleAutoEnrollBatch(selectedBatchForEnrollment)}
                        className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{saving ? 'جاري الإضافة...' : 'إضافة طلاب الشعبة تلقائياً إلى الفصل الآن'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Select from Followers & Contacts */}
              {studentModalTab === 'roster_select' && (
                <div className="space-y-4 p-4 bg-slate-800/30 rounded-2xl border border-slate-800 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="font-bold text-white text-xs">إضافة طلاب من المتابعين وقائمة جهات الاتصال 👥</h4>
                      <p className="text-xs text-slate-300 mt-0.5 font-medium">
                        حدد الطلاب من متابعيك في المنصة أو الذين سبق لهم الحجز معك لإضافتهم مباشرة إلى هذا الفصل.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleLoadFollowers}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-blue-300 rounded-lg text-xs font-bold border border-slate-700 cursor-pointer"
                    >
                      تحديث القائمة 🔄
                    </button>
                  </div>

                  {/* Followers Search & Select All */}
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={followerSearch}
                      onChange={(e) => setFollowerSearch(e.target.value)}
                      placeholder="بحث بالاسم أو الهاتف في المتابعين..."
                      className="flex-1 px-3 py-2 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    />

                    <button
                      type="button"
                      onClick={() => {
                        const available = (followersList.length > 0 ? followersList : teacherDirectoryStudents)
                          .filter(s => !enrolledStudents.some(e => e.student_id === s.id));
                        if (selectedFollowerIds.length === available.length) {
                          setSelectedFollowerIds([]);
                        } else {
                          setSelectedFollowerIds(available.map(a => a.id));
                        }
                      }}
                      className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold border border-slate-700 cursor-pointer shrink-0"
                    >
                      {selectedFollowerIds.length > 0 ? 'إلغاء التحديد' : 'تحديد الكل'}
                    </button>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1.5 border border-slate-800 rounded-xl p-2 bg-slate-900/60">
                    {loadingFollowers ? (
                      <div className="text-center py-6 text-slate-400 font-bold">جاري تحميل المتابعين...</div>
                    ) : (followersList.length > 0 ? followersList : teacherDirectoryStudents)
                      .filter(s => !followerSearch || s.name.toLowerCase().includes(followerSearch.toLowerCase()) || (s.phone && s.phone.includes(followerSearch)))
                      .map(s => {
                        const isAlreadyEnrolled = enrolledStudents.some(e => e.student_id === s.id);
                        const isSelected = selectedFollowerIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                              isAlreadyEnrolled
                                ? 'bg-slate-800/20 border-slate-800/40 opacity-50 cursor-not-allowed'
                                : isSelected
                                  ? 'bg-blue-600/10 border-blue-500/40 text-white'
                                  : 'bg-slate-800/40 border-slate-700/60 hover:bg-slate-800 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <input
                                type="checkbox"
                                disabled={isAlreadyEnrolled}
                                checked={isSelected || isAlreadyEnrolled}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedFollowerIds(prev => [...prev, s.id]);
                                  } else {
                                    setSelectedFollowerIds(prev => prev.filter(id => id !== s.id));
                                  }
                                }}
                                className="w-4 h-4 rounded text-blue-600 bg-slate-800 border-slate-700"
                              />
                              <div>
                                <span className="font-bold text-white block text-xs">{s.name}</span>
                                <span className="text-[10px] text-slate-400">
                                  {s.phone ? `هاتف: ${s.phone} • ` : ''}
                                  {s.school || 'طالب متميز'}
                                  {s.source && (
                                    <span className="mr-1 text-blue-400">({s.source === 'follower' ? 'متابع' : s.source === 'booking' ? 'حجز خصوصي' : 'طالب'})</span>
                                  )}
                                </span>
                              </div>
                            </div>

                            {isAlreadyEnrolled && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                                مسجل بالفعل
                              </span>
                            )}
                          </label>
                        );
                      })}
                  </div>

                  <button
                    type="button"
                    disabled={selectedFollowerIds.length === 0 || saving}
                    onClick={handleEnrollSelectedFollowers}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'جاري الإضافة...' : `إضافة الطلاب المحددين (${selectedFollowerIds.length}) إلى الفصل الآن`}
                  </button>
                </div>
              )}

              {/* Tab 4: CSV File Uploader & Structured Import with Unique Student Codes */}
              {studentModalTab === 'bulk_text' && (
                <div className="space-y-4 p-4 bg-slate-800/30 rounded-2xl border border-slate-800 text-xs">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="font-bold text-white text-xs">استيراد كشف الطلاب عبر ملف CSV أو نص (مع توليد أكواد تسجيل) 📄</h4>
                      <p className="text-[11px] text-slate-300 mt-0.5 font-medium">
                        للطلاب غير المسجلين بالمنصة: سيقوم النظام بتوليد كود انضمام مخصص لكل طالب وإتاحته للمشاركة بالواتساب!
                      </p>
                    </div>

                    <a
                      href="data:text/csv;charset=utf-8,%EF%BB%BF%D8%A7%D8%B3%D9%85%20%D8%A7%D9%84%D8%B7%D8%A7%D9%84%D8%A8%2C%D8%B1%D9%82%D9%85%20%D8%A7%D9%84%D9%87%D8%A7%D8%AA%D9%81%2C%D8%A7%D9%84%D9%85%D8%AF%D8%B1%D8%B3%D8%A9%0A%D8%A3%D8%AD%D9%85%D8%AF%20%D8%B9%D9%84%D9%8A%20%D8%A7%D9%84%D8%AD%D9%8A%D9%85%D9%8A%2C771234567%2C%D8%AB%D8%A7%D9%86%D9%88%D9%8A%D8%A9%20%D8%A7%D9%84%D9%83%D9%88%D9%8A%D8%AA%0A%D9%85%D8%AD%D9%85%D8%AF%20%D9%8A%D8%AD%D9%8A%D9%89%20%D8%A7%D9%84%D9%88%D8%B2%D9%8A%D8%B1%2C733456789%2C%D8%AC%D9%85%D8%A7%D9%84%20%D8%B9%D8%A8%D8%AF%20%D8%A7%D9%84%D9%86%D8%A7%D8%B5%D8%B1"
                      download="sample_students_template.csv"
                      className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-blue-300 rounded-lg text-[11px] font-bold border border-slate-700 flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تحميل نموذج CSV تجريبي</span>
                    </a>
                  </div>

                  {/* CSV File Upload Dropzone */}
                  <div className="p-4 bg-slate-900/80 border-2 border-dashed border-slate-700 rounded-2xl text-center space-y-2">
                    <Upload className="w-6 h-6 text-purple-400 mx-auto" />
                    <div>
                      <label className="cursor-pointer text-xs font-bold text-blue-400 hover:text-blue-300 underline">
                        اضغط لرفع ملف كشف الطلاب (.csv أو .txt)
                        <input
                          type="file"
                          accept=".csv,.txt"
                          onChange={handleCsvFileUpload}
                          className="hidden"
                        />
                      </label>
                      <span className="text-slate-400 text-[11px] block mt-0.5">أو الصق الكشف في المربع أدناه مباشرة</span>
                    </div>
                    {csvFile && (
                      <div className="text-[11px] font-bold text-emerald-400">
                        ✓ تم اختيار الملف: {csvFile.name} ({parsedCsvStudents.length} طالب تم التعرف عليهم)
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-300 mb-1">
                      لصق قائمة الطلاب (التنسيق: الاسم, رقم الهاتف, المدرسة):
                    </label>
                    <textarea
                      rows={3}
                      value={bulkText}
                      onChange={(e) => {
                        setBulkText(e.target.value);
                        setParsedCsvStudents(parseCsvContent(e.target.value));
                      }}
                      placeholder="أحمد علي الحيمي, 771234567, ثانوية الكويت&#10;محمد يحيى الوزير, 733456789, جمال عبد الناصر"
                      className="w-full p-3 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs outline-none focus:border-blue-500"
                    />
                  </div>

                  {/* Live Parsed Preview Table */}
                  {parsedCsvStudents.length > 0 && (
                    <div className="space-y-1.5 p-3 bg-slate-900 rounded-xl border border-slate-700">
                      <div className="flex items-center justify-between text-[11px] font-bold text-white">
                        <span>معاينة الطلاب المكتشفين ({parsedCsvStudents.length} طالب):</span>
                        <span className="text-purple-300">جاهز للتوليد والاستيراد</span>
                      </div>
                      <div className="max-h-36 overflow-y-auto divide-y divide-slate-800 text-[11px]">
                        {parsedCsvStudents.slice(0, 10).map((st, i) => (
                          <div key={i} className="py-1 flex items-center justify-between">
                            <span className="font-bold text-white">{i + 1}. {st.name}</span>
                            <span className="text-slate-400">{st.phone || 'بدون هاتف'} {st.school ? `• ${st.school}` : ''}</span>
                          </div>
                        ))}
                        {parsedCsvStudents.length > 10 && (
                          <div className="pt-1 text-slate-500 text-center font-bold">
                            ...و {parsedCsvStudents.length - 10} طالب إضافي
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {bulkFeedback && (
                    <div className="p-3 bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 rounded-xl font-bold text-xs">
                      {bulkFeedback}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400">
                      سيتم إنشاء أكواد انضمام فورية للطلاب غير المسجلين.
                    </span>

                    <button
                      type="button"
                      disabled={parsedCsvStudents.length === 0 || saving}
                      onClick={handleExecuteCsvImport}
                      className="px-6 py-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-600/20 cursor-pointer disabled:opacity-50"
                    >
                      {saving ? 'جاري الاستيراد والتوليد...' : `استيراد وتوليد أكواد (${parsedCsvStudents.length}) طالب الآن 🚀`}
                    </button>
                  </div>
                </div>
              )}

              {/* Tab 5: Share Link & QR */}
              {studentModalTab === 'share' && (
                <div className="space-y-4 p-4 bg-slate-800/30 rounded-2xl border border-slate-800 text-xs">
                  <div>
                    <h4 className="font-bold text-white">مشاركة رابط وكود الانضمام المباشر</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      يمكن للطلاب النقر على الرابط أو مسح الرمز بكاميرا الهاتف للانضمام ذاتياً فوراً.
                    </p>
                  </div>

                  <div className="flex items-center justify-between p-3 bg-slate-900 border border-slate-700 rounded-xl">
                    <span className="font-mono text-blue-300 text-sm font-black">
                      {typeof window !== 'undefined' ? `${window.location.origin}/join-class/${managingClass.invite_code}` : `lms-yemen.com/join-class/${managingClass.invite_code}`}
                    </span>
                    <button
                      onClick={() => handleCopyInviteCode(managingClass)}
                      className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-500 transition-colors"
                    >
                      {copiedCode === managingClass.id ? 'تم النسخ!' : 'نسخ'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => handleWhatsAppClassInvite(managingClass)}
                      className="py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-1.5"
                    >
                      <WhatsAppIcon className="w-4 h-4 shrink-0" />
                      <span>مشاركة واتساب</span>
                    </button>
                    <button
                      onClick={() => setFlyerClass(managingClass)}
                      className="py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-1.5"
                    >
                      <QrCode className="w-4 h-4" />
                      <span>عرض ملصق QR</span>
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* LAUNCH SESSION MODAL */}
      <AnimatePresence>
        {isCreatingSession && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto cursor-pointer"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setIsCreatingSession(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8 cursor-default text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800 mb-4">
                <button
                  onClick={() => setIsCreatingSession(null)}
                  className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-slate-900 dark:text-white">إطلاق حصة تفاعلية مباشرة</h3>
                  <Radio className="w-5 h-5 text-emerald-500 dark:text-emerald-400 animate-pulse" />
                </div>
              </div>

              <div className="flex items-center gap-2 mb-4 text-xs text-slate-600 dark:text-slate-400 flex-wrap">
                <span>الفصل: <strong className="text-slate-900 dark:text-white">{isCreatingSession.title}</strong></span>
                {isCreatingSession.subject && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-bold">
                    {isCreatingSession.subject}
                  </span>
                )}
                {isCreatingSession.grade && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 font-bold">
                    الصف {isCreatingSession.grade}
                  </span>
                )}
              </div>

              <form onSubmit={handleLaunchNewSession} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">موضوع وعنوان الحصة</label>
                  <input
                    type="text"
                    required
                    value={sessionTitle}
                    onChange={(e) => setSessionTitle(e.target.value)}
                    placeholder="مثال: مراجعة نهائية وحل نماذج أسئلة الأتمتة الوزارية"
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-emerald-500/30 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">وصف سريع وملاحظات للطلاب</label>
                  <textarea
                    rows={2}
                    value={sessionDesc}
                    onChange={(e) => setSessionDesc(e.target.value)}
                    placeholder="سنناقش في هذه الحصة المسائل الوزارية الأكثر تكراراً..."
                    className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">مدة الحصة التقديرية</label>
                  <select
                    value={sessionDuration}
                    onChange={(e) => setSessionDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white text-xs font-bold outline-none"
                  >
                    <option value={45}>45 دقيقة (حصة قياسية)</option>
                    <option value={60}>60 دقيقة (ساعة كاملة)</option>
                    <option value={90}>90 دقيقة (جلسة مكثفة)</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingSession(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    {saving ? 'جاري الإطلاق...' : 'دخول الغرفة وبدء الحصة الآن'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CLASS FLYER MODAL */}
      <AnimatePresence>
        {flyerClass && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md overflow-y-auto cursor-pointer"
            onClick={(e) => {
              if (e.target === e.currentTarget) {
                setFlyerClass(null);
              }
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4 my-8 cursor-default text-slate-900 dark:text-white"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <button
                  onClick={() => setFlyerClass(null)}
                  className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">إعلان وملصق الفصل الدراسي 🇾🇪</h3>
                  <QrCode className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
              </div>

              {/* Printable Flyer Sheet */}
              <div id="printable-flyer" className="p-5 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 rounded-2xl border-2 border-indigo-500/40 text-center space-y-3 shadow-xl relative overflow-hidden">
                <div className="flex items-center justify-center gap-2">
                  <span className="px-3 py-1 bg-blue-500/20 text-blue-300 border border-blue-500/30 rounded-full text-[11px] font-black">
                    منصة مدرستي الذكية • الجمهورية اليمنية
                  </span>
                </div>

                <div className="space-y-1">
                  <h2 className="text-base md:text-lg font-black text-white">{flyerClass.title}</h2>
                  <p className="text-xs text-amber-300 font-bold">
                    مادة {flyerClass.subject} • الصف {flyerClass.grade} (الفصل الدراسي {flyerClass.term})
                  </p>
                  <p className="text-xs text-slate-300">
                    إشراف ومتابعة: <strong className="text-white">{teacherName || 'الأستاذ المعتمد'}</strong>
                  </p>
                </div>

                {/* QR Code and Code box */}
                <div className="p-3 bg-white rounded-2xl inline-block shadow-lg mx-auto">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(typeof window !== 'undefined' ? `${window.location.origin}/join-class/${flyerClass.invite_code}` : `https://lms-yemen.com/join-class/${flyerClass.invite_code}`)}`}
                    alt="Class QR Code"
                    className="w-36 h-36 mx-auto"
                    loading="lazy"
                  />
                  <div className="mt-2 pt-1 border-t border-slate-200">
                    <span className="text-[10px] font-bold text-slate-500 block">كود الانضمام المباشر</span>
                    <span className="text-base font-black text-slate-950 font-mono tracking-widest">{flyerClass.invite_code}</span>
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>خفيفة على الباقة • تعمل على أي هاتف و3G ضعيف</span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    امسح رمز الاستجابة السريعة (QR) أو ادخل الكود في الرابط: lms-yemen.com
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  onClick={() => printMoeDocument({ elementId: 'printable-flyer', title: flyerClass?.title || 'ملصق الفصل الدراسي' })}
                  className="py-2.5 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-slate-700"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة ملصق A4</span>
                </button>

                <button
                  onClick={() => handleWhatsAppClassInvite(flyerClass)}
                  className="py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-600/20"
                >
                  <WhatsAppIcon className="w-4 h-4 shrink-0" />
                  <span>مشاركة واتساب</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* BATCH MANAGEMENT MODAL */}
      <BatchManagementModal
        isOpen={isManagingBatchesModal}
        onClose={() => {
          setIsManagingBatchesModal(false);
          loadData();
        }}
        teacherId={teacherId}
        onBatchCreated={() => {
          loadData();
        }}
      />

      {/* PRINTABLE STUDENT CARDS MODAL (A4) */}
      <PrintableStudentCards
        isOpen={isPrintCardsOpen}
        onClose={() => setIsPrintCardsOpen(false)}
        classCourse={managingClass}
        students={enrolledStudents}
      />

      {/* PRINTABLE MOE CLASS ROSTER MODAL (A4 / EXCEL) */}
      <PrintableClassRoster
        isOpen={isPrintRosterOpen}
        onClose={() => setIsPrintRosterOpen(false)}
        classCourse={managingClass}
        students={enrolledStudents}
      />

      {/* MOVE / COPY STUDENT TO ANOTHER CLASS MODAL (MODULAR) */}
      <MoveCopyStudentModal
        isOpen={isMoveModalOpen}
        managingClass={managingClass}
        movingStudent={movingStudent}
        selectedStudentIds={selectedStudentIds}
        enrolledStudents={enrolledStudents}
        classes={classes}
        onClose={() => {
          setIsMoveModalOpen(false);
          setMovingStudent(null);
        }}
        onSuccess={(count, mode, targetTitle) => {
          showToast(
            mode === 'copy'
              ? `تم نسخ ${count} طالب بنجاح إلى "${targetTitle}"!`
              : `تم نقل ${count} طالب بنجاح إلى "${targetTitle}"!`,
            'success'
          );
          setSelectedStudentIds([]);
          if (managingClass) {
            handleOpenStudentsModal(managingClass);
          }
          loadData();
        }}
      />

      {/* WHATSAPP BROADCAST MODAL */}
      <AnimatePresence>
        {isWhatsAppBroadcastOpen && managingClass && (
          <div 
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto cursor-pointer"
            dir="rtl"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsWhatsAppBroadcastOpen(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 cursor-default text-right text-slate-900 dark:text-white"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <WhatsAppIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-slate-900 dark:text-white text-sm">رسالة دعوة أولياء الأمور والطلاب الجماعية 💬</h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 font-medium">جاهزة للنسخ أو الإرسال الفوري لقروبات واتساب</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsWhatsAppBroadcastOpen(false)}
                  className="text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Message Preview Box */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl space-y-2 max-h-60 overflow-y-auto text-xs font-sans text-slate-800 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {`السلام عليكم ورحمة الله وبركاته، أولياء الأمور والطلاب الكرام 🇾🇪✨\n\nندعوكم للانضمام إلى الفصل الدراسي الإلكتروني عبر منصة مدرستي اليمنية الذكية:\n\n📚 المادة: ${managingClass.subject}\n🏫 الفصل: ${managingClass.title} (الصف ${managingClass.grade})\n👨‍🏫 المعلم: ${managingClass.teacher_name || 'معلم المادة'}\n\n🔗 رابط الانضمام المباشر:\nhttps://lms-yemen.com/join-class/${managingClass.invite_code}\n\nأكواد تفعيل الطلاب المقيدين:\n${enrolledStudents.map((s, i) => `${i+1}. ${s.student_name}: ${s.student_code || '---'}`).join('\n')}\n\nيرجى الدخول وتفعيل الحساب لمتابعة الدروس والاختبارات المؤتمتة.`}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const text = `السلام عليكم ورحمة الله وبركاته، أولياء الأمور والطلاب الكرام 🇾🇪✨\n\nندعوكم للانضمام إلى الفصل الدراسي الإلكتروني عبر منصة مدرستي اليمنية الذكية:\n\n📚 المادة: ${managingClass.subject}\n🏫 الفصل: ${managingClass.title} (الصف ${managingClass.grade})\n👨‍🏫 المعلم: ${managingClass.teacher_name || 'معلم المادة'}\n\n🔗 رابط الانضمام المباشر:\nhttps://lms-yemen.com/join-class/${managingClass.invite_code}\n\nأكواد تفعيل الطلاب المقيدين:\n${enrolledStudents.map((s, i) => `${i+1}. ${s.student_name}: ${s.student_code || '---'}`).join('\n')}\n\nيرجى الدخول وتفعيل الحساب لمتابعة الدروس والاختبارات المؤتمتة.`;
                    copyTextToClipboard(text);
                    showToast('تم نسخ نص الرسالة بالكامل بنجاح! 📋');
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ الرسالة</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const text = `السلام عليكم ورحمة الله وبركاته، أولياء الأمور والطلاب الكرام 🇾🇪✨\n\nندعوكم للانضمام إلى الفصل الدراسي الإلكتروني عبر منصة مدرستي اليمنية الذكية:\n\n📚 المادة: ${managingClass.subject}\n🏫 الفصل: ${managingClass.title} (الصف ${managingClass.grade})\n👨‍🏫 المعلم: ${managingClass.teacher_name || 'معلم المادة'}\n\n🔗 رابط الانضمام المباشر:\nhttps://lms-yemen.com/join-class/${managingClass.invite_code}\n\nأكواد تفعيل الطلاب المقيدين:\n${enrolledStudents.map((s, i) => `${i+1}. ${s.student_name}: ${s.student_code || '---'}`).join('\n')}\n\nيرجى الدخول وتفعيل الحساب لمتابعة الدروس والاختبارات المؤتمتة.`;
                    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  <WhatsAppIcon className="w-3.5 h-3.5" />
                  <span>إرسال عبر واتساب</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>


      {/* CLASS ACTION SHEET */}
      <TeacherItemActionSheet
        isOpen={Boolean(actionSheetClass)}
        onClose={() => setActionSheetClass(null)}
        title={actionSheetClass?.title || ''}
        subtitle={actionSheetClass ? `${actionSheetClass.subject} • الصف ${actionSheetClass.grade}` : ''}
        badges={actionSheetClass ? [
          {
            label: actionSheetClass.is_active !== false ? 'نشط' : 'متوقف',
            tone: actionSheetClass.is_active !== false ? 'emerald' : 'rose',
          },
          {
            label: actionSheetClass.is_published !== false ? 'منشور للطلاب' : 'مسودة خاصة',
            tone: actionSheetClass.is_published !== false ? 'sky' : 'amber',
          },
        ] : []}
        metadata={actionSheetClass ? [
          { label: 'عدد الطلاب', value: `${actionSheetClass.students_count ?? 0} / ${actionSheetClass.max_students} طالب` },
          { label: 'كود الانضمام', value: actionSheetClass.invite_code || '---' },
        ] : []}
        actions={actionSheetClass ? [
          {
            id: 'students',
            label: `الطلاب والشُعب (${actionSheetClass.students_count ?? 0})`,
            icon: <Users className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
            variant: 'primary',
            onClick: () => handleOpenStudentsModal(actionSheetClass),
          },
          {
            id: 'session',
            label: 'بدء حصة تفاعلية',
            icon: <Radio className="w-4 h-4" />,
            variant: 'emerald',
            onClick: () => setIsCreatingSession(actionSheetClass),
          },
          {
            id: 'whatsapp',
            label: 'مشاركة واتساب',
            icon: <WhatsAppIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
            variant: 'secondary',
            onClick: () => handleWhatsAppClassInvite(actionSheetClass),
          },
          {
            id: 'telegram',
            label: 'مشاركة تيليجرام',
            icon: <Send className="w-4 h-4 text-sky-600 dark:text-sky-400" />,
            variant: 'secondary',
            onClick: () => handleTelegramClassInvite(actionSheetClass),
          },
          {
            id: 'copy-link',
            label: 'نسخ رابط الانضمام',
            icon: <Copy className="w-4 h-4 text-slate-600 dark:text-slate-300" />,
            variant: 'secondary',
            onClick: () => {
              handleCopyInviteCode(actionSheetClass);
              showToast('تم نسخ رابط الانضمام للفصل بنجاح!', 'success');
            },
          },
          {
            id: 'qr-flyer',
            label: 'ملصق التسجيل QR',
            icon: <QrCode className="w-4 h-4 text-purple-600 dark:text-purple-400" />,
            variant: 'secondary',
            onClick: () => setFlyerClass(actionSheetClass),
          },
          {
            id: 'edit',
            label: 'تعديل الفصل',
            icon: <Edit3 className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
            variant: 'secondary',
            onClick: () => handleStartEditClass(actionSheetClass),
          },
          {
            id: 'delete',
            label: 'حذف الفصل',
            icon: <Trash2 className="w-4 h-4" />,
            variant: 'danger',
            onClick: () => handleDeleteClass(actionSheetClass),
          },
        ] : []}
      />

      {/* AI Class Management Insight Full Modal */}
      {isAiInsightOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                مساعد إدارة الفصل الذكي ({aiInsightMode === 'groups' ? 'تقسيم المجموعات' : aiInsightMode === 'schedule' ? 'جدول المراجعة الأسبوعي' : 'تحليل الأداء العام'})
              </h3>
              <button onClick={() => setIsAiInsightOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              {(['summary', 'groups', 'schedule'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={loadingAiSummary}
                  onClick={() => handleGenerateAiClassSummary(m)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                    aiInsightMode === m
                      ? 'bg-amber-500 text-slate-950 border-amber-500'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {m === 'summary' ? 'ملخص الأداء' : m === 'groups' ? 'المجموعات المقترحة' : 'خطة المراجعة'}
                </button>
              ))}
            </div>
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs leading-relaxed whitespace-pre-wrap max-h-[55vh] overflow-y-auto text-slate-800 dark:text-slate-200">
              {loadingAiSummary ? 'جاري التحليل بالذكاء الاصطناعي...' : (aiClassSummary || 'اختر نوع التحليل المطلوب أعلاه.')}
            </div>
            <div className="flex justify-end gap-2">
              {aiClassSummary && (
                <button
                  type="button"
                  onClick={() => { copyTextToClipboard(aiClassSummary); showToast('تم نسخ التحليل الذكي'); }}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  نسخ النص
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsAiInsightOpen(false)}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI Classroom Draft Generate -> Preview -> Publish Modal */}
      {isAiClassroomOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4" dir="rtl">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 space-y-4 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3 shrink-0">
              <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-500" />
                استوديو توليد ونشر الفصول التفاعلية بالذكاء (OpenMAIC DSL)
              </h3>
              <button onClick={() => setIsAiClassroomOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 shrink-0">
              <input
                type="text"
                value={aiDraftCourseSlug}
                onChange={(e) => setAiDraftCourseSlug(e.target.value)}
                placeholder="رمز المقرر (مثل: math10p1)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
              <input
                type="text"
                value={aiDraftLessonCode}
                onChange={(e) => setAiDraftLessonCode(e.target.value)}
                placeholder="رمز الدرس اختيارياً (مثل: u1l1)"
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
              <input
                type="text"
                value={aiDraftTitle}
                onChange={(e) => setAiDraftTitle(e.target.value)}
                placeholder="عنوان العرض التفاعلي..."
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>

            <div className="flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                disabled={generatingAiClassroom}
                onClick={handleGenerateAiClassroomDraft}
                className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{generatingAiClassroom ? 'جاري التوليد...' : 'توليد مسودة فصل تفاعلي'}</span>
              </button>
              <span className="text-[11px] text-slate-500">{aiClassroomDrafts.length} مسودات محفوظة</span>
            </div>

            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 gap-3 overflow-hidden">
              <div className="border border-slate-200 dark:border-slate-800 rounded-2xl p-2 overflow-y-auto space-y-1.5">
                {aiClassroomDrafts.length === 0 ? (
                  <p className="text-[11px] text-slate-400 p-3 text-center">لا توجد مسودات بعد؛ ولّد مسودة جديدة للمعاينة.</p>
                ) : (
                  aiClassroomDrafts.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setActiveAiDraft(d)}
                      className={`w-full text-right p-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                        activeAiDraft?.id === d.id
                          ? 'bg-purple-500/15 border-purple-500 text-purple-900 dark:text-white'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="font-bold truncate">{d.title}</div>
                      <div className="text-[10px] text-slate-500 flex items-center justify-between mt-1">
                        <span>{d.course_slug}</span>
                        <span className={d.status === 'published' ? 'text-emerald-500 font-bold' : 'text-amber-500'}>
                          {d.status === 'published' ? 'منشور ✓' : 'مسودة'}
                        </span>
                      </div>
                    </button>
                  ))
                )}
              </div>

              <div className="md:col-span-2 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 overflow-y-auto space-y-3 bg-slate-50 dark:bg-slate-950">
                {activeAiDraft ? (
                  <>
                    <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                      <div>
                        <h4 className="text-xs font-black text-slate-900 dark:text-white">{activeAiDraft.title}</h4>
                        <p className="text-[10px] text-slate-500">{(activeAiDraft.dsl_payload?.scenes || []).length} شرائح تفاعلية</p>
                      </div>
                      {activeAiDraft.status !== 'published' ? (
                        <button
                          type="button"
                          disabled={publishingDraftId === activeAiDraft.id}
                          onClick={() => handlePublishAiClassroomDraft(activeAiDraft.id)}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                        >
                          {publishingDraftId === activeAiDraft.id ? 'جاري النشر...' : 'اعتماد ونشر للطلاب 🚀'}
                        </button>
                      ) : (
                        <span className="px-3 py-1 rounded-xl bg-emerald-500/15 text-emerald-500 text-xs font-bold">منشور ومعتمد ✓</span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {(activeAiDraft.dsl_payload?.scenes || []).map((sc: any, idx: number) => (
                        <div key={sc.id || idx} className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs space-y-1">
                          <div className="font-bold text-purple-600 dark:text-purple-400">شريحة {idx + 1}: {sc.title}</div>
                          {(sc.content?.blocks || []).map((b: any, bi: number) => (
                            <p key={bi} className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">{b.text}</p>
                          ))}
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-12">اختر مسودة من القائمة أو ولّد مسودة جديدة لمعاينتها ونشرها.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast Notification (inspired by code_artifact #toastBox) */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 15, scale: 0.95 }}
            className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2.5 rounded-2xl shadow-2xl text-xs font-bold backdrop-blur-md border ${
              toast.type === 'error'
                ? 'bg-rose-950/90 text-rose-200 border-rose-500/40'
                : toast.type === 'info'
                  ? 'bg-slate-900/90 text-cyan-200 border-cyan-500/40'
                  : 'bg-slate-900/90 text-emerald-300 border-emerald-500/40'
            }`}
          >
            {toast.type === 'error' ? (
              <X className="w-4 h-4 text-rose-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            )}
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
