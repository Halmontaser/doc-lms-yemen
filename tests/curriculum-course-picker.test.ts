import { test } from 'node:test';
import assert from 'node:assert';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CurriculumCoursePicker } from '../src/components/TeacherDashboard/CurriculumCoursePicker.js';
import { CourseData } from '../src/components/CourseCard.js';
import { TeacherProfile } from '../src/services/teacherService.js';

const mockCourses: CourseData[] = [
  {
    subject_code: 'ph10p1',
    filename: 'ph10p1',
    title: 'فيزياء الصف الأول الثانوي - الجزء الأول',
    grade: 10,
    subject: 'الفيزياء',
    cover_image_url: null
  },
  {
    subject_code: 'ph11p1',
    filename: 'ph11p1',
    title: 'فيزياء الصف الثاني الثانوي - الجزء الأول',
    grade: 11,
    subject: 'الفيزياء',
    cover_image_url: null
  },
  {
    subject_code: 'mth10p1',
    filename: 'mth10p1',
    title: 'رياضيات الصف الأول الثانوي',
    grade: 10,
    subject: 'الرياضيات',
    cover_image_url: null
  },
  {
    subject_code: 'sci7p1',
    filename: 'sci7p1',
    title: 'علوم الصف السابع الأساسي',
    grade: 7,
    subject: 'العلوم',
    cover_image_url: null
  }
];

const mockPhysicsTeacher: TeacherProfile = {
  id: 'teacher-1',
  user_id: 'user-1',
  full_name: 'أحمد صالح',
  specialization: 'الفيزياء',
  stage_tier: 'secondary',
  grades_taught: ['10', '11', '12'],
  school_name: 'ثانوية جمال عبد الناصر للمتفوقين',
  governorate: 'صنعاء',
  bio: 'معلم مادة الفيزياء للمرحلة الثانوية',
  whatsapp_number: '777000000',
  slug: 'ahmed-physics',
  created_at: new Date().toISOString()
};

test('UI: CurriculumCoursePicker defaults to assigned courses for specialized teacher', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CurriculumCoursePicker, {
      courses: mockCourses,
      selectedCourseSlug: 'ph10p1',
      onSelectCourse: () => {},
      teacherProfile: mockPhysicsTeacher,
      label: 'المقرر الدراسي المنهاجي:'
    })
  );

  assert.ok(markup.includes('المقرر الدراسي المنهاجي:'), 'Should render the custom label');
  assert.ok(markup.includes('مقرراتي'), 'Should render the teacher setting filter button');
  assert.ok(markup.includes('كافة المناهج'), 'Should render toggle for all curriculum courses');
  assert.ok(markup.includes('فيزياء الصف الأول الثانوي'), 'Should display active course in dropdown');
});

test('UI: CurriculumCoursePicker handles teacher with no profile gracefully', () => {
  const markup = renderToStaticMarkup(
    React.createElement(CurriculumCoursePicker, {
      courses: mockCourses,
      selectedCourseSlug: '',
      onSelectCourse: () => {},
      teacherProfile: null,
      label: 'اختر المقرر:'
    })
  );

  assert.ok(markup.includes('اختر المقرر:'), 'Should render custom label');
  assert.ok(markup.includes('aria-haspopup="listbox"'), 'Should render SearchableDropdown for course selection');
});
