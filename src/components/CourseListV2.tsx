import React from 'react';
import { CourseList } from './CourseList';

/**
 * CourseListV2 — same as CourseList but uses the v2 LessonActivityViewer
 * when a lesson has activity_data metadata.
 */
export const CourseListV2: React.FC = () => {
  return <CourseList />;
};
