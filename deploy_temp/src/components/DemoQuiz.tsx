import React from 'react';
import { QuizViewer } from './QuizViewer';

export const DemoQuiz: React.FC = () => {
  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-4">Demo Quiz Preview</h2>
      <p className="text-slate-500 mb-8">This demo renders all the question types offline to verify rendering and styling.</p>
      <QuizViewer targetId="demo" targetType="demo" />
    </div>
  );
};
