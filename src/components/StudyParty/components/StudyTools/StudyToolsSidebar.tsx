import React, { useState } from 'react';
import { cn } from '../../../../lib/utils';
import { Message, Peer, SideTab, SubjectType } from '../../types';
import { PomodoroTimer } from './PomodoroTimer';
import { StudyNotes } from './StudyNotes';
import { MusicPlayer } from './MusicPlayer';
import { RoomChat } from './RoomChat';
import { FormulaCheatsheet } from './FormulaCheatsheet';

interface StudyToolsSidebarProps {
  initialSubject?: SubjectType;
  messages: Message[];
  setMessages: React.Dispatch<React.SetStateAction<Message[]>>;
  peers: Peer[];
}

export const StudyToolsSidebar: React.FC<StudyToolsSidebarProps> = ({
  initialSubject = 'physics',
  messages,
  setMessages,
  peers
}) => {
  const [sideTab, setSideTab] = useState<SideTab>('timer');

  return (
    <div className="lg:col-span-1 flex flex-col bg-slate-800/30 rounded-3xl border border-slate-800 p-4 min-h-0">
      {/* Tab Selector */}
      <div className="grid grid-cols-5 gap-1 p-1 bg-slate-900/90 rounded-2xl mb-3 text-[11px] font-bold">
        <button
          onClick={() => setSideTab('timer')}
          className={cn(
            "py-1.5 rounded-xl transition-all text-center",
            sideTab === 'timer' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          )}
        >
          المؤقت
        </button>
        <button
          onClick={() => setSideTab('notes')}
          className={cn(
            "py-1.5 rounded-xl transition-all text-center",
            sideTab === 'notes' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          )}
        >
          ملاحظات
        </button>
        <button
          onClick={() => setSideTab('music')}
          className={cn(
            "py-1.5 rounded-xl transition-all text-center",
            sideTab === 'music' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          )}
        >
          موسيقى
        </button>
        <button
          onClick={() => setSideTab('chat')}
          className={cn(
            "py-1.5 rounded-xl transition-all text-center",
            sideTab === 'chat' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          )}
        >
          دردشة
        </button>
        <button
          onClick={() => setSideTab('formulas')}
          className={cn(
            "py-1.5 rounded-xl transition-all text-center",
            sideTab === 'formulas' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
          )}
        >
          قوانين
        </button>
      </div>

      {/* Tab Content */}
      {sideTab === 'timer' && <PomodoroTimer />}
      {sideTab === 'notes' && <StudyNotes />}
      {sideTab === 'music' && <MusicPlayer />}
      {sideTab === 'chat' && (
        <RoomChat
          messages={messages}
          setMessages={setMessages}
          peers={peers}
        />
      )}
      {sideTab === 'formulas' && (
        <FormulaCheatsheet initialSubject={initialSubject} />
      )}
    </div>
  );
};
