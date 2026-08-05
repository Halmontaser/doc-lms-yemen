import React from 'react';
import { CourseListPage } from '@courseviewer/pages/CourseListPage';
import { CourseViewerPage } from '@courseviewer/pages/CourseViewerPage';
import { useNavigate, useSearchParams } from 'react-router-dom';

export const CourseListV2: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const courseUrl = searchParams.get('url');

  // If ?url= param exists, show the course viewer
  if (courseUrl) {
    return <CourseViewerPage />;
  }

  // Otherwise show the course list
  return (
    <CourseListPage 
      onSelectCourse={(courseUrl) => {
        navigate(`/courses-v2?url=${encodeURIComponent(courseUrl)}`);
      }} 
    />
  );
};
