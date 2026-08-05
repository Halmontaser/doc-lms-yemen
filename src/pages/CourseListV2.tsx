import React from 'react';
import { Routes, Route, useNavigate } from 'react-router-dom';
import { CourseList } from '../components/CourseList';
import { CourseViewer } from '../components/CourseViewer';

/**
 * CourseListV2 — reuses the existing CourseList and CourseViewer.
 * When the viewer detects activity_data on a lesson, it renders
 * the LessonActivityViewer automatically.
 */
export const CourseListV2: React.FC = () => {
  const navigate = useNavigate();

  return (
    <Routes>
      <Route path="/" element={<CourseList />} />
      <Route path="/:courseSlug/*" element={
        <CourseViewer onBack={() => navigate('/courses-v2')} />
      } />
    </Routes>
  );
};
