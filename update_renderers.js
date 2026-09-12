import fs from 'fs';

const filePath = 'src/components/ActivityRenderers.tsx';
const content = fs.readFileSync(filePath, 'utf8');
const lines = content.split('\n');

// We want to replace lines 41 to 518 (PrintedPagesViewer)
const newPrinted = `// ??? Enhanced Printed Pages Viewer ????????????????????????????????
export function PrintedPagesViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const url = generatePrintedPagesUrl(data, customBuckets?.pages || customBuckets?.images);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  if (!url) {
    return <EmptyState icon={BookOpen} message="لا توجد صفحات ممسوحة لهذا الدرس" color="text-slate-400" />;
  }

  return (
    <div
      ref={containerRef}
      className={\`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative border border-white/10 shadow-2xl transition-all select-none \${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[600px]'}\`}
      dir="rtl"
    >
      <div className="absolute top-4 right-4 z-30 bg-slate-900/90 px-3 py-1.5 rounded-xl text-slate-200 font-bold text-xs border border-white/10 flex items-center gap-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <BookOpen size={14} className="text-emerald-400" />
          <span>الكتاب التفاعلي</span>
        </div>
        <div className="border-r border-white/10 pr-2 mr-1">
          <button
            onClick={toggleFullscreen}
            className="p-1 bg-slate-950 hover:bg-slate-800 rounded border border-white/10 transition-colors text-cyan-400 hover:text-cyan-300"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
      <iframe
        src={url}
        className="w-full h-full border-none absolute inset-0"
        title="Printed Pages Reader"
        allowFullScreen
      />
    </div>
  );
}`;

// We want to replace lines 1330 to 1435 (ClassroomViewer)
const newClassroom = `// ??? Classroom Viewer ?????????????????????????????????????????????
export function ClassroomViewer({ data, customBuckets = {} }: { data: any; customBuckets?: Record<string, string> }) {
  const [selectedVersionIdx, setSelectedVersionIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const list = data.classrooms || data.classroomsid || (data.classroom_id ? [data.classroom_id] : []);
  const activeItem = list[selectedVersionIdx] || list[0];
  const id = activeItem ? (typeof activeItem === 'string' ? activeItem : (activeItem?.classroom_id || activeItem?.id)) : null;
  const pagesBase = customBuckets.classrooms || customBuckets.classroom || CLOUDFLARE_PAGES_BASE || 'https://courseviewer.lms-yemen.com';
  const url = generateCloudflareClassroomUrl(activeItem || id, data, pagesBase);

  if (!url) return <EmptyState icon={Users} message="لا توجد أنشطة فصل تفاعلية لهذا الدرس" color="text-slate-400" />;

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  return (
    <div
      ref={containerRef}
      className={\`w-full flex flex-col bg-slate-950 rounded-2xl overflow-hidden relative shadow-2xl transition-all select-none \${isFullscreen ? 'fixed inset-0 z-[200] rounded-none' : 'h-full min-h-[600px]'}\`}
      dir="rtl"
    >
      <div className="absolute top-4 right-4 z-30 bg-slate-900/90 px-4 py-2 rounded-2xl text-slate-200 font-bold text-sm border border-white/10 flex items-center gap-3 shadow-lg backdrop-blur-md">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-emerald-400" />
          <span>غرفة صفية افتراضية</span>
        </div>
        {list.length > 1 && (
          <div className="flex items-center gap-1.5 border-r border-white/10 pr-3 mr-1">
            <span className="text-xs text-slate-400 font-normal">الإصدار:</span>
            {list.map((_item: any, idx: number) => {
              const isSelected = selectedVersionIdx === idx;
              return (
                <button key={idx} onClick={() => setSelectedVersionIdx(idx)} className={\`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border \${isSelected ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-black' : 'bg-slate-800/80 border-white/5 text-slate-400 hover:text-white'}\`}>
                  v{idx + 1}
                </button>
              );
            })}
          </div>
        )}
        <div className="border-r border-white/10 pr-2 mr-1">
          <button
            onClick={toggleFullscreen}
            className="p-1 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-white"
            title={isFullscreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
      <iframe
        key={id || url}
        src={url}
        title="OpenMAIC Classroom Player"
        className="w-full h-full border-none absolute inset-0"
        allow="autoplay; encrypted-media; fullscreen; microphone; camera"
        allowFullScreen
      />
    </div>
  );
}`;

// Reconstruct file: 
// 1. Array up to PrintedPages (lines 0 to 39)
// 2. newPrinted
// 3. Array after PrintedPages up to Classroom (lines 518 to 1328)
// 4. newClassroom
// 5. Array after Classroom (lines 1435 to end)

// Using exactly line indices based on 0-index.
// PrintedPagesViewer is lines 41 to 518 (index 40 to 517).
// ClassroomViewer is lines 1330 to 1435 (index 1329 to 1434).

const beforePrinted = lines.slice(0, 40).join('\n');
const between = lines.slice(518, 1329).join('\n');
const afterClassroom = lines.slice(1435).join('\n');

const newContent = [beforePrinted, newPrinted, between, newClassroom, afterClassroom].join('\n');

// Also remove ClassroomIframeViewer import
const finalContent = newContent.replace(/import \{ ClassroomIframeViewer \} from '\.\/ClassroomIframeViewer';\r?\n?/g, '');

fs.writeFileSync(filePath, finalContent, 'utf8');
console.log('Replaced by line number successfully');
