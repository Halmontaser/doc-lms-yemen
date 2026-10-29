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
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  ClassCourse, 
  ClassSession, 
  ClassStudent, 
  StudentBatch, 
  TeacherProfile,
  teacherService 
} from '../../services/teacherService';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CourseData } from '../CourseCard';
import { loadCsvCache, getCsvCacheSync } from '../../data/courses-cache';
import { filterCoursesByStageAndSpecialization, StageTier } from '../../utils/curriculumTaxonomy';
import { BatchManagementModal } from './BatchManagementModal';
import { TeacherBookingsManagerModal } from '../TeachersDirectory/TeacherBookingsManagerModal';
import { WhatsAppIcon, HelpTooltip } from '../ui';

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
  const [isCreatingClass, setIsCreatingClass] = useState(false);
  const [isCreatingSession, setIsCreatingSession] = useState<ClassCourse | null>(null);
  const [managingClass, setManagingClass] = useState<ClassCourse | null>(null);
  const [isManagingBatchesModal, setIsManagingBatchesModal] = useState(false);
  const [flyerClass, setFlyerClass] = useState<ClassCourse | null>(null);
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
  const [durationMonths, setDurationMonths] = useState(4);
  const [maxStudents, setMaxStudents] = useState(60);
  const [description, setDescription] = useState('');
  const [initialBatchId, setInitialBatchId] = useState<string>('');

  // New Session Form State
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionDesc, setSessionDesc] = useState('');
  const [sessionDuration, setSessionDuration] = useState(60);

  // Tutoring Store Manager State
  const [isTutoringStoreOpen, setIsTutoringStoreOpen] = useState(false);
  const [teacherProfileObj, setTeacherProfileObj] = useState<TeacherProfile | null>(null);

  useEffect(() => {
    if (teacherId) {
      teacherService.getTeacherProfile(teacherId).then(p => {
        if (p) setTeacherProfileObj(p);
        else {
          setTeacherProfileObj({
            id: teacherId,
            user_id: teacherId,
            full_name: teacherName || 'الأستاذ',
            slug: teacherId,
            specialization: specialization,
            bio: 'معلم معتمد في منصة مدرستي اليمن',
            school_name: 'مدارس الجمهورية اليمنية',
            governorate: 'صنعاء',
            stage_tier: stageTier || 'secondary',
            grades_taught: ['10', '11', '12'],
            rating: 5.0,
            reviews_count: 0,
            followers_count: 0,
            is_verified: false,
            is_public: true,
            whatsapp_number: '',
            reputation_points: 250,
            badge_tier: 'pioneer'
          });
        }
      });
    }
  }, [teacherId, teacherName, specialization]);

  // 1. Load Classes, Batches, Curriculum Courses, and Students
  const loadData = async () => {
    setLoading(true);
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
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [teacherId]);

  // Teacher's Assigned Courses filtered by specialization and stage
  const teacherAssignedCourses = useMemo(() => {
    return filterCoursesByStageAndSpecialization(
      allCourses,
      specialization,
      stageTier
    );
  }, [allCourses, specialization, stageTier]);

  // Handle URL courseSlug deep-link (from "حصة" button in TeacherAssignedCoursesTable)
  useEffect(() => {
    if (urlCourseSlug && allCourses.length > 0) {
      const matched = allCourses.find(c => c.subject_code === urlCourseSlug);
      if (matched) {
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

    setSaving(true);
    const now = new Date();
    const end = new Date(now);
    end.setMonth(end.getMonth() + durationMonths);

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
        start_date: now.toISOString().split('T')[0],
        end_date: end.toISOString().split('T')[0],
        max_students: maxStudents,
        is_public: true,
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
      navigator.clipboard.writeText(link).catch(() => {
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
      navigator.clipboard.writeText(link).catch(() => fallbackCopyText(link));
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
      {/* Top Banner & Control Suite */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg md:text-xl font-black text-slate-900 dark:text-white">
                الفصول والمقررات
              </h2>
              <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md border border-blue-500/20">
                المنهج اليمني
              </span>
              <HelpTooltip
                title="دليل الفصول والمصطلحات"
                content={
                  <div className="space-y-2 text-[11px] leading-relaxed">
                    <p>
                      <strong className="text-white">🏫 الفصول والمقررات:</strong> فصول دراسية مربوطة بالمقررات الرسمية المسندة إليك ({specialization})، تضم الطلاب والشُعب لمتابعة المنهج.
                    </p>
                    <p>
                      <strong className="text-white">👥 سجل الطلاب:</strong> قائمة الطلاب المسجلين مع إحصائيات الأداء والاختبارات والتواصل السريع عبر واتساب.
                    </p>
                    <p>
                      <strong className="text-white">📚 الشُعب والدفع:</strong> تنظيم شُعب المدرسة (أ، ب، ج) والمراحل لربطها تلقائياً بأي فصل مقرر بنقرة زر واحدة.
                    </p>
                    <p>
                      <strong className="text-white">🎙️ الحصة التفاعلية:</strong> غرف بث صوتي واستذكار مباشر لمشاركة الشاشة مع الطلاب.
                    </p>
                  </div>
                }
              />
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xl">
            إدارة الفصول الدراسية، متابعة سجل الطلاب، وتنظيم الشُعب وربطها بالمقررات.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={() => setIsTutoringStoreOpen(true)}
            className="px-3.5 py-2.5 min-h-[44px] bg-amber-500/10 hover:bg-amber-500/20 text-amber-900 dark:text-amber-200 rounded-xl text-xs font-bold transition-all border border-amber-500/30 flex items-center gap-1.5 cursor-pointer shadow-sm"
            title="متجر الحصص وحجوزات التدريس الخصوصي"
          >
            <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>متجر الحصص</span>
          </button>

          <button
            onClick={() => {
              handleSubViewChange('batches');
              setIsCreatingBatchInline(true);
            }}
            className="px-3.5 py-2.5 min-h-[44px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white rounded-xl text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>الشُعب ({batches.length})</span>
          </button>

          <button
            onClick={() => setIsCreatingClass(true)}
            className="px-4 py-2.5 min-h-[44px] bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/30 flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ فصل جديد</span>
          </button>
        </div>
      </div>

      {/* 3-WAY SUB-VIEW SWITCHER: Classes & Courses | Students Roster | Batches & Sections */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 shadow-sm">
        <div className="grid grid-cols-3 gap-1.5" role="tablist" aria-label="أقسام الفصول والطلاب">
          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'classes'}
            onClick={() => handleSubViewChange('classes')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeSubView === 'classes'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span className="truncate">الفصول والمقررات</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${activeSubView === 'classes' ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              {classes.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'students'}
            onClick={() => handleSubViewChange('students')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeSubView === 'students'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="truncate">سجل الطلاب</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${activeSubView === 'students' ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>
              {teacherDirectoryStudents.length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'batches'}
            onClick={() => handleSubViewChange('batches')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeSubView === 'batches'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span className="truncate">الشُعب والدفع</span>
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
      <div className="flex items-center justify-between gap-3 overflow-x-auto pb-1 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1 ml-1">
            <Filter className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            تصفية بالمقرر:
          </span>

          <button
            type="button"
            onClick={() => setSelectedCourseFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] ${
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
            return (
              <button
                key={c.subject_code}
                type="button"
                onClick={() => setSelectedCourseFilter(c.subject_code)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer min-h-[36px] flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{c.title}</span>
                {count > 0 && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isSelected ? 'bg-blue-800 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ClassCourses Grid */}
      {loading ? (
        <div className="text-center py-20 text-slate-600 dark:text-slate-300 text-xs flex flex-col items-center gap-2">
          <div className="w-7 h-7 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          <span className="font-bold">جاري تحميل فصول المقررات والشُعب...</span>
        </div>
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {displayedClasses.map(cls => (
            <div
              key={cls.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500/40 rounded-3xl p-5 shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                {/* Badges */}
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-300 border border-blue-500/20">
                      {cls.subject} • الصف {cls.grade}
                    </span>
                    {cls.course_title && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-300 border border-purple-500/20 truncate max-w-[150px]">
                        {cls.course_title}
                      </span>
                    )}
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-300 border border-amber-500/20 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      متبقي {cls.days_remaining ?? 60} يوماً
                    </span>
                  </div>
                </div>

                <h3 className="font-bold text-slate-900 dark:text-white text-base mb-1.5">{cls.title}</h3>
                {cls.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 mb-3 leading-relaxed">{cls.description}</p>
                )}

                {/* Class Stats & Code Bar */}
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl my-3 flex items-center justify-between text-xs border border-slate-200 dark:border-slate-800/60">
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

              {/* Action Suite */}
              <div className="space-y-2 border-t border-slate-100 dark:border-slate-800/80 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => handleOpenStudentsModal(cls)}
                    className="min-h-[44px] py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-blue-600 dark:text-blue-300 hover:text-blue-700 dark:hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border border-blue-500/20 dark:border-blue-500/30"
                  >
                    <Users className="w-4 h-4 text-blue-400" />
                    <span>الطلاب والشُعب ({cls.students_count ?? 0})</span>
                  </button>

                  <button
                    onClick={() => setIsCreatingSession(cls)}
                    className="min-h-[44px] py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Radio className="w-4 h-4 animate-pulse" />
                    <span>حصة تفاعلية</span>
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-1">
                  <button
                    onClick={() => handleWhatsAppClassInvite(cls)}
                    className="min-h-[44px] py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer border border-emerald-500/20"
                    title="مشاركة عبر واتساب"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>واتساب</span>
                  </button>

                  <button
                    onClick={() => handleTelegramClassInvite(cls)}
                    className="min-h-[44px] py-1.5 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer border border-sky-500/20"
                    title="مشاركة عبر تيليجرام"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>تيليجرام</span>
                  </button>

                  <button
                    onClick={() => setFlyerClass(cls)}
                    className="min-h-[44px] py-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer border border-purple-500/20"
                    title="بطاقة إعلان الفصل للطباعة والنشر"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>الملصق</span>
                  </button>

                  <button
                    onClick={() => handleCopyInviteCode(cls)}
                    className="min-h-[44px] py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-1 cursor-pointer border border-slate-200 dark:border-slate-700"
                    title="نسخ رابط الفصل"
                  >
                    {copiedCode === cls.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>الرابط</span>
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
                ? Math.round(teacherDirectoryStudents.reduce((acc, s) => acc + (s.avg_score || 90), 0) / teacherDirectoryStudents.length)
                : 92}%
            </div>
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
                      href={`https://wa.me/${String(st.phone).replace(/[^0-9]/g, '')}`}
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
                          href={`https://wa.me/${String(st.phone).replace(/[^0-9]/g, '')}`}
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
              className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
                <button
                  onClick={() => setIsCreatingClass(false)}
                  className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">إنشاء فصل دراسي لمقرر (ClassCourse)</h3>
                  <BookOpen className="w-5 h-5 text-blue-400" />
                </div>
              </div>

              <form onSubmit={handleCreateClass} className="space-y-4">
                {/* Course Selection filtered by teacher courses */}
                <div className="space-y-2 p-3.5 bg-slate-800/50 rounded-2xl border border-slate-700/80">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-blue-400" />
                      المقرر الدراسي الرسمي المعتمد
                    </label>

                    <div className="flex items-center gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setCourseFilterMode('assigned')}
                        className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer transition-all ${
                          courseFilterMode === 'assigned'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        مقرراتي المسندة ({teacherAssignedCourses.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCourseFilterMode('all')}
                        className={`px-2 py-0.5 rounded-lg font-bold cursor-pointer transition-all ${
                          courseFilterMode === 'all'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        كافة المناهج
                      </button>
                    </div>
                  </div>

                  <select
                    value={selectedCourseSlug}
                    onChange={(e) => handleCourseSelection(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                  >
                    <option value="">-- اختر المقرر الدراسي لربطه بهذا الفصل --</option>
                    {(courseFilterMode === 'assigned' ? teacherAssignedCourses : allCourses).map(c => (
                      <option key={c.subject_code} value={c.subject_code}>
                        {c.title} (الصف {c.grade}{c.part ? ` - فصل ${c.part}` : ''})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Title and Section */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-slate-200 mb-1">عنوان الفصل الدراسي</label>
                    <input
                      type="text"
                      required
                      value={classTitle}
                      onChange={(e) => setClassTitle(e.target.value)}
                      placeholder="مثال: فيزياء الصف العاشر - شعبة النخبة"
                      className="w-full px-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-blue-500/30 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">اسم الشعبة</label>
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
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium outline-none"
                    />
                  </div>
                </div>

                {/* Initial Batch Auto-Enroll Option */}
                {batches.length > 0 && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl space-y-1">
                    <label className="block text-xs font-bold text-emerald-300">
                      إضافة دفعة طلاب تلقائياً فور إنشاء الفصل (اختياري)
                    </label>
                    <select
                      value={initialBatchId}
                      onChange={(e) => setInitialBatchId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-emerald-500/30 rounded-xl text-white text-xs font-bold outline-none"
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

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">مدة الفصل (فترة محددة)</label>
                    <select
                      value={durationMonths}
                      onChange={(e) => setDurationMonths(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    >
                      <option value={4}>فصل دراسي كامل (4 أشهر)</option>
                      <option value={3}>دورة مكثفة (3 أشهر)</option>
                      <option value={2}>مراجعة نهائية (شهران)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-200 mb-1">الحد الأقصى للطلاب</label>
                    <input
                      type="number"
                      min={10}
                      max={200}
                      value={maxStudents}
                      onChange={(e) => setMaxStudents(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1">وصف الفصل وخطة الدراسة</label>
                  <textarea
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="نبذة عن محتوى الفصل ومواعيد الحصص التفاعلية..."
                    className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs outline-none"
                  />
                </div>

                <div className="p-3 bg-blue-500/10 border border-blue-500/20 rounded-xl text-xs text-blue-300 flex items-center gap-2">
                  <Globe className="w-4 h-4 shrink-0" />
                  <span>هذا الفصل عام ومفتوح لجميع طلاب اليمن ويمكن مشاركته بالرابط أو بالإضافة التلقائية.</span>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingClass(false)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-blue-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {saving ? 'جاري الإنشاء...' : 'إنشاء الفصل الآن'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-white">{managingClass.title}</h3>
                    <p className="text-xs text-slate-300">
                      إدارة الطلاب والشُعب والتسجيل المزدوج (التلقائي والانضمام بالرابط)
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setManagingClass(null)}
                  className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer min-h-[40px] min-w-[40px] flex items-center justify-center"
                >
                  <X className="w-5 h-5" />
                </button>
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
                  </div>

                  {loadingEnrolled ? (
                    <div className="text-center py-10 text-xs text-slate-300 font-bold">جاري تحميل الطلاب...</div>
                  ) : enrolledStudents.length === 0 ? (
                    <div className="text-center py-12 bg-slate-800/30 rounded-2xl border border-slate-800 space-y-2">
                      <Users className="w-8 h-8 text-slate-500 mx-auto" />
                      <p className="text-xs font-bold text-slate-300">لا يوجد طلاب مسجلون في هذا الفصل بعد</p>
                      <p className="text-xs text-slate-300 font-medium">
                        استخدم التبويبات أعلاه لإضافة طلاب دفعة كاملة تلقائياً أو مشاركة رابط الانضمام.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-900/60">
                      {enrolledStudents
                        .filter(s => !studentSearch || (s.student_name || '').toLowerCase().includes(studentSearch.toLowerCase()))
                        .map(s => (
                          <div key={s.id} className="p-3 text-xs flex items-center justify-between hover:bg-slate-800/40 transition-colors">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-white">{s.student_name}</span>
                                {s.batch_name && (
                                  <span className="text-[10px] font-bold px-2 py-0.2 rounded-md bg-purple-500/15 text-purple-300 border border-purple-500/30">
                                    {s.batch_name}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-300">
                                {s.school_name ? `${s.school_name} • ` : ''}
                                طريقة الانضمام:{' '}
                                <span className="text-white font-bold">
                                  {s.enrollment_type === 'batch_auto' ? 'إضافة تلقائية بالدفعة' : s.enrollment_type === 'roster_select' ? 'إضافة من كشف المعلم' : s.enrollment_type === 'csv_import' ? 'استيراد كشف' : 'انضمام بالرابط'}
                                </span>
                              </div>
                            </div>

                            <button
                              onClick={() => handleRemoveStudent(s.student_id)}
                              className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer min-h-[36px] min-w-[36px] flex items-center justify-center"
                              title="إزالة الطالب من الفصل"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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

              {/* Tab 3: Roster Multi-Select */}
              {studentModalTab === 'roster_select' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-white">اختر طلاباً من كشفك المدرسي لإضافتهم تلقائياً:</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedDirectoryStudentIds.length === teacherDirectoryStudents.length) {
                          setSelectedDirectoryStudentIds([]);
                        } else {
                          setSelectedDirectoryStudentIds(teacherDirectoryStudents.map(s => s.id));
                        }
                      }}
                      className="text-blue-400 hover:underline cursor-pointer"
                    >
                      {selectedDirectoryStudentIds.length === teacherDirectoryStudents.length ? 'إلغاء التحديد' : 'تحديد الكل'}
                    </button>
                  </div>

                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-800 border border-slate-800 rounded-2xl bg-slate-900/60">
                    {teacherDirectoryStudents.map(s => {
                      const isSelected = selectedDirectoryStudentIds.includes(s.id);
                      const isAlreadyEnrolled = enrolledStudents.some(e => e.student_id === s.id);
                      return (
                        <label key={s.id} className="p-3 text-xs flex items-center justify-between hover:bg-slate-800/40 cursor-pointer">
                          <div className="flex items-center gap-2.5">
                            <input
                              type="checkbox"
                              disabled={isAlreadyEnrolled}
                              checked={isSelected || isAlreadyEnrolled}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedDirectoryStudentIds(prev => [...prev, s.id]);
                                } else {
                                  setSelectedDirectoryStudentIds(prev => prev.filter(id => id !== s.id));
                                }
                              }}
                              className="w-4 h-4 rounded text-blue-600 bg-slate-800 border-slate-700"
                            />
                            <div>
                              <span className="font-bold text-white block">{s.name}</span>
                              <span className="text-[10px] text-slate-400">{s.school} • الصف {s.grade}</span>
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
                    disabled={selectedDirectoryStudentIds.length === 0 || saving}
                    onClick={handleEnrollSelectedStudents}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-600/20 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'جاري الإضافة...' : `إضافة الطلاب المحددين (${selectedDirectoryStudentIds.length}) تلقائياً`}
                  </button>
                </div>
              )}

              {/* Tab 4: Bulk Text / CSV */}
              {studentModalTab === 'bulk_text' && (
                <div className="space-y-3 p-4 bg-slate-800/30 rounded-2xl border border-slate-800 text-xs">
                  <div>
                    <h4 className="font-bold text-white">استيراد كشف الطلاب عبر الأرقام أو الأسماء</h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      الصق قائمة أرقام هواتف الطلاب (مثل: 771234567) أو أسماءهم مفصولة بأسطر جديدة أو فواصل:
                    </p>
                  </div>

                  <textarea
                    rows={4}
                    value={bulkText}
                    onChange={(e) => setBulkText(e.target.value)}
                    placeholder="770000001&#10;770000002&#10;أحمد صالح المهتدي&#10;730000003"
                    className="w-full p-3 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs outline-none focus:border-blue-500"
                  />

                  {bulkFeedback && (
                    <div className="p-2.5 bg-emerald-500/10 text-emerald-300 border border-emerald-500/20 rounded-xl font-bold">
                      {bulkFeedback}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!bulkText.trim() || saving}
                    onClick={handleBulkTextImport}
                    className="w-full py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-purple-600/20 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'جاري الاستيراد...' : 'استيراد وإضافة الكشف تلقائياً'}
                  </button>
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
              className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-right my-8 cursor-default"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
                <button
                  onClick={() => setIsCreatingSession(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-black text-white">إطلاق حصة تفاعلية مباشرة</h3>
                  <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
                </div>
              </div>

              <div className="flex items-center gap-2 mb-4 text-xs text-slate-400 flex-wrap">
                <span>الفصل: <strong className="text-white">{isCreatingSession.title}</strong></span>
                {isCreatingSession.subject && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-bold">
                    {isCreatingSession.subject}
                  </span>
                )}
                {isCreatingSession.grade && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 font-bold">
                    الصف {isCreatingSession.grade}
                  </span>
                )}
              </div>

              <form onSubmit={handleLaunchNewSession} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1">موضوع وعنوان الحصة</label>
                  <input
                    type="text"
                    required
                    value={sessionTitle}
                    onChange={(e) => setSessionTitle(e.target.value)}
                    placeholder="مثال: مراجعة نهائية وحل نماذج أسئلة الأتمتة الوزارية"
                    className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium focus:ring-2 focus:ring-emerald-500/30 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1">وصف سريع وملاحظات للطلاب</label>
                  <textarea
                    rows={2}
                    value={sessionDesc}
                    onChange={(e) => setSessionDesc(e.target.value)}
                    placeholder="سنناقش في هذه الحصة المسائل الوزارية الأكثر تكراراً..."
                    className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1">مدة الحصة التقديرية</label>
                  <select
                    value={sessionDuration}
                    onChange={(e) => setSessionDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white text-xs font-bold outline-none"
                  >
                    <option value={45}>45 دقيقة (حصة قياسية)</option>
                    <option value={60}>60 دقيقة (ساعة كاملة)</option>
                    <option value={90}>90 دقيقة (جلسة مكثفة)</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreatingSession(null)}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-bold transition-all shadow-lg shadow-emerald-600/30 flex items-center gap-2 cursor-pointer disabled:opacity-50"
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
              className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4 my-8 cursor-default"
            >
              <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                <button
                  onClick={() => setFlyerClass(null)}
                  className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-white">إعلان وملصق الفصل الدراسي 🇾🇪</h3>
                  <QrCode className="w-5 h-5 text-purple-400" />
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
                  onClick={() => window.print()}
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

      {/* Teacher Tutoring Store & Bookings Management Modal */}
      {teacherProfileObj && (
        <TeacherBookingsManagerModal
          teacher={teacherProfileObj}
          isOpen={isTutoringStoreOpen}
          onClose={() => setIsTutoringStoreOpen(false)}
        />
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
