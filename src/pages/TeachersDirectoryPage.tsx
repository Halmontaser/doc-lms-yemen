import React from 'react';
import { TeachersList } from '../components/TeachersDirectory/TeachersList';

/**
 * TeachersDirectoryPage
 * Full-page route view for the LMS Yemen Certified Teachers Directory.
 * Wraps the Design System adapted TeachersList component.
 */
export const TeachersDirectoryPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-6 px-3 sm:px-6">
      <TeachersList />
    </div>
  );
};

export default TeachersDirectoryPage;
