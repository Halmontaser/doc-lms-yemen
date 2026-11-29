import React, { useState } from 'react';
import { CheckCircle2, Circle, Plus, Target, Trash2 } from 'lucide-react';
import { cn } from '../../../../lib/utils';
import type { StudyTaskItem } from '../../types';

interface StudyTaskListProps {
  tasks: StudyTaskItem[];
  sessionTitle?: string;
  onAddTask: (text: string, subject?: string) => void;
  onToggleTask: (taskId: string) => void;
  onRemoveTask: (taskId: string) => void;
  onClearCompletedTasks?: () => void;
  variant?: 'lobby' | 'workspace';
}

export const StudyTaskList: React.FC<StudyTaskListProps> = ({
  tasks,
  sessionTitle,
  onAddTask,
  onToggleTask,
  onRemoveTask,
  onClearCompletedTasks,
  variant = 'lobby'
}) => {
  const [newTaskText, setNewTaskText] = useState('');

  const completedCount = tasks.filter(t => t.done).length;
  const progress = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskText.trim()) return;
    onAddTask(newTaskText, sessionTitle);
    setNewTaskText('');
  };

  const isWorkspace = variant === 'workspace';

  return (
    <div className={cn("space-y-4", !isWorkspace && "bg-slate-900/80 backdrop-blur-md p-5 rounded-3xl border border-slate-800")}>
      <div className={cn("flex items-center justify-between gap-2 flex-wrap", isWorkspace && "pb-4 border-b border-slate-800/80")}>
        <div className="flex items-center gap-3">
          {isWorkspace && (
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-300 flex items-center justify-center shrink-0">
              <Target className="w-5 h-5" />
            </div>
          )}
          <div>
            <h3 className={cn("font-black text-white flex items-center gap-2", isWorkspace ? "text-base sm:text-lg" : "text-base")}>
              {!isWorkspace && <Target className="w-4 h-4 text-emerald-400" />}
              <span>{isWorkspace ? 'قائمة مهام الجلسة' : 'خطة مذاكرتك اليوم'}</span>
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {isWorkspace
                ? 'استخدم المؤقت والأصوات الهادئة والمفكرة على الجانب لإنجاز أهدافك بتركيز كامل.'
                : 'حدّد مهامك الآن وتابع إنجازها أثناء جلسات التركيز'}
            </p>
          </div>
        </div>

        {tasks.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-lg">
              {completedCount} / {tasks.length} ({progress}%)
            </span>
            {completedCount > 0 && onClearCompletedTasks && (
              <button
                type="button"
                onClick={onClearCompletedTasks}
                className="text-[11px] text-slate-400 hover:text-rose-300 transition-colors cursor-pointer"
              >
                مسح المنجز
              </button>
            )}
          </div>
        )}
      </div>

      {tasks.length > 0 && (
        <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          type="text"
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
          placeholder={
            sessionTitle
              ? `أضف مهمة في ${sessionTitle} (مثال: حل 5 تمارين)...`
              : 'أضف مهمة مذاكرة جديدة (مثال: مراجعة الوحدة الثانية)...'
          }
          className={cn(
            "flex-1 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none",
            isWorkspace ? "bg-slate-900 focus:border-indigo-500" : "bg-slate-950 focus:border-emerald-500"
          )}
        />
        <button
          type="submit"
          disabled={!newTaskText.trim()}
          className={cn(
            "px-4 py-2.5 disabled:opacity-40 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed shrink-0",
            isWorkspace ? "bg-indigo-600 hover:bg-indigo-500" : "bg-emerald-600 hover:bg-emerald-500"
          )}
        >
          <Plus className="w-4 h-4" />
          <span>إضافة</span>
        </button>
      </form>

      {tasks.length === 0 ? (
        <div className={cn(
          "text-center px-3 rounded-2xl border border-slate-800/70 text-xs text-slate-400",
          isWorkspace ? "p-8 bg-slate-900/50 space-y-1.5" : "py-4 bg-slate-950/60"
        )}>
          {isWorkspace ? (
            <>
              <p className="text-sm font-bold text-slate-300">مساحتك جاهزة للتركيز الهادئ</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                أضف المهام التي تريد إنجازها في هذه الجلسة، ثم اضغط &quot;بدء الجلسة&quot; في مؤقت بومودورو لكسب نقاط الإنجاز تلقائياً.
              </p>
            </>
          ) : (
            <>
              لم تضف مهام لليوم بعد — أضف هدفك الأول أو اضغط على <strong className="text-indigo-300">جلسة تركيز فردية</strong> للبدء فوراً.
            </>
          )}
        </div>
      ) : (
        <div className={cn("space-y-2 overflow-y-auto pr-1", isWorkspace ? "max-h-64" : "max-h-52")}>
          {tasks.map(task => (
            <div
              key={task.id}
              className={cn(
                "flex items-center justify-between gap-3 p-3 rounded-xl border transition-all",
                task.done
                  ? "bg-emerald-500/5 border-emerald-500/20 text-slate-400"
                  : isWorkspace
                    ? "bg-slate-900/70 border-slate-800 text-slate-200 hover:border-slate-700"
                    : "bg-slate-950/80 border-slate-800 text-slate-200"
              )}
            >
              <button
                type="button"
                onClick={() => onToggleTask(task.id)}
                className="flex items-center gap-2.5 flex-1 text-right cursor-pointer min-w-0"
              >
                {task.done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <Circle className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <span className={cn("text-xs font-bold truncate", task.done && "line-through text-slate-500")}>
                  {task.text}
                </span>
              </button>

              <div className="flex items-center gap-2 shrink-0">
                {task.subject && (
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-400 max-w-[110px] truncate">
                    {task.subject}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemoveTask(task.id)}
                  className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                  title="حذف المهمة"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
