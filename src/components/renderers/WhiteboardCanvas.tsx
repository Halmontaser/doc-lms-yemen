import React, { useRef, useEffect } from 'react';

// ─── Whiteboard Canvas ────────────────────────────────────────────
export function WhiteboardCanvas({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    c.width = window.innerWidth;
    c.height = window.innerHeight;
    ctx.lineCap = 'round';
    let drawing = false;

    const start = () => { drawing = true; ctx.beginPath(); };
    const draw = (e: MouseEvent) => {
      if (!drawing) return;
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 4;
      ctx.lineTo(e.clientX, e.clientY);
      ctx.stroke();
    };
    const stop = () => { drawing = false; };

    c.addEventListener('mousedown', start);
    c.addEventListener('mousemove', draw);
    c.addEventListener('mouseup', stop);

    return () => {
      c.removeEventListener('mousedown', start);
      c.removeEventListener('mousemove', draw);
      c.removeEventListener('mouseup', stop);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[150]">
      <canvas ref={ref} className="absolute inset-0 cursor-crosshair bg-black/50 backdrop-blur-sm" />
      <button onClick={onClose} className="absolute top-4 right-4 z-10 bg-red-500 hover:bg-red-600 text-white px-5 py-2.5 rounded-2xl text-xs font-bold shadow-xl border border-white/20">
        إغلاق السبورة
      </button>
    </div>
  );
}
