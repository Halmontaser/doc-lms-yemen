'use client';

import { useRef, useState, useEffect } from 'react';
import { SlideCanvas } from '../renderer/index';
import type { Scene, SlideContent } from '../dsl/index';
import type { Action } from './action-types';
import { getTheme } from './theme';

interface SlideSceneProps {
  scene: Scene<Action>;
  effects: { spotlight?: string; laser?: string };
  whiteboardOpen: boolean;
  whiteboardElements: unknown[];
  darkMode: boolean;
  mediaBaseUrl?: string;
  activeVisual?: { visualUrl: string; visualCaption?: string };
}

function resolveSrc(src: string | undefined, base?: string): string | undefined {
  if (!src) return src;
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:') || src.startsWith('blob:') || src.startsWith('/')) {
    return src;
  }
  return base ? `${base.replace(/\/$/, '')}/${src.replace(/^\//, '')}` : src;
}

export function SlideScene({ scene, effects, whiteboardOpen, whiteboardElements, darkMode, mediaBaseUrl, activeVisual }: SlideSceneProps) {
  const t = getTheme(darkMode);
  const content = scene.content as SlideContent;

  const stageOuterRef = useRef<HTMLDivElement>(null);
  const [stageSize, setStageSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const el = stageOuterRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    };
    measure();
    const ro = new ResizeObserver(([e]) => {
      const w = Math.floor(e?.contentRect.width || el.clientWidth);
      const h = Math.floor(e?.contentRect.height || el.clientHeight);
      if (w > 0 && h > 0) {
        setStageSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [scene.id, whiteboardOpen]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 640 || window.innerHeight <= 520);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  if (!content?.canvas) return null;

  const slide = content.canvas;
  const ratio = slide?.viewportRatio || 0.5625;
  const stageAspect = 1 / ratio;
  const hasMeasuredStage = stageSize.w > 0 && stageSize.h > 0;
  const fittedW = hasMeasuredStage
    ? Math.max(120, Math.floor(Math.min(stageSize.w, stageSize.h * stageAspect, isMobile ? Infinity : 1200)))
    : undefined;
  const fittedH = fittedW ? Math.max(80, Math.floor(fittedW / stageAspect)) : undefined;

  const renderImage = (el: any, src: string) => (
    <img src={resolveSrc(src, mediaBaseUrl)} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
  );
  const renderVideo = (el: any) => (
    <video src={resolveSrc(el.src, mediaBaseUrl)} controls style={{ width: '100%', height: '100%' }} />
  );
  const canvasProps = { renderImage, renderVideo, chrome: false as const };

  const activeSlide =
    whiteboardOpen && whiteboardElements.length > 0
      ? { ...slide, elements: whiteboardElements as any[], background: { type: 'solid' as const, color: darkMode ? '#1e293b' : '#ffffff' } }
      : slide;

  return (
    <div
      ref={stageOuterRef}
      style={{
        width: '100%',
        height: '100%',
        minWidth: 0,
        minHeight: 0,
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: t.colors.bg,
      }}
    >
      <div
        data-testid="openmaic-slide-stage"
        style={{
          width: fittedW ?? (isMobile ? '100%' : '90%'),
          height: fittedH ?? 'auto',
          maxWidth: '100%',
          maxHeight: '100%',
          aspectRatio: `${stageAspect}`,
          position: 'relative',
          borderRadius: isMobile ? 0 : t.radii.lg,
          overflow: 'hidden',
          boxShadow: isMobile ? 'none' : t.shadows.md,
          border: darkMode && !isMobile ? `1px solid ${t.colors.border}` : 'none',
        }}
      >
        <SlideCanvas
          slide={activeSlide}
          {...canvasProps}
          effects={
            whiteboardOpen && whiteboardElements.length > 0
              ? undefined
              : {
                  spotlight: effects.spotlight ? { elementId: effects.spotlight } : undefined,
                  laser: effects.laser ? { elementId: effects.laser } : undefined,
                }
          }
        />

        {/* Cinematic Visual Overlay (Picture-in-Picture) */}
        {activeVisual && (
          <div style={{
            position: 'absolute',
            top: '25%',
            left: '6%',
            width: '40%',
            aspectRatio: '16/9',
            zIndex: 40,
            background: darkMode ? '#222' : '#fff',
            borderRadius: 12,
            overflow: 'hidden',
            boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
            border: darkMode ? '1px solid rgba(255,255,255,0.1)' : '3px solid #fff',
            animation: 'cv-slideInLeft 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
          }}>
            <style>{`
              @keyframes cv-slideInLeft {
                from { transform: translateX(-120%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
              }
              @keyframes cv-slowPan {
                0% { transform: scale(1.0); }
                100% { transform: scale(1.1); }
              }
            `}</style>
            <img
              src={resolveSrc(activeVisual.visualUrl, mediaBaseUrl)}
              alt={activeVisual.visualCaption}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                animation: 'cv-slowPan 20s linear infinite alternate'
              }}
            />
            {activeVisual.visualCaption && (
              <div style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                right: 0,
                background: 'linear-gradient(transparent, rgba(0,0,0,0.8))',
                color: '#fff',
                padding: '16px 8px 8px 8px',
                fontSize: isMobile ? 10 : 13,
                fontWeight: 500,
                textAlign: 'center',
                textShadow: '0 1px 2px rgba(0,0,0,0.8)'
              }}>
                {activeVisual.visualCaption}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
