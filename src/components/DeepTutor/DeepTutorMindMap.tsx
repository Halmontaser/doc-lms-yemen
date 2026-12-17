import { useState, useEffect, useMemo } from 'react';
import { Network, MessageSquare } from 'lucide-react';
import type { CourseLessonContext } from './deeptutor-types';
import { extractKeywordsFromLesson } from './deeptutor-ai';

interface MindNode {
  id: string;
  label: string;
  category: string;
  x: number;
  y: number;
  description: string;
  connections: string[];
}

interface DeepTutorMindMapProps {
  courseData?: CourseLessonContext;
  onAskTutor?: (question: string) => void;
}

function cleanSnippet(raw: string): string {
  return String(raw || '').replace(/<[^>]+>/g, ' ').replace(/```[a-z]*/gi, '').replace(/\s+/g, ' ').trim();
}

export function DeepTutorMindMap({ courseData, onAskTutor }: DeepTutorMindMapProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';

  const nodes = useMemo<MindNode[]>(() => {
    const keywords = extractKeywordsFromLesson(courseData);
    const pages = (courseData?.content_pages || [])
      .map((p) => ({ page: p.page_number, text: cleanSnippet(p.text || '') }))
      .filter((p) => p.text.length > 0);

    const k1 = keywords[0] || 'المفهوم الأساسي';
    const k2 = keywords[1] || 'التحليل والربط';
    const k3 = keywords[2] || 'القواعد والأمثلة';
    const k4 = keywords[3] || 'تمارين الإتقان';

    return [
      {
        id: 'center',
        label: lessonTitle,
        category: 'المحور الرئيسي',
        x: 250,
        y: 160,
        description: pages[0]?.text ? pages[0].text.slice(0, 220) : `المحور الرئيسي لدرس ${lessonTitle} والمفاهيم المتفرعة عنه.`,
        connections: ['node-1', 'node-2', 'node-3', 'node-4']
      },
      {
        id: 'node-1',
        label: k1,
        category: 'مفهوم أول',
        x: 90,
        y: 70,
        description: pages[0]?.text ? pages[0].text.slice(0, 200) : `الفهم الأساسي لمفهوم "${k1}" ضمن درس ${lessonTitle}.`,
        connections: ['center']
      },
      {
        id: 'node-2',
        label: k2,
        category: 'تطبيق وتحليل',
        x: 410,
        y: 70,
        description: pages[1]?.text ? pages[1].text.slice(0, 200) : `ربط "${k2}" بالأمثلة والشروط المنهجية في ${lessonTitle}.`,
        connections: ['center']
      },
      {
        id: 'node-3',
        label: k3,
        category: 'قاعدة أو مثال',
        x: 90,
        y: 250,
        description: pages[2]?.text ? pages[2].text.slice(0, 200) : `القواعد والصيغ المتعلقة بـ "${k3}" في درس ${lessonTitle}.`,
        connections: ['center']
      },
      {
        id: 'node-4',
        label: k4,
        category: 'تقويم وفهم',
        x: 410,
        y: 250,
        description: courseData?.questions?.[0]?.question_text
          ? `نموذج سؤال من الدرس: ${courseData.questions[0].question_text}`
          : `التمارين والتطبيقات العملية لترسيخ "${k4}" في ${lessonTitle}.`,
        connections: ['center']
      }
    ];
  }, [courseData, lessonTitle]);

  const [selectedNode, setSelectedNode] = useState<MindNode>(nodes[0]);

  useEffect(() => {
    setSelectedNode(nodes[0]);
  }, [nodes]);

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-4 font-sans dir-rtl">
      {/* Top Header */}
      <div className="flex items-center justify-between px-2">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Network className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              الخريطة الذهنية وشجرة المفاهيم
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20">
                DeepTutor Map
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">
              تصفح شبكة المفاهيم والروابط التفاعلية لدرس <span className="text-purple-300 font-semibold">{lessonTitle}</span>
            </p>
          </div>
        </div>
      </div>

      {/* SVG Concept Graph Area */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
        <div className="md:col-span-2 relative bg-slate-900/60 rounded-xl border border-slate-800 p-4 flex items-center justify-center overflow-hidden">
          <svg className="w-full h-full max-h-[320px]" viewBox="0 0 500 320">
            {nodes.slice(1).map((n) => (
              <line
                key={`line-${n.id}`}
                x1={nodes[0].x}
                y1={nodes[0].y}
                x2={n.x}
                y2={n.y}
                stroke={selectedNode.id === n.id ? '#a855f7' : '#334155'}
                strokeWidth={selectedNode.id === n.id ? '2.5' : '1.5'}
                strokeDasharray={selectedNode.id === n.id ? 'none' : '4'}
              />
            ))}

            {nodes.map((node) => {
              const isSelected = selectedNode.id === node.id;
              const isCenter = node.id === 'center';

              return (
                <g
                  key={node.id}
                  onClick={() => setSelectedNode(node)}
                  className="cursor-pointer transition-all duration-300 hover:opacity-90"
                >
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isCenter ? 36 : 28}
                    fill={isCenter ? 'url(#centerGrad)' : isSelected ? '#a855f7' : '#1e293b'}
                    stroke={isSelected ? '#c084fc' : '#475569'}
                    strokeWidth={isSelected ? 3 : 1.5}
                    className="transition-all"
                  />
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={isCenter ? '11' : '10'}
                    fontWeight="bold"
                    pointerEvents="none"
                  >
                    {node.label.length > 12 ? node.label.slice(0, 10) + '...' : node.label}
                  </text>
                </g>
              );
            })}

            <defs>
              <linearGradient id="centerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#8b5cf6" />
                <stop offset="100%" stopColor="#6366f1" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        {/* Selected Node Details Card */}
        <div className="bg-slate-900/80 rounded-xl border border-slate-800 p-4 flex flex-col justify-between space-y-4 backdrop-blur-md">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 font-bold">
                {selectedNode.category}
              </span>
            </div>

            <h3 className="text-sm font-extrabold text-white">{selectedNode.label}</h3>

            <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800">
              {selectedNode.description}
            </p>
          </div>

          <div className="space-y-2">
            <button
              onClick={() => {
                if (onAskTutor) onAskTutor(`اشرح لي مفهوم "${selectedNode.label}" وتطبيقاته في درس ${lessonTitle}`);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              اسأل المعلم الذكي عن هذا المفهوم
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
