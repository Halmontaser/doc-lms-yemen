import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Routes, Route, Link } from 'react-router-dom';
import { Book, ChevronRight, Plus, Search, X, Loader2, GraduationCap, CheckCircle, Zap, Lock, Sparkles, AlertCircle, Play, ChevronDown, Square, CheckSquare, BookOpen, PlusCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { resolveUrl } from '../lib/r2';
import { CourseViewer } from './CourseViewer';
import { AICourseGenerator } from './AICourseGenerator';


export const CourseList: React.FC<{ onlyEnrolled?: boolean }> = ({ onlyEnrolled = false }) => {
  const { activeTenant, user, memberships, enrollments, setEnrollments } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAIGenModalOpen, setIsAIGenModalOpen] = useState(false);
  const [newCourse, setNewCourse] = useState<{title: string, description: string, img_url: string, slug: string, prerequisites: string[], grade: string, subject: string}>({ title: '', description: '', img_url: '', slug: '', prerequisites: [], grade: '', subject: '' });
  const [creating, setCreating] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [enrolling, setEnrolling] = useState<string | null>(null);
  const [generatingDemo, setGeneratingDemo] = useState(false);
  const [completedCourses, setCompletedCourses] = useState<string[]>([]);
  const [courseTitles, setCourseTitles] = useState<Record<string, string>>({});

  const [searchQuery, setSearchQuery] = useState('');
  const [filterGrade, setFilterGrade] = useState('all');
  const [filterSubject, setFilterSubject] = useState('all');

  // Enroll dialog state
  const [isEnrollDialogOpen, setIsEnrollDialogOpen] = useState(false);
  const [enrollDialogGrade, setEnrollDialogGrade] = useState('');
  const [allTenantCourses, setAllTenantCourses] = useState<any[]>([]);
  const [dialogLoading, setDialogLoading] = useState(false);
  const [selectedCourseIds, setSelectedCourseIds] = useState<Set<string>>(new Set());
  const [bulkEnrolling, setBulkEnrolling] = useState(false);
  const myRole = memberships.find(m => m.tenant_id === activeTenant?.id)?.role;
  const isAdminOrTeacher = ['super_admin', 'school_admin', 'teacher'].includes(myRole || '');

  useEffect(() => {
    if (activeTenant) {
      fetchCourses();
      fetchCompletedCourses();
      fetchCourseTitles();
    }
  }, [activeTenant, user, onlyEnrolled, enrollments]);

  const fetchAllTenantCourses = async () => {
    if (!activeTenant) return;
    setDialogLoading(true);
    try {
      const { data, error } = await supabase
        .from('courses')
        .select('*')
        .eq('tenant_id', activeTenant.id)
        .neq('status', 'inactive')
        .order('created_at', { ascending: false });

      if (error) throw error;
      if (data) {
        setAllTenantCourses(data);
        // Auto-select first grade that has unenrolled courses
        const unenrolledGrades = [...new Set(
          data
            .filter((c: any) => c.grade && !enrollments[c.id])
            .map((c: any) => c.grade)
        )].sort();
        if (unenrolledGrades.length > 0) {
          setEnrollDialogGrade(unenrolledGrades[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching all courses:', err);
    } finally {
      setDialogLoading(false);
    }
  };

  const fetchCourseTitles = async () => {
    if (!activeTenant) return;
    try {
      const { data } = await supabase
        .from('courses')
        .select('id, title')
        .eq('tenant_id', activeTenant.id);
      
      if (data) {
        const titleMap = data.reduce((acc: any, c: any) => {
          acc[c.id] = c.title;
          return acc;
        }, {});
        setCourseTitles(titleMap);
      }
    } catch (err) {
      console.error('Error fetching course titles:', err);
    }
  };

  const fetchCompletedCourses = async () => {
    if (!user) return;
    try {
      const { data, error } = await supabase
        .from('learning_events')
        .select('course_id')
        .eq('user_id', user.id)
        .eq('event_type', 'course_completed');
      
      if (data) {
        setCompletedCourses(data.map(d => d.course_id).filter(Boolean));
      }
    } catch (err) {
      console.error('Error fetching completed courses:', err);
    }
  };

  const fetchCourses = async () => {
    setLoading(true);
    try {
      if (onlyEnrolled && user) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) throw new Error('No active session');

        const tenantParam = activeTenant?.id ? `?tenantId=${activeTenant.id}` : '';
        const response = await fetch(`/api/my-courses${tenantParam}`, {
          headers: {
            'Authorization': `Bearer ${session.access_token}`
          }
        });

        // Check for 5xx or 4xx responses without throwing native generic errors immediately
        if (!response.ok) {
           let errorMsg = `Server returned ${response.status}`;
           try {
              const errData = await response.json();
              if (errData && errData.error) errorMsg = errData.error;
           } catch (e) {
              // Could not parse JSON error response
           }
           throw new Error(errorMsg);
        }

        const data = await response.json();
        if (data.success) {
          setCourses(data.courses);
        } else {
          throw new Error(data.error || 'Failed to fetch enrolled courses');
        }
      } else {
        const { data, error } = await supabase
          .from('courses')
          .select('*')
          .eq('tenant_id', activeTenant?.id || null) // use explicit null instead of undefined
          .neq('status', 'inactive')
          .order('created_at', { ascending: false });
        
        if (error) throw error;
        if (data) setCourses(data);
      }
    } catch (err: any) {
      console.error('Error fetching courses:', err);
      // Give the user a more helpful generic state if it's a "Failed to fetch" network error
      if (err.message === 'Failed to fetch') {
         console.warn("A network error occurred. Check your AdBlocker, internet connection, or Supabase credentials.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenant) return;
    
    setCreating(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No active session');

      const response = await fetch('/api/courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          title: newCourse.title,
          description: newCourse.description,
          img_url: newCourse.img_url,
          slug: newCourse.slug,
          tenantId: activeTenant.id,
          prerequisites: newCourse.prerequisites,
          grade: newCourse.grade,
          subject: newCourse.subject
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create course');
      }

      setCourses([data.course, ...courses]);
      setIsModalOpen(false);
      setNewCourse({ title: '', description: '', img_url: '', slug: '', prerequisites: [], grade: '', subject: '' });
    } catch (err: any) {
      alert(err.message);
    } finally {
      setCreating(false);
    }
  };

  const handleEnroll = async (courseId: string) => {
    if (!user || !activeTenant) return;
    setEnrolling(courseId);

    const enrollRole = (myRole === 'teacher') ? 'teacher' : 'student';

    try {
      // 1. Try Supabase Client insert directly
      const { error: directError } = await supabase
        .from('enrollments')
        .insert([{
          user_id: user.id,
          course_id: courseId,
          tenant_id: activeTenant.id,
          role: enrollRole
        }]);

      if (!directError) {
        setEnrollments(prev => ({ ...prev, [courseId]: true }));
        return;
      }

      // 2. Fallback to API if direct Supabase client fails (e.g., RLS restriction)
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No active session');

      const response = await fetch('/api/enroll', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          courseId,
          tenantId: activeTenant.id,
          role: enrollRole
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to enroll');
      }

      setEnrollments(prev => ({ ...prev, [courseId]: true }));
    } catch (err: any) {
      alert(err.message);
    } finally {
      setEnrolling(null);
    }
  };

  const handleBulkEnroll = async () => {
    if (!user || !activeTenant || selectedCourseIds.size === 0) return;
    setBulkEnrolling(true);

    const enrollRole = (myRole === 'teacher') ? 'teacher' : 'student';
    const failedCourses: string[] = [];

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No active session');

      for (const courseId of selectedCourseIds) {
        try {
          const response = await fetch('/api/enroll', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${session.access_token}`
            },
            body: JSON.stringify({
              courseId,
              tenantId: activeTenant.id,
              role: enrollRole
            })
          });

          const data = await response.json();
          if (!response.ok) {
            const courseTitle = allTenantCourses.find(c => c.id === courseId)?.title || courseId;
            failedCourses.push(courseTitle);
          } else {
            setEnrollments(prev => ({ ...prev, [courseId]: true }));
          }
        } catch {
          const courseTitle = allTenantCourses.find(c => c.id === courseId)?.title || courseId;
          failedCourses.push(courseTitle);
        }
      }

      if (failedCourses.length > 0) {
        alert(`تعذر التسجيل في: ${failedCourses.join('، ')}`);
      }

      setIsEnrollDialogOpen(false);
      setSelectedCourseIds(new Set());
      fetchCourses();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setBulkEnrolling(false);
    }
  };

  const handleGenerateDemo = async () => {
    if (!activeTenant || !user) return;
    setGeneratingDemo(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('No active session');

      const response = await fetch('/api/demo', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          tenantId: activeTenant.id
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate demo');
      }

      // Refresh courses
      fetchCourses();
      alert('Demo course generated successfully! Enroll and complete the lesson to test gamification.');
    } catch (err: any) {
      console.error('Error generating demo:', err);
      alert('Failed to generate demo: ' + err.message);
    } finally {
      setGeneratingDemo(false);
    }
  };

  const arePrerequisitesMet = (course: any) => {
    if (isAdminOrTeacher) return true;
    if (!course.prerequisites || course.prerequisites.length === 0) return true;
    return course.prerequisites.every((prereqId: string) => completedCourses.includes(prereqId));
  };

  const getMissingPrerequisites = (course: any) => {
    if (!course.prerequisites) return [];
    return course.prerequisites.filter((id: string) => !completedCourses.includes(id));
  };

  const availableGrades = useMemo(() => {
    const grades = [...new Set(courses.map(c => c.grade).filter(Boolean))];
    return grades.sort();
  }, [courses]);

  const availableSubjects = useMemo(() => {
    const subjects = [...new Set(courses.map(c => c.subject).filter(Boolean))];
    return subjects.sort();
  }, [courses]);

  const dialogAvailableGrades = useMemo(() => {
    const grades = [...new Set(
      allTenantCourses
        .filter(c => c.grade && !enrollments[c.id])
        .map(c => c.grade)
    )];
    return grades.sort();
  }, [allTenantCourses, enrollments]);

  const dialogCourses = useMemo(() => {
    if (!enrollDialogGrade) return [];
    return allTenantCourses.filter(c =>
      c.grade === enrollDialogGrade && !enrollments[c.id]
    );
  }, [allTenantCourses, enrollDialogGrade, enrollments]);

  const filteredCourses = courses.filter(course => {
    const matchesSearch = course.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          course.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesGrade = filterGrade === 'all' || course.grade === filterGrade;
    const matchesSubject = filterSubject === 'all' || course.subject === filterSubject;
    return matchesSearch && matchesGrade && matchesSubject;
  });

  return (
    <div className="space-y-6">
      <Routes>
        <Route path="/" element={
          <>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="text-2xl font-bold text-slate-900">
                {onlyEnrolled ? 'دوراتي التعليمية' : 'جميع الدورات التدريبية'}
              </h2>
              {isAdminOrTeacher && !onlyEnrolled && (
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setIsAIGenModalOpen(true)}
                    className="bg-purple-100 text-purple-700 px-4 py-2 rounded-xl font-semibold flex items-center gap-2 hover:bg-purple-200 transition-all shadow-sm"
                  >
                    <Sparkles className="w-5 h-5 text-purple-600" />
                    المهندس الذكي
                  </button>
                  <button 
                    onClick={handleGenerateDemo}
                    disabled={generatingDemo}
                    className="bg-emerald-100 text-emerald-700 px-4 py-2 rounded-xl font-semibold flex items-center gap-2 hover:bg-emerald-200 transition-all disabled:opacity-50"
                  >
                    {generatingDemo ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5" />}
                    إنشاء تجريبي
                  </button>
                  <button 
                    onClick={() => setIsModalOpen(true)}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-2 hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                  >
                    <Plus className="w-5 h-5" />
                    إضافة دورة
                  </button>
                </div>
              )}
              {onlyEnrolled && (
                <button 
                  onClick={() => { setIsEnrollDialogOpen(true); fetchAllTenantCourses(); }}
                  className="bg-emerald-600 text-white px-4 py-2 rounded-xl font-semibold flex items-center gap-2 hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-100 active:scale-95"
                >
                  <Plus className="w-5 h-5" />
                  تسجيل في دورات
                </button>
              )}
            </div>

            {/* ── Search & Filter Bar ── */}
            <div className="space-y-3">
              {/* Search Row */}
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="ابحث عن دورة..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-12 py-3.5 bg-white border-2 border-slate-200 rounded-2xl focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 outline-none text-slate-900 text-right text-base shadow-sm transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-4 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-all"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filter Dropdowns — Dynamic from data */}
              <div className="flex items-center gap-3 flex-wrap">
                {/* Grade Dropdown */}
                <div className="relative">
                  <select
                    value={filterGrade}
                    onChange={(e) => setFilterGrade(e.target.value)}
                    className="appearance-none pl-10 pr-4 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 outline-none cursor-pointer transition-all text-right min-w-[140px]"
                  >
                    <option value="all">📚 جميع الصفوف</option>
                    {availableGrades.map(g => (
                      <option key={g} value={g}>{g.replace('Grade ', 'الصف ')}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>

                {/* Subject Dropdown */}
                <div className="relative">
                  <select
                    value={filterSubject}
                    onChange={(e) => setFilterSubject(e.target.value)}
                    className="appearance-none pl-10 pr-4 py-2.5 bg-white border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 outline-none cursor-pointer transition-all text-right min-w-[160px]"
                  >
                    <option value="all">📖 جميع المواد</option>
                    {availableSubjects.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>

                {/* Clear filters */}
                {(filterGrade !== 'all' || filterSubject !== 'all' || searchQuery) && (
                  <button
                    onClick={() => { setFilterGrade('all'); setFilterSubject('all'); setSearchQuery(''); }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-red-500 hover:bg-red-50 rounded-xl transition-all border-2 border-transparent hover:border-red-200"
                  >
                    <X className="w-3.5 h-3.5" />
                    مسح التصفية
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {[1, 2, 3].map(i => (
                  <div key={i} className="h-48 bg-slate-100 animate-pulse rounded-2xl" />
                ))}
              </div>
            ) : filteredCourses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCourses.map((course) => {
                  const isLocked = !arePrerequisitesMet(course);
                  const missingPrereqs = getMissingPrerequisites(course);
                  
                  return (
                    <motion.div
                      key={course.id}
                      whileHover={!isLocked ? { y: -8, transition: { duration: 0.3 } } : {}}
                      className={cn(
                        "bg-white rounded-[2rem] border border-slate-200 overflow-hidden transition-all flex flex-col h-full",
                        isLocked ? "opacity-75 grayscale-[0.5]" : "shadow-sm hover:shadow-xl hover:shadow-indigo-100/50 group"
                      )}
                    >
                      <div 
                        className="h-44 bg-slate-50 flex items-center justify-center group-hover:bg-indigo-50/50 transition-all relative shrink-0 cursor-pointer overflow-hidden"
                        onClick={() => !isLocked && navigate(`/courses/${course.slug || course.id}`)}
                      >
                        {course.img_url ? (
                          <img 
                            src={resolveUrl(course.img_url)} 
                            alt={course.title} 
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                            referrerPolicy="no-referrer" 
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-2">
                             <Book className={cn("w-14 h-14 transition-colors duration-300", isLocked ? "text-slate-200" : "text-slate-300 group-hover:text-indigo-400")} />
                          </div>
                        )}
                        
                        {/* Overlay for locked courses */}
                        {isLocked && (
                          <div className="absolute inset-0 bg-slate-900/10 backdrop-blur-[2px] flex items-center justify-center">
                            <div className="bg-white/90 px-4 py-2 rounded-2xl shadow-xl flex items-center gap-2">
                              <Lock className="w-4 h-4 text-slate-700" />
                              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">مغلق</span>
                            </div>
                          </div>
                        )}

                        {/* Subject Badge */}
                        {!isLocked && course.subject && (
                          <div className="absolute top-4 left-4">
                            <span className="px-3 py-1 bg-white/90 backdrop-blur-md rounded-full text-[10px] font-bold text-indigo-600 shadow-sm border border-indigo-100/50 uppercase tracking-widest">
                              {course.subject}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="p-8 flex flex-col flex-grow">
                        <div className="flex-grow">
                          <div className="flex items-start justify-between gap-4 mb-3 flex-row-reverse">
                            <h3 
                              className="font-bold text-slate-900 text-xl leading-snug cursor-pointer hover:text-indigo-600 transition-colors text-right"
                              onClick={() => !isLocked && navigate(`/courses/${course.slug || course.id}`)}
                            >
                              {course.title}
                            </h3>
                          </div>
                          
                          <div className="flex items-center gap-3 mb-4 flex-row-reverse">
                            {course.grade && (
                              <div className="flex items-center gap-1.5 text-slate-500">
                                <GraduationCap className="w-4 h-4" />
                                <span className="text-sm font-medium">{course.grade}</span>
                              </div>
                            )}
                          </div>

                          <p className="text-slate-600 text-sm line-clamp-3 mb-6 leading-relaxed text-right">
                            {course.description || "لا يوجد وصف متاح لهذه الدورة. ابدأ التعلم لاكتشاف المحتوى."}
                          </p>

                          {isLocked && missingPrereqs.length > 0 && (
                            <div className="mb-6 p-4 bg-amber-50/50 rounded-2xl border border-amber-100/50 text-right">
                              <p className="text-[10px] font-bold text-amber-600 uppercase tracking-widest mb-2 flex items-center gap-2 flex-row-reverse">
                                <AlertCircle className="w-3 h-3" />
                                المتطلبات السابقة المطلوبة:
                              </p>
                              <div className="space-y-1.5">
                                {missingPrereqs.map((id: string) => (
                                  <div key={id} className="flex items-center gap-2 text-amber-700/70 text-xs flex-row-reverse">
                                    <div className="w-1 h-1 rounded-full bg-amber-300" />
                                    <span className="truncate italic">{courseTitles[id] || 'دورة مطلوبة'}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-6 border-t border-slate-50 flex-row-reverse">
                          {enrollments[course.id] ? (
                            <button 
                              onClick={() => !isLocked && navigate(`/courses/${course.slug || course.id}`)}
                              disabled={isLocked}
                              className={cn(
                                "flex items-center gap-2 font-bold text-sm transition-all py-2 pl-4 rounded-xl flex-row-reverse",
                                isLocked ? "text-slate-400 cursor-not-allowed" : "text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50/50"
                              )}
                            >
                              <Play className="w-4 h-4 fill-current rotate-180" />
                              استكمال التعلم
                            </button>
                          ) : (
                            <button 
                              onClick={() => !isLocked && handleEnroll(course.id)}
                              disabled={enrolling === course.id || isLocked}
                              className={cn(
                                "px-6 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg active:scale-95 flex items-center gap-2 flex-row-reverse",
                                isLocked 
                                  ? "bg-slate-100 text-slate-400 cursor-not-allowed shadow-none" 
                                  : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-indigo-200/50 disabled:opacity-50"
                              )}
                            >
                              {enrolling === course.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <>
                                  <Sparkles className="w-4 h-4" />
                                  سجل الآن
                                </>
                              )}
                            </button>
                          )}
                          <div className={cn(
                            "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                            isLocked ? "bg-slate-50 text-slate-200" : "bg-slate-50 text-slate-400 group-hover:bg-indigo-600 group-hover:text-white"
                          )}>
                             <ChevronRight className="w-5 h-5 rotate-180" />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-300 shadow-sm">
                <div className="w-24 h-24 bg-sky-50 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Book className="w-12 h-12 text-sky-400" />
                </div>
                <h3 className="text-2xl font-bold text-slate-900 mb-2">
                  {onlyEnrolled ? "لم تقم بالتسجيل في أي دورات بعد" : "لا توجد دورات متاحة"}
                </h3>
                <p className="text-slate-500 max-w-md mx-auto mb-8">
                  {onlyEnrolled ? "تصفح مكتبة الدورات لاكتشاف ما يناسبك وبدء رحلة التعلم." : "لم يتم إضافة دورات تدريبية حتى الآن."}
                </p>
                {onlyEnrolled ? (
                  <button onClick={() => navigate('/courses')} className="inline-flex items-center gap-2 bg-sky-600 text-white font-bold py-3 px-8 rounded-xl hover:bg-sky-700 transition-all shadow-lg shadow-sky-200">
                    <Sparkles className="w-5 h-5" />
                    تصفح الدورات
                  </button>
                ) : (
                  isAdminOrTeacher && (
                    <button onClick={() => setIsModalOpen(true)} className="inline-flex items-center gap-2 bg-indigo-600 text-white font-bold py-3 px-8 rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-200">
                      <Plus className="w-5 h-5" />
                      إضافة دورة جديدة
                    </button>
                  )
                )}
              </div>
            )}
          </>
        } />
        
        <Route path="/:courseSlug/*" element={
          <CourseViewer onBack={() => navigate(onlyEnrolled ? '/my-courses' : '/courses')} />
        } />
      </Routes>

      {/* Create Course Modal */}
      <AnimatePresence>
        {isAIGenModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAIGenModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl p-8 border border-slate-200"
            >
              <button 
                onClick={() => setIsAIGenModalOpen(false)}
                className="absolute top-4 right-4 p-2 hover:bg-slate-100 rounded-lg transition-all"
              >
                <X className="w-5 h-5 text-slate-400" />
              </button>
              <AICourseGenerator 
                onSuccess={() => fetchCourses()} 
                onClose={() => setIsAIGenModalOpen(false)}
                availableGrades={availableGrades}
                availableSubjects={availableSubjects}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Create Course Modal */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl p-8 border border-slate-200"
            >
              <div className="flex items-center justify-between mb-6 flex-row-reverse">
                <h3 className="text-xl font-bold text-slate-900">إضافة دورة جديدة</h3>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-all"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              <form onSubmit={handleCreateCourse} className="space-y-4 text-right">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">عنوان الدورة</label>
                  <input
                    type="text"
                    required
                    value={newCourse.title}
                    onChange={(e) => {
                      const title = e.target.value;
                      const slug = title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-');
                      setNewCourse({ ...newCourse, title, slug });
                    }}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-right"
                    placeholder="مثال: مقدمة في الفيزياء"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">المعرف (Slug)</label>
                    <input
                      type="text"
                      required
                      value={newCourse.slug}
                      onChange={(e) => setNewCourse({ ...newCourse, slug: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-left"
                      placeholder="intro-to-physics"
                      dir="ltr"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">رابط الصورة</label>
                    <input
                      type="url"
                      value={newCourse.img_url}
                      onChange={(e) => setNewCourse({ ...newCourse, img_url: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-left"
                      placeholder="https://images.com/course.jpg"
                      dir="ltr"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">الصف</label>
                    <select
                      value={newCourse.grade}
                      onChange={(e) => setNewCourse({ ...newCourse, grade: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                    >
                      <option value="">اختر الصف</option>
                      {availableGrades.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">المادة</label>
                    <select
                      value={newCourse.subject}
                      onChange={(e) => setNewCourse({ ...newCourse, subject: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all"
                    >
                      <option value="">اختر المادة</option>
                      {availableSubjects.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">الوصف</label>
                  <textarea
                    rows={4}
                    value={newCourse.description}
                    onChange={(e) => setNewCourse({ ...newCourse, description: e.target.value })}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all text-right"
                    placeholder="قم بوصف محتوى الدورة وماذا سيتعلم الطلاب..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">المتطلبات السابقة (اختياري)</label>
                  <select
                    multiple
                    value={newCourse.prerequisites}
                    onChange={(e) => {
                      const selectedOptions = Array.from(e.target.selectedOptions, option => option.value);
                      setNewCourse({ ...newCourse, prerequisites: selectedOptions });
                    }}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 transition-all min-h-[100px]"
                  >
                    {courses.map(c => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </select>
                  <p className="text-xs text-slate-500 mt-1">اضغط باستمرار على Ctrl/Cmd لتحديد أكثر من دورة.</p>
                </div>
                <div className="flex gap-3 pt-4 flex-row-reverse">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-2.5 border border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="flex-1 py-2.5 bg-indigo-600 text-white font-semibold rounded-xl hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
                  >
                    {creating ? <Loader2 className="w-5 h-5 animate-spin" /> : 'إنشاء الدورة'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Enroll Courses Dialog */}
      <AnimatePresence>
        {isEnrollDialogOpen && (
          <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsEnrollDialogOpen(false); setSelectedCourseIds(new Set()); }}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="relative w-full md:max-w-lg bg-white rounded-t-3xl md:rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] md:max-h-[85vh]"
            >
              {/* Header */}
              <div className="flex items-center justify-between p-6 border-b border-slate-100 flex-row-reverse shrink-0">
                <h3 className="text-xl font-bold text-slate-900">تسجيل في دورات جديدة</h3>
                <button 
                  onClick={() => { setIsEnrollDialogOpen(false); setSelectedCourseIds(new Set()); }}
                  className="p-2 hover:bg-slate-100 rounded-lg transition-all"
                >
                  <X className="w-5 h-5 text-slate-400" />
                </button>
              </div>

              {/* Grade Selector */}
              <div className="px-6 pt-5 shrink-0">
                <label className="block text-sm font-bold text-slate-600 mb-2 text-right">اختر الصف</label>
                <div className="relative">
                  <select
                    value={enrollDialogGrade}
                    onChange={(e) => setEnrollDialogGrade(e.target.value)}
                    className="appearance-none w-full pl-10 pr-4 py-3 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-700 focus:border-emerald-400 focus:ring-4 focus:ring-emerald-50 outline-none cursor-pointer transition-all text-right"
                  >
                    {dialogAvailableGrades.length === 0 && (
                      <option value="">لا توجد دورات متاحة للتسجيل</option>
                    )}
                    {dialogAvailableGrades.map(g => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>

              {/* Select All / Deselect All */}
              {dialogCourses.length > 0 && (
                <div className="px-6 pt-3 flex items-center justify-between flex-row-reverse shrink-0">
                  <span className="text-xs text-slate-400">{dialogCourses.length} دورة متاحة</span>
                  <button
                    onClick={() => {
                      if (selectedCourseIds.size === dialogCourses.length && dialogCourses.length > 0) {
                        setSelectedCourseIds(new Set());
                      } else {
                        setSelectedCourseIds(new Set(dialogCourses.map(c => c.id)));
                      }
                    }}
                    className="text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-all"
                  >
                    {selectedCourseIds.size === dialogCourses.length && dialogCourses.length > 0
                      ? 'إلغاء تحديد الكل'
                      : 'تحديد الكل'}
                  </button>
                </div>
              )}

              {/* Course List */}
              <div className="flex-1 overflow-y-auto px-6 py-3 space-y-2">
                {dialogLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
                  </div>
                ) : dialogCourses.length === 0 ? (
                  <div className="text-center py-16">
                    <GraduationCap className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500 text-sm">
                      {enrollDialogGrade 
                        ? 'لا توجد دورات متاحة للتسجيل في هذا الصف'
                        : 'اختر صفاً لعرض الدورات المتاحة'}
                    </p>
                  </div>
                ) : (
                  dialogCourses.map(course => {
                    const isSelected = selectedCourseIds.has(course.id);
                    const isLocked = !arePrerequisitesMet(course);
                    return (
                      <label
                        key={course.id}
                        className={cn(
                          "flex items-center gap-3 p-4 rounded-xl border-2 transition-all cursor-pointer flex-row-reverse",
                          isSelected 
                            ? "border-emerald-400 bg-emerald-50/50" 
                            : isLocked
                              ? "border-slate-100 bg-slate-50/50 opacity-60 cursor-not-allowed"
                              : "border-slate-100 bg-white hover:border-emerald-200 hover:bg-emerald-50/30"
                        )}
                      >
                        <div className="flex-1 text-right min-w-0">
                          <p className="font-bold text-slate-800 text-sm truncate">{course.title}</p>
                          <div className="flex items-center gap-2 mt-1 flex-row-reverse">
                            {course.subject && (
                              <span className="text-[10px] font-bold text-indigo-500 bg-indigo-50 px-2 py-0.5 rounded-full uppercase">
                                {course.subject}
                              </span>
                            )}
                            {isLocked && (
                              <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                متطلبات
                              </span>
                            )}
                          </div>
                        </div>
                        <div className={cn(
                          "w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all",
                          isSelected 
                            ? "bg-emerald-500 border-emerald-500" 
                            : isLocked
                              ? "border-slate-200 bg-slate-100"
                              : "border-slate-300 bg-white"
                        )}>
                          {isSelected && (
                            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                        </div>
                        {!isLocked && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => {
                              setSelectedCourseIds(prev => {
                                const next = new Set(prev);
                                if (isSelected) next.delete(course.id);
                                else next.add(course.id);
                                return next;
                              });
                            }}
                            className="sr-only"
                          />
                        )}
                      </label>
                    );
                  })
                )}
              </div>

              {/* Footer */}
              {dialogCourses.length > 0 && (
                <div className="p-6 border-t border-slate-100 flex items-center gap-4 flex-row-reverse shrink-0">
                  <button
                    onClick={handleBulkEnroll}
                    disabled={selectedCourseIds.size === 0 || bulkEnrolling}
                    className="flex-1 py-3 bg-emerald-600 text-white font-bold rounded-xl hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-emerald-100 flex items-center justify-center gap-2"
                  >
                    {bulkEnrolling ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <CheckCircle className="w-5 h-5" />
                    )}
                    {bulkEnrolling ? 'جاري التسجيل...' : `تسجيل (${selectedCourseIds.size})`}
                  </button>
                  <button
                    onClick={() => { setIsEnrollDialogOpen(false); setSelectedCourseIds(new Set()); }}
                    className="px-6 py-3 border-2 border-slate-200 text-slate-600 font-semibold rounded-xl hover:bg-slate-50 transition-all"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
