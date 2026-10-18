import React from 'react';
import { TeachersList } from '../components/TeachersDirectory/TeachersList';

/**
 * TeachersDirectoryPage
 * Full-page route view for the LMS Yemen Certified Teachers Directory.
 * Wraps the Design System adapted TeachersList component.
 */
export const TeachersDirectoryPage: React.FC = () => {
  return <TeachersList />;
};

export default TeachersDirectoryPage;
