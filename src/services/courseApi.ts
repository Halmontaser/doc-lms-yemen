import { supabase } from '../lib/supabase';

/**
 * Fetches a course from Supabase and transforms it into the legacy local JSON structure
 * so that CourseViewerPage/CourseSidebar/LessonActivityViewer can consume it transparently.
 */
export async function fetchCourseFromSupabase(courseSlug: string) {
  // 1. Fetch course
  const { data: c, error: cErr } = await supabase
    .from('courses')
    .select('*')
    .eq('slug', courseSlug)
    .single();

  if (cErr || !c) {
    throw new Error('Course not found');
  }

  // 2. Identify the Master Code to find all siblings (acting as subcourses)
  const masterCode = c.metadata?.parent_subject_code || c.metadata?.subject_code || c.slug;

  // 3. Fetch all courses that belong to this Master Code
  const { data: relatedCourses, error: relErr } = await supabase
    .from('courses')
    .select('*')
    .or(`slug.eq.${masterCode},metadata->>parent_subject_code.eq.${masterCode}`)
    .order('slug');

  if (relErr || !relatedCourses) {
    throw new Error('Failed to fetch related courses');
  }

  // 4. Fetch all modules and lessons for all related courses
  const courseIds = relatedCourses.map(rc => rc.id);
  const { data: allMods, error: modErr } = await supabase
    .from('modules')
    .select('*, lessons(*)')
    .in('course_id', courseIds)
    .order('order_index');

  const modulesList = allMods || [];

  // Group modules into their respective courses
  const scs = relatedCourses.map(rc => ({
    id: rc.id,
    slug: rc.slug,
    title: rc.title,
    metadata: rc.metadata,
    modules: modulesList.filter(m => m.course_id === rc.id)
  }));

  // 5. Format into legacy JSON structure
  const formattedSubcourses = scs.map(sc => ({
    filename: sc.slug || sc.id,
    subject: sc.title || c.subject,
    subject_code: sc.metadata?.subject_code || sc.slug
  }));

  const firstSubcourse = scs?.[0];
  const legacySubjectCode = c.metadata?.parent_subject_code || c.metadata?.subject_code || c.slug;
  
  const units = firstSubcourse ? (firstSubcourse.modules || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((m: any) => {
    const rawUnitCode = (m.slug || m.unit_code || '').split('_').pop() || '';
    return {
      id: m.id,
      unit_name: m.title || m.unit_name,
      unit_code: rawUnitCode,
      icon: m.icon || m.metadata?.icon,
      lessons: (m.lessons || []).sort((a: any, b: any) => (a.order_index ?? 0) - (b.order_index ?? 0)).map((l: any) => {
        const rawLessonCode = (l.slug || l.lesson_code || '').split('_').pop() || '';
        return {
          id: l.id,
          lesson_name: l.title || l.lesson_name,
          lesson_code: rawLessonCode,
          subject_code: legacySubjectCode,
          unit_code: rawUnitCode,
          start_page: l.start_page || l.metadata?.start_page || 1,
          end_page: l.end_page || l.metadata?.end_page || 5,
      youtube_resources: l.metadata?.youtube_resources || l.metadata?.videos || [],
      html_file_enabled: l.metadata?.html_file_enabled || !!l.html_url,
      html_view_enabled: l.metadata?.html_view_enabled || !!l.html_url,
      lesson_html: l.html_url || l.metadata?.lesson_html || '',
      htmlfolder: c.metadata?.htmlfolder || legacySubjectCode,
      classrooms: l.classrooms || l.metadata?.activity_data?.classrooms || l.metadata?.classrooms || [],
      classroomsid: l.metadata?.activity_data?.classroomsid || l.metadata?.classroomsid || l.classroomsid || [],
      content_pages: l.metadata?.content_pages || [],
      flashcards: l.metadata?.flashcards || [],
      edu_games: l.metadata?.edu_games || [],
      simulation: l.metadata?.simulation || null,
      practices: l.metadata?.practices || [],
      questions: l.metadata?.questions || [],
      test: l.metadata?.test || null,
      generated_video: l.metadata?.generated_video || null,
      slides: l.metadata?.slides || [],
      challenges: l.metadata?.challenges || [],
        };
      })
    };
  }) : [];

  return {
    id: c.id,
    title: c.title,
    subject: c.subject,
    subject_code: legacySubjectCode,
    slug: c.slug,
    sub_courses: formattedSubcourses,
    units: units,
    raw_subcourses: scs // Keep the raw data for subcourse switching if needed
  };
}
