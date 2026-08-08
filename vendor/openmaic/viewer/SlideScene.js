import { jsx, jsxs } from 'react/jsx-runtime';
import { useRef, useState, useEffect } from 'react';
import { SlideCanvas } from '@openmaic/renderer';
import { getTheme } from './theme.js';

function resolveSrc(src, base) {
    if (!src)
        return src;
    if (src.startsWith('http') || src.startsWith('data:') || src.startsWith('blob:'))
        return src;
    return base ? `${base.replace(/\/$/, '')}/${src}` : src;
}
function SlideScene({ scene, effects, whiteboardOpen, whiteboardElements, darkMode, mediaBaseUrl }) {
    const t = getTheme(darkMode);
    const content = scene.content;
    if (!content?.canvas)
        return null;
    const slide = content.canvas;
    const containerRef = useRef(null);
    const [containerW, setContainerW] = useState(800);
    const [isMobile, setIsMobile] = useState(false);
    const ratio = slide?.viewportRatio || 0.5625;
    useEffect(() => {
        const el = containerRef.current;
        if (!el)
            return;
        const ro = new ResizeObserver(([e]) => {
            if (e?.contentRect.width)
                setContainerW(e.contentRect.width);
        });
        ro.observe(el);
        setContainerW(el.clientWidth || 800);
        return () => ro.disconnect();
    }, []);
    useEffect(() => {
        const check = () => setIsMobile(window.innerWidth < 640);
        check();
        window.addEventListener('resize', check);
        return () => window.removeEventListener('resize', check);
    }, []);
    const renderImage = (el, src) => (jsx("img", { src: resolveSrc(src, mediaBaseUrl), alt: "", style: { width: '100%', height: '100%', objectFit: 'cover' } }));
    const renderVideo = (el) => (jsx("video", { src: resolveSrc(el.src, mediaBaseUrl), controls: true, style: { width: '100%', height: '100%' } }));
    const canvasProps = { renderImage, renderVideo, chrome: false };
    const Wrapper = ({ children }) => {
        const sceneVisual = scene.actions?.find((a) => a.type === 'speech' && a.visualUrl);
        return (jsxs("div", { ref: containerRef, style: {
                width: isMobile ? '100%' : '90%',
                maxWidth: isMobile ? '100%' : 1200,
                aspectRatio: `${1 / ratio}`,
                position: 'relative',
                borderRadius: isMobile ? 0 : t.radii.lg,
                overflow: 'hidden',
                boxShadow: isMobile ? 'none' : t.shadows.md,
                border: darkMode && !isMobile ? `1px solid ${t.colors.border}` : 'none',
            }, children: [children, sceneVisual && (jsxs("div", { style: {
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
                    }, children: [jsx("style", { children: `
              @keyframes cv-slideInLeft {
                from { transform: translateX(-120%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
              }
              @keyframes cv-slowPan {
                0% { transform: scale(1.0); }
                100% { transform: scale(1.1); }
              }
            ` }), jsx("img", { src: resolveSrc(sceneVisual.visualUrl, mediaBaseUrl), alt: sceneVisual.visualCaption, style: {
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                animation: 'cv-slowPan 20s linear infinite alternate'
                            } }), sceneVisual.visualCaption && (jsx("div", { style: {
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
                            }, children: sceneVisual.visualCaption }))] }))] }));
    };
    if (whiteboardOpen && whiteboardElements.length > 0) {
        const wbSlide = { ...slide, elements: whiteboardElements, background: { type: 'solid', color: darkMode ? '#1e293b' : '#ffffff' } };
        return (jsx("div", { style: {
                width: '100%', height: '100%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: t.colors.bg,
            }, children: jsx(Wrapper, { children: jsx(SlideCanvas, { slide: wbSlide, ...canvasProps }) }) }));
    }
    return (jsx("div", { style: {
            width: '100%', height: '100%',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: t.colors.bg,
        }, children: jsx(Wrapper, { children: jsx(SlideCanvas, { slide: slide, ...canvasProps, effects: {
                    spotlight: effects.spotlight ? { elementId: effects.spotlight } : undefined,
                    laser: effects.laser ? { elementId: effects.laser } : undefined,
                } }) }) }));
}

export { SlideScene };
