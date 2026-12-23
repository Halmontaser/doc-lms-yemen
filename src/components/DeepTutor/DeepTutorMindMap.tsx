import { useState, useEffect, useMemo, useRef } from 'react';
import { Network, MessageSquare, Loader2, RefreshCw, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import type { CourseLessonContext } from './deeptutor-types';
import { aiClient } from '../../services/aiClient';
import { getLessonScopeKey } from './deeptutor-scope';

interface RawMindNode {
  id: string;
  label: string;
  description?: string;
}

interface RawMindEdge {
  from: string;
  to: string;
}

interface LaidMindNode extends RawMindNode {
  x: number;
  y: number;
  depth: number;
  description: string;
}

interface DeepTutorMindMapProps {
  courseData?: CourseLessonContext;
  onAskTutor?: (question: string) => void;
}

const CACHE_PREFIX = 'deeptutor_ai_mindmap_v1_';
const W = 500;
const H = 320;
const MIN_ZOOM = 0.6;
const MAX_ZOOM = 2.6;

function computeLayout(rawNodes: RawMindNode[], rawEdges: RawMindEdge[]): LaidMindNode[] {
  if (!rawNodes.length) return [];
  const ids = new Set(rawNodes.map((n) => n.id));
  const edges = rawEdges.filter((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);

  const incoming = new Set(edges.map((e) => e.to));
  const root = rawNodes.find((n) => !incoming.has(n.id)) || rawNodes[0];

  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (!adj.has(e.from)) adj.set(e.from, []);
    if (!adj.has(e.to)) adj.set(e.to, []);
    adj.get(e.from)!.push(e.to);
    adj.get(e.to)!.push(e.from);
  }

  const depth = new Map<string, number>();
  depth.set(root.id, 0);
  const queue: string[] = [root.id];
  while (queue.length) {
    const cur = queue.shift() as string;
    for (const nb of adj.get(cur) || []) {
      if (!depth.has(nb)) {
        depth.set(nb, (depth.get(cur) || 0) + 1);
        queue.push(nb);
      }
    }
  }
  for (const n of rawNodes) if (!depth.has(n.id)) depth.set(n.id, 1);

  const byDepth = new Map<number, string[]>();
  for (const n of rawNodes) {
    const d = depth.get(n.id) || 0;
    if (!byDepth.has(d)) byDepth.set(d, []);
    byDepth.get(d)!.push(n.id);
  }

  const pos = new Map<string, { x: number; y: number }>();
  pos.set(root.id, { x: W / 2, y: H / 2 });
  for (const [d, list] of Array.from(byDepth.entries())) {
    if (d === 0) continue;
    const ring = Math.min(d, 4);
    const rx = 125 + (ring - 1) * 36;
    const ry = 78 + (ring - 1) * 24;
    list.forEach((id, i) => {
      const angle = (2 * Math.PI * i) / list.length - Math.PI / 2;
      pos.set(id, { x: W / 2 + Math.cos(angle) * rx, y: H / 2 + Math.sin(angle) * ry });
    });
  }

  return rawNodes.map((n) => {
    const neighbours = (adj.get(n.id) || [])
      .map((nid) => rawNodes.find((x) => x.id === nid)?.label || '')
      .filter(Boolean);
    return {
      ...n,
      x: Math.round(pos.get(n.id)?.x ?? W / 2),
      y: Math.round(pos.get(n.id)?.y ?? H / 2),
      depth: depth.get(n.id) || 0,
      description:
        String((n as any).description || '').trim() ||
        (neighbours.length ? 'مفاهيم مرتبطة: ' + neighbours.join(' • ') : 'مفهوم من خريطة الدرس.'),
    };
  });
}

function wrapLabel(label: string): string[] {
  const clean = String(label || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= 14) return [clean];
  const words = clean.split(' ');
  let l1 = '';
  let l2 = '';
  for (const w of words) {
    if ((l1 + ' ' + w).trim().length <= 14) l1 = (l1 + ' ' + w).trim();
    else l2 = (l2 + ' ' + w).trim();
  }
  if (!l1) l1 = clean.slice(0, 14);
  if (!l2) return [l1];
  if (l2.length > 16) l2 = l2.slice(0, 15) + '…';
  return [l1, l2];
}

export function DeepTutorMindMap({ courseData, onAskTutor }: DeepTutorMindMapProps) {
  const lessonTitle = courseData?.lesson_name || 'الدرس التفاعلي';
  const [rawNodes, setRawNodes] = useState<RawMindNode[]>([]);
  const [rawEdges, setRawEdges] = useState<RawMindEdge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);
  const movedRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setCollapsed(new Set());
    setZoom(1);
    setPan({ x: 0, y: 0 });

    const cacheKey = CACHE_PREFIX + getLessonScopeKey(courseData);

    try {
      const cachedRaw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(cacheKey) : null;
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw);
        if (Array.isArray(parsed?.nodes) && parsed.nodes.length) {
          setRawNodes(parsed.nodes);
          setRawEdges(Array.isArray(parsed.edges) ? parsed.edges : []);
          setLoading(false);
          return () => { active = false; };
        }
      }
    } catch { /* ignore cache errors */ }

    const c = courseData as any;
    aiClient
      .generateMindMap({
        topic: lessonTitle,
        context: {
          courseSlug: c?.subject_code,
          unitCode: c?.unit_code,
          lessonCode: c?.lesson_code,
          lessonName: lessonTitle,
          lessonId: c?.id,
        },
      })
      .then((res) => {
        if (!active) return;
        const nodes = Array.isArray((res.data as any)?.nodes) ? (res.data as any).nodes : [];
        const edges = Array.isArray((res.data as any)?.edges) ? (res.data as any).edges : [];
        if (res.ok && nodes.length > 0) {
          setRawNodes(nodes);
          setRawEdges(edges);
          try { sessionStorage.setItem(cacheKey, JSON.stringify({ nodes, edges })); } catch { /* ignore */ }
        } else {
          setError('تعذر توليد الخريطة الذهنية حالياً — حاول مرة أخرى.');
        }
      })
      .catch(() => { if (active) setError('تعذر توليد الخريطة الذهنية حالياً — حاول مرة أخرى.'); })
      .finally(() => { if (active) setLoading(false); });

    return () => { active = false; };
  }, [courseData?.subject_code, courseData?.unit_code, courseData?.lesson_code, lessonTitle, reloadKey]);

  const nodes = useMemo(() => computeLayout(rawNodes, rawEdges), [rawNodes, rawEdges]);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const childrenMap = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const e of rawEdges) {
      const a = nodeById.get(e.from);
      const b = nodeById.get(e.to);
      if (!a || !b || b.depth <= a.depth) continue;
      if (!m.has(a.id)) m.set(a.id, []);
      m.get(a.id)!.push(b.id);
    }
    return m;
  }, [rawEdges, nodeById]);

  const visibleNodes = useMemo(() => {
    if (!nodes.length) return [];
    const root = nodes.find((n) => n.depth === 0) || nodes[0];
    const out: LaidMindNode[] = [];
    const seen = new Set<string>();
    const stack: string[] = [root.id];
    while (stack.length) {
      const id = stack.pop() as string;
      if (seen.has(id)) continue;
      seen.add(id);
      const nd = nodeById.get(id);
      if (nd) out.push(nd);
      if (collapsed.has(id)) continue;
      for (const c of childrenMap.get(id) || []) stack.push(c);
    }
    for (const n of nodes) if (!seen.has(n.id)) out.push(n);
    return out;
  }, [nodes, nodeById, childrenMap, collapsed]);

  const visibleIds = useMemo(() => new Set(visibleNodes.map((n) => n.id)), [visibleNodes]);

  useEffect(() => {
    if (!visibleNodes.length) { setSelectedId(null); return; }
    setSelectedId((prev) => (prev && visibleNodes.some((n) => n.id === prev) ? prev : visibleNodes[0].id));
  }, [visibleNodes]);

  const selectedNode = visibleNodes.find((n) => n.id === selectedId) || visibleNodes[0] || null;

  const neighbourNodes = useMemo(() => {
    if (!selectedNode) return [] as LaidMindNode[];
    const ids = new Set<string>();
    for (const e of rawEdges) {
      if (e.from === selectedNode.id) ids.add(e.to);
      else if (e.to === selectedNode.id) ids.add(e.from);
    }
    return Array.from(ids)
      .map((id) => nodeById.get(id))
      .filter(Boolean) as LaidMindNode[];
  }, [rawEdges, selectedNode, nodeById]);

  // wheel zoom (non-passive listener so the page does not scroll while zooming the map)
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.12 : 0.9;
      setZoom((z) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z * factor)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [loading, nodes.length]);

  const toggleCollapse = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y };
    movedRef.current = false;
    setDragging(true);
    try { (e.currentTarget as any).setPointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) movedRef.current = true;
    if (movedRef.current) setPan({ x: d.panX + dx, y: d.panY + dy });
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = null;
    setDragging(false);
    try { (e.currentTarget as any).releasePointerCapture(e.pointerId); } catch { /* ignore */ }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950/90 rounded-2xl overflow-hidden border border-slate-800/80 p-4 space-y-3 font-sans dir-rtl">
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
              خريطة مولّدة بالذكاء الاصطناعي من محتوى درس{' '}
              <span className="text-purple-300 font-semibold">{lessonTitle}</span>
              {nodes.length > 0 && <span> • {visibleNodes.length}/{nodes.length} مفهوم</span>}
            </p>
          </div>
        </div>
        {nodes.length > 0 && (
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            title="إعادة توليد الخريطة"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-purple-300"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 bg-slate-900/60 rounded-xl border border-slate-800 p-6">
          <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
          <p className="text-xs font-bold text-slate-200">جارٍ توليد الخريطة الذهنية بالذكاء الاصطناعي…</p>
        </div>
      ) : !nodes.length ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 bg-slate-900/60 rounded-xl border border-slate-800 p-6">
          <p className="text-xs font-bold text-slate-200">{error || 'لم تتوفر خريطة ذهنية لهذا الدرس'}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold"
          >
            إعادة المحاولة
          </button>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 min-h-0">
          <div className="md:col-span-2 relative bg-slate-900/60 rounded-xl border border-slate-800 p-4 flex items-center justify-center overflow-hidden">
            <svg
              ref={svgRef}
              className="w-full h-full max-h-[320px] select-none"
              viewBox="0 0 500 320"
              style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              <g transform={'translate(' + pan.x + ' ' + pan.y + ') translate(' + W / 2 + ' ' + H / 2 + ') scale(' + zoom + ') translate(' + -W / 2 + ' ' + -H / 2 + ')'}>
                {rawEdges.map((e, i) => {
                  if (!visibleIds.has(e.from) || !visibleIds.has(e.to)) return null;
                  const a = nodeById.get(e.from);
                  const b = nodeById.get(e.to);
                  if (!a || !b) return null;
                  const active = !!selectedNode && (selectedNode.id === a.id || selectedNode.id === b.id);
                  return (
                    <line
                      key={'line-' + i}
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={active ? '#a855f7' : '#334155'}
                      strokeWidth={active ? '2.5' : '1.5'}
                      strokeDasharray={active ? 'none' : '4'}
                    />
                  );
                })}

                {visibleNodes.map((node) => {
                  const isSelected = selectedNode?.id === node.id;
                  const isCenter = node.depth === 0;
                  const children = childrenMap.get(node.id) || [];
                  const isCollapsed = collapsed.has(node.id);
                  const r = isCenter ? 30 : node.depth === 1 ? 22 : 18;
                  const fontSize = isCenter ? 9 : node.depth === 1 ? 8 : 7.5;
                  const lines = wrapLabel(node.label);

                  return (
                    <g
                      key={node.id}
                      tabIndex={0}
                      role="button"
                      aria-label={node.label}
                      onClick={() => { if (movedRef.current) return; setSelectedId(node.id); }}
                      onKeyDown={(ev) => {
                        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); setSelectedId(node.id); }
                      }}
                      className="cursor-pointer transition-all duration-300 hover:opacity-90 outline-none"
                    >
                      <circle
                        cx={node.x}
                        cy={node.y}
                        r={r}
                        fill={isCenter ? 'url(#centerGrad)' : isSelected ? '#a855f7' : '#1e293b'}
                        stroke={isSelected ? '#c084fc' : '#475569'}
                        strokeWidth={isSelected ? 3 : 1.5}
                      />
                      <text x={node.x} textAnchor="middle" fill="#ffffff" fontSize={fontSize} fontWeight="bold" pointerEvents="none">
                        {lines.map((ln, i) => (
                          <tspan key={i} x={node.x} y={node.y + (i - (lines.length - 1) / 2) * (fontSize + 2) + 3}>
                            {ln}
                          </tspan>
                        ))}
                      </text>
                      {children.length > 0 && (
                        <g
                          onClick={(ev) => { ev.stopPropagation(); toggleCollapse(node.id); }}
                          className="cursor-pointer"
                        >
                          <circle cx={node.x + r * 0.85} cy={node.y - r * 0.85} r={8} fill="#0b1220" stroke="#a855f7" strokeWidth={1} />
                          <text x={node.x + r * 0.85} y={node.y - r * 0.85 + 3} textAnchor="middle" fontSize="8" fill="#d8b4fe" pointerEvents="none">
                            {isCollapsed ? String(children.length) : '−'}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </g>

              <defs>
                <linearGradient id="centerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#8b5cf6" />
                  <stop offset="100%" stopColor="#6366f1" />
                </linearGradient>
              </defs>
            </svg>

            {/* Zoom controls */}
            <div className="absolute bottom-2 left-2 flex items-center gap-1 bg-slate-950/80 border border-slate-800 rounded-xl p-1">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(MIN_ZOOM, +(z - 0.15).toFixed(2)))}
                title="تصغير"
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] text-slate-400 w-9 text-center">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(MAX_ZOOM, +(z + 0.15).toFixed(2)))}
                title="تكبير"
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
                title="إعادة الضبط"
                className="p-1 rounded-lg text-slate-400 hover:text-white"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="absolute bottom-2 right-2 text-[9px] text-slate-500 hidden sm:block">
              🖱 عجلة الفأرة للتكبير · اسحب للتحريك · انقر على مفهوم
            </div>
          </div>

          {selectedNode && (
            <div className="bg-slate-900/80 rounded-xl border border-slate-800 p-4 flex flex-col justify-between space-y-4 backdrop-blur-md">
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 font-bold">
                    {selectedNode.depth === 0 ? 'المحور الرئيسي' : 'مفهوم فرعي'}
                  </span>
                </div>

                <h3 className="text-sm font-extrabold text-white">{selectedNode.label}</h3>

                <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800">
                  {selectedNode.description}
                </p>

                {neighbourNodes.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] text-slate-500 font-bold">مفاهيم مرتبطة — انقر للانتقال:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {neighbourNodes.map((nb) => (
                        <button
                          key={nb.id}
                          type="button"
                          onClick={() => setSelectedId(nb.id)}
                          className="text-[10px] px-2 py-1 rounded-lg bg-slate-950/80 border border-slate-800 text-purple-200 hover:border-purple-500 transition-colors text-right"
                        >
                          {nb.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <button
                  onClick={() => {
                    if (onAskTutor) onAskTutor('اشرح لي مفهوم "' + selectedNode.label + '" وتطبيقاته في درس ' + lessonTitle);
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs transition-all shadow-md flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  اسأل المعلم الذكي عن هذا المفهوم
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
