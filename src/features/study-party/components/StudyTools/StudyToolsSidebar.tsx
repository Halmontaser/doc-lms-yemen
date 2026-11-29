import React, { useState, useEffect } from 'react';
import {
  Clock,
  FileText,
  Headphones,
  MessageSquare,
  BookOpen
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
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
  isSoloMode?: boolean;
  onSendMessage?: (msg: Message) => void;
}

interface TabConfig {
  id: SideTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_TABS: TabConfig[] = [
  { id: 'timer', label: 'المؤقت', icon: Clock },
  { id: 'music', label: 'الهدوء', icon: Headphones },
  { id: 'chat', label: 'الدردشة', icon: MessageSquare },
  { id: 'notes', label: 'ملاحظات', icon: FileText },
  { id: 'formulas', label: 'قوانين', icon: BookOpen },
];

export const StudyToolsSidebar: React.FC<StudyToolsSidebarProps> = ({
  initialSubject = 'physics',
  messages,
  setMessages,
  peers,
  isSoloMode = false,
  onSendMessage
}) => {
  const [sideTab, setSideTab] = useState<SideTab>('timer');

  const tabs = isSoloMode ? ALL_TABS.filter(t => t.id !== 'chat') : ALL_TABS;

  useEffect(() => {
    if (isSoloMode && sideTab === 'chat') {
      setSideTab('timer');
    }
  }, [isSoloMode, sideTab]);

  return (
    <div className="lg:col-span-1 flex flex-col bg-slate-900/60 backdrop-blur-xl rounded-3xl border border-slate-800/80 p-3.5 min-h-0 shadow-2xl h-full">
      {/* Modern Pill Tab Selector */}
      <div
        className={cn(
          "grid gap-1 p-1 bg-slate-950/80 rounded-2xl mb-3 border border-slate-800/80 text-[11px] font-bold",
          isSoloMode ? "grid-cols-4" : "grid-cols-5"
        )}
      >
        {tabs.map(tab => {
          const isActive = sideTab === tab.id;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setSideTab(tab.id)}
              className={cn(
                "py-2 px-1 rounded-xl transition-all flex flex-col items-center justify-center gap-1 cursor-pointer text-center relative",
                isActive
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-950/40"
                  : "text-slate-400 hover:text-white hover:bg-slate-800/40"
              )}
              title={tab.label}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className="text-[10px] truncate leading-none">{tab.label}</span>
              {isActive && (
                <motion.div
                  layoutId="activeSideTabIndicator"
                  className="absolute -bottom-1 w-2 h-1 bg-amber-400 rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content with smooth cross-fade animation */}
      <div className="flex-1 flex flex-col min-h-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={sideTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
            className="flex-1 flex flex-col min-h-0"
          >
            {sideTab === 'timer' && <PomodoroTimer />}
            {sideTab === 'music' && <MusicPlayer />}
            {sideTab === 'chat' && !isSoloMode && (
              <RoomChat
                messages={messages}
                setMessages={setMessages}
                peers={peers}
                onSendMessage={onSendMessage}
              />
            )}
            {sideTab === 'notes' && <StudyNotes />}
            {sideTab === 'formulas' && (
              <FormulaCheatsheet initialSubject={initialSubject} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
