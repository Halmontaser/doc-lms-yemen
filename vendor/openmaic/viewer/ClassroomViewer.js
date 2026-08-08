import { jsxs, Fragment, jsx } from 'react/jsx-runtime';
import { useState, useEffect, useRef, useCallback } from 'react';
import { SceneRenderer } from './SceneRenderer.js';
import { NavSidebar } from './NavSidebar.js';
import { PlaybackBar } from './PlaybackBar.js';
import { StyleInjector } from './StyleInjector.js';
import { isRtl } from './utils.js';
import { getTheme } from './theme.js';

/** Est read time: ~150 chars/second for Arabic, ~200 for English */
function speechDuration(text) {
    const ar = /[\u0600-\u06FF]/.test(text);
    return Math.max(2000, (text.length / (ar ? 100 : 150)) * 1000);
}
function ClassroomViewer({ data: inputData, zipUrl, zipBlob, classroomUrl, mediaBaseUrl, dialog = false, onClose, darkMode = false, startScene = 0, className, onProgress, onComplete, embed = false }) {
    const [data, setData] = useState(inputData ?? null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const t = getTheme(darkMode);
    const effectiveMediaBase = mediaBaseUrl ?? (classroomUrl ? `${classroomUrl.replace(/\/$/, '')}/` : undefined);
    // ── Data loading (preserved exactly) ──
    // classroomUrl fetch
    useEffect(() => {
        if (inputData || zipUrl || zipBlob)
            return;
        if (!classroomUrl)
            return;
        setLoading(true);
        fetch(`${classroomUrl.replace(/\/$/, '')}/classroom.json`)
            .then(r => { if (!r.ok)
            throw new Error(`HTTP ${r.status}`); return r.json(); })
            .then(d => setData(d))
            .catch(err => setError(err.message))
            .finally(() => setLoading(false));
    }, [classroomUrl, inputData, zipUrl, zipBlob]);
    // ZIP fetch
    useEffect(() => {
        if (inputData) {
            setData(inputData);
            return;
        }
        if (!zipUrl && !zipBlob)
            return;
        setLoading(true);
        const src = zipBlob ? zipBlob : fetch(zipUrl).then(r => r.blob());
        Promise.resolve(src).then(blob => import('./_virtual/index.js').then(function (n) { return n.i; }).then(({ default: JSZip }) => JSZip.loadAsync(blob))).then(async (zip) => {
            const jf = zip.file(/classroom\.json$/i)[0];
            if (!jf)
                throw new Error('No classroom.json in ZIP');
            const d = JSON.parse(await jf.async('string'));
            // Extract media as blob URLs
            const mediaUrls = new Map();
            const mediaFiles = zip.file(/\.(png|jpg|jpeg|gif|webp|svg|mp3|wav|ogg|mp4|webm)$/i);
            for (const file of mediaFiles) {
                const blob = await file.async('blob');
                mediaUrls.set(file.name.split('/').pop(), URL.createObjectURL(blob));
            }
            d.scenes?.forEach(s => {
                if (s.type === 'slide' && s.content?.canvas?.elements) {
                    s.content.canvas.elements.forEach((el) => {
                        if (el.type === 'image' && el.src) {
                            const filename = el.src.split('/').pop();
                            if (mediaUrls.has(filename))
                                el.src = mediaUrls.get(filename);
                            else if (effectiveMediaBase && !/^(http|data:|blob:)/.test(el.src))
                                el.src = `${effectiveMediaBase.replace(/\/$/, '')}/${el.src.replace(/^\//, '')}`;
                        }
                        if (el.type === 'video' && el.src) {
                            const filename = el.src.split('/').pop();
                            if (mediaUrls.has(filename))
                                el.src = mediaUrls.get(filename);
                            else if (effectiveMediaBase && !el.src.startsWith('http'))
                                el.src = `${effectiveMediaBase.replace(/\/$/, '')}/${el.src.replace(/^\//, '')}`;
                        }
                    });
                }
                s.actions?.forEach((a) => {
                    if (a.type === 'speech') {
                        if (a.audioUrl) {
                            const filename = a.audioUrl.split('/').pop();
                            if (mediaUrls.has(filename))
                                a.audioUrl = mediaUrls.get(filename);
                            else if (effectiveMediaBase && !a.audioUrl.startsWith('http'))
                                a.audioUrl = `${effectiveMediaBase.replace(/\/$/, '')}/${a.audioUrl.replace(/^\//, '')}`;
                        }
                        if (a.visualUrl) {
                            const filename = a.visualUrl.split('/').pop();
                            if (mediaUrls.has(filename))
                                a.visualUrl = mediaUrls.get(filename);
                            else if (effectiveMediaBase && !a.visualUrl.startsWith('http'))
                                a.visualUrl = `${effectiveMediaBase.replace(/\/$/, '')}/${a.visualUrl.replace(/^\//, '')}`;
                        }
                    }
                });
            });
            setData(d);
        }).catch(err => setError(err.message)).finally(() => setLoading(false));
    }, [inputData, zipUrl, zipBlob, effectiveMediaBase]);
    // ── Playback state ──
    const [sceneIdx, setSceneIdx] = useState(startScene);
    const [playing, setPlaying] = useState(false);
    const [actionIdx, setActionIdx] = useState(0);
    const [speechText, setSpeechText] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' ? (window.innerWidth >= 1024 && !embed) : !embed);
    const [wbOpen, setWbOpen] = useState(false);
    const [wbElements, setWbElements] = useState([]);
    const [effects, setEffects] = useState({});
    const timerRef = useRef(null);
    const audioRef = useRef(null);
    const playingRef = useRef(false);
    const containerRef = useRef(null);
    useEffect(() => { if (data)
        setSceneIdx(Math.min(startScene, data.scenes.length - 1)); }, [data]);
    useEffect(() => {
        if (data && onProgress) {
            onProgress(sceneIdx, actionIdx);
        }
    }, [sceneIdx, actionIdx, data, onProgress]);
    const rtl = isRtl(data?.stage?.languageDirective);
    const scene = data?.scenes[sceneIdx];
    const actions = (scene?.actions ?? []);
    const clearTimers = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current = null;
        }
        if (typeof window !== 'undefined' && window.speechSynthesis) {
            window.speechSynthesis.cancel();
        }
    };
    const stopAll = useCallback(() => {
        playingRef.current = false;
        setPlaying(false);
        clearTimers();
        setSpeechText(null);
        setEffects({});
    }, []);
    // ── Execute single action (preserved exactly) ──
    const runAction = useCallback((action, done) => {
        switch (action.type) {
            case 'speech': {
                const sa = action;
                setSpeechText(sa.text);
                const ms = speechDuration(sa.text);
                const audioSrc = sa.audioUrl && !sa.audioUrl.startsWith('http') && !sa.audioUrl.startsWith('data:')
                    ? (effectiveMediaBase ? `${effectiveMediaBase.replace(/\/$/, '')}/${sa.audioUrl.replace(/^\//, '')}` : sa.audioUrl)
                    : sa.audioUrl;
                const fallbackTTS = () => {
                    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                        const utterance = new SpeechSynthesisUtterance(sa.text);
                        const isArabic = /[\u0600-\u06FF]/.test(sa.text);
                        utterance.lang = isArabic ? 'ar-SA' : 'en-US';
                        utterance.onend = () => { setSpeechText(null); done(); };
                        utterance.onerror = () => {
                            timerRef.current = setTimeout(() => { setSpeechText(null); done(); }, ms);
                        };
                        window.speechSynthesis.speak(utterance);
                    }
                    else {
                        timerRef.current = setTimeout(() => { setSpeechText(null); done(); }, ms);
                    }
                };
                if (audioSrc) {
                    const a = new Audio(audioSrc);
                    audioRef.current = a;
                    a.onended = () => { setSpeechText(null); done(); };
                    a.onerror = () => fallbackTTS();
                    a.play().catch(() => fallbackTTS());
                }
                else {
                    fallbackTTS();
                }
                break;
            }
            case 'spotlight':
                setEffects(e => ({ ...e, spotlight: action.elementId }));
                timerRef.current = setTimeout(() => { setEffects(e => ({ ...e, spotlight: undefined })); done(); }, 3000);
                break;
            case 'laser':
                setEffects(e => ({ ...e, laser: action.elementId }));
                timerRef.current = setTimeout(() => { setEffects(e => ({ ...e, laser: undefined })); done(); }, 2000);
                break;
            case 'wb_open':
                setWbOpen(true);
                timerRef.current = setTimeout(done, 500);
                break;
            case 'wb_close':
                setWbOpen(false);
                setWbElements([]);
                timerRef.current = setTimeout(done, 500);
                break;
            case 'wb_clear':
                setWbElements([]);
                timerRef.current = setTimeout(done, 300);
                break;
            case 'wb_delete':
                setWbElements(p => p.filter((el) => el.id !== action.elementId));
                timerRef.current = setTimeout(done, 300);
                break;
            case 'wb_draw_text':
            case 'wb_draw_shape':
            case 'wb_draw_chart':
            case 'wb_draw_latex':
            case 'wb_draw_table':
            case 'wb_draw_line':
            case 'wb_draw_code':
                setWbElements(p => { const exists = p.some((e) => e.id === action.id); return exists ? p : [...p, { ...action }]; });
                setWbOpen(true);
                timerRef.current = setTimeout(done, 800);
                break;
            case 'play_video':
                timerRef.current = setTimeout(done, 5000);
                break;
            case 'discussion':
                timerRef.current = setTimeout(done, 3000);
                break;
            default:
                done();
                break;
        }
    }, [effectiveMediaBase]);
    // ── Playback loop using ref to avoid stale closure (preserved exactly) ──
    const actionsRef = useRef(actions);
    actionsRef.current = actions;
    useEffect(() => {
        if (!playing)
            return;
        playingRef.current = true;
        let idx = actionIdx;
        let stopped = false;
        const run = () => {
            if (stopped || !playingRef.current)
                return;
            const acts = actionsRef.current;
            if (idx >= acts.length) {
                setPlaying(false);
                playingRef.current = false;
                if (sceneIdx === (data?.scenes.length ?? 1) - 1) {
                    if (onComplete)
                        onComplete();
                }
                return;
            }
            runAction(acts[idx], () => {
                if (stopped || !playingRef.current)
                    return;
                idx++;
                setActionIdx(idx);
                setTimeout(() => run(), 50);
            });
        };
        setTimeout(() => run(), 100);
        return () => { stopped = true; clearTimers(); };
    }, [playing, scene?.id]);
    useEffect(() => { setActionIdx(0); }, [sceneIdx]);
    const play = () => { setActionIdx(0); setPlaying(true); };
    const pause = () => { stopAll(); };
    const prev = () => { stopAll(); setActionIdx(0); setSceneIdx(i => Math.max(0, i - 1)); };
    const next = () => { stopAll(); setActionIdx(0); setSceneIdx(i => Math.min((data?.scenes.length ?? 1) - 1, i + 1)); };
    const goTo = (i) => { stopAll(); setActionIdx(0); setSceneIdx(i); };
    // ── Keyboard shortcuts ──
    useEffect(() => {
        const handler = (e) => {
            if (!data)
                return;
            // Don't capture when user is typing in an input
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT')
                return;
            switch (e.key) {
                case ' ':
                    e.preventDefault();
                    playing ? pause() : play();
                    break;
                case 'ArrowLeft':
                    e.preventDefault();
                    prev();
                    break;
                case 'ArrowRight':
                    e.preventDefault();
                    next();
                    break;
                case 'Escape':
                    if (dialog && onClose) {
                        e.preventDefault();
                        onClose();
                    }
                    break;
            }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, [data, playing, dialog, onClose]);
    // ── Loading state ──
    if (loading)
        return (jsxs(Fragment, { children: [jsx(StyleInjector, {}), jsxs("div", { style: {
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        flexDirection: 'column', gap: 12,
                        height: 200, fontFamily: t.fonts.sans,
                    }, children: [jsx("div", { style: {
                                width: 36, height: 36,
                                border: `3px solid ${t.colors.border}`,
                                borderTopColor: t.colors.primary,
                                borderRadius: '50%',
                                animation: 'cv-spin 0.8s linear infinite',
                            } }), jsx("span", { style: { color: t.colors.textMuted, fontSize: 14 }, children: "Loading classroom\u2026" })] })] }));
    // ── Error state ──
    if (error)
        return (jsxs(Fragment, { children: [jsx(StyleInjector, {}), jsx("div", { style: {
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        height: 200, fontFamily: t.fonts.sans,
                    }, children: jsxs("div", { style: {
                            padding: '24px 32px',
                            borderRadius: t.radii.lg,
                            background: t.colors.errorBg,
                            border: `1px solid ${t.colors.error}`,
                            textAlign: 'center',
                            maxWidth: 400,
                        }, children: [jsx("div", { style: { fontSize: 28, marginBottom: 8 }, children: "\u26A0" }), jsx("div", { style: { color: t.colors.error, fontWeight: 600, marginBottom: 4, fontSize: 15 }, children: "Failed to load" }), jsx("div", { style: { color: t.colors.textMuted, fontSize: 13, marginBottom: 16 }, children: error }), classroomUrl && (jsx("button", { onClick: () => { setError(null); setLoading(true); window.location.reload(); }, style: {
                                    padding: '8px 20px',
                                    borderRadius: t.radii.md,
                                    border: `1px solid ${t.colors.error}`,
                                    background: 'transparent',
                                    color: t.colors.error,
                                    fontWeight: 600,
                                    fontSize: 13,
                                    cursor: 'pointer',
                                    fontFamily: 'inherit',
                                    transition: t.transitions.fast,
                                }, children: "Retry" }))] }) })] }));
    if (!data)
        return null;
    const content = (jsxs("div", { ref: containerRef, className: `classroom-viewer ${darkMode ? 'dark' : ''} ${className ?? ''}`, dir: rtl ? 'rtl' : 'ltr', style: { height: '100%', fontFamily: t.fonts.sans }, children: [jsx(StyleInjector, {}), jsxs("div", { style: { display: 'flex', height: '100%', background: t.colors.bg }, children: [sidebarOpen && !embed && (jsx(NavSidebar, { scenes: data.scenes, currentIdx: sceneIdx, currentActionIdx: actionIdx, onSelect: goTo, onClose: () => setSidebarOpen(false), darkMode: darkMode, title: data.stage?.name })), jsxs("div", { style: { flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, position: 'relative' }, children: [jsxs("div", { style: { flex: 1, position: 'relative', overflow: 'hidden' }, children: [scene && (jsx(SceneRenderer, { scene: scene, effects: effects, whiteboardOpen: wbOpen, whiteboardElements: wbElements, darkMode: darkMode, mediaBaseUrl: effectiveMediaBase })), !playing && (jsxs("div", { className: "cv-play-overlay", onClick: play, style: {
                                            position: 'absolute',
                                            inset: 0,
                                            background: 'rgba(0,0,0,0.2)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            zIndex: 50,
                                            cursor: 'pointer',
                                            animation: 'cv-fadeIn 0.2s ease-out',
                                        }, children: [jsx("style", { children: `
                  .cv-play-overlay:hover .cv-play-btn-center {
                    transform: scale(1.1);
                    background: rgba(0,0,0,0.7) !important;
                  }
                  .cv-play-btn-center {
                    transition: transform 0.2s ease, background 0.2s ease;
                  }
                ` }), jsx("div", { className: "cv-play-btn-center", style: {
                                                    width: '25%',
                                                    height: 'auto',
                                                    aspectRatio: '1 / 1',
                                                    maxWidth: 200,
                                                    minWidth: 80,
                                                    borderRadius: '50%',
                                                    background: 'rgba(0,0,0,0.6)',
                                                    backdropFilter: 'blur(8px)',
                                                    WebkitBackdropFilter: 'blur(8px)',
                                                    border: '4px solid rgba(255,255,255,0.8)',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    color: '#fff',
                                                    fontSize: 'clamp(32px, 8vw, 80px)',
                                                    paddingInlineStart: 'clamp(6px, 1.5vw, 16px)',
                                                    boxShadow: '0 12px 40px rgba(0,0,0,0.4)',
                                                }, children: "\u25B6" })] }))] }), jsx(PlaybackBar, { current: sceneIdx + 1, total: data.scenes.length, actionCurrent: actionIdx, actionTotal: actions.length, playing: playing, speaker: actions[actionIdx]?.type === 'speech' ? actions[actionIdx].voice : null, onPlay: play, onPause: pause, onPrev: prev, onNext: next, onToggleSidebar: () => setSidebarOpen(o => !o), darkMode: darkMode, embed: embed })] })] })] }));
    if (dialog) {
        return (jsx("div", { role: "dialog", "aria-modal": "true", "aria-label": data.stage?.name || 'Classroom Viewer', style: {
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                background: t.colors.overlay,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                animation: 'cv-fadeIn 0.2s ease-out',
            }, onClick: onClose, children: jsxs("div", { style: {
                    width: '95vw',
                    height: '90vh',
                    maxWidth: 1400,
                    borderRadius: t.radii.lg,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)',
                    animation: 'cv-slideUp 0.3s cubic-bezier(.4,0,.2,1)',
                }, onClick: e => e.stopPropagation(), children: [jsxs("div", { style: {
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '10px 20px',
                            background: `linear-gradient(135deg, ${t.colors.primary}, ${t.colors.accent})`,
                            color: '#fff',
                        }, children: [jsx("span", { style: { fontWeight: 600, fontSize: 14 }, children: data.stage?.name || 'Classroom' }), jsx("button", { onClick: onClose, "aria-label": "Close", style: {
                                    background: 'rgba(255,255,255,0.15)',
                                    border: 'none',
                                    color: '#fff',
                                    fontSize: 16,
                                    cursor: 'pointer',
                                    padding: '4px 10px',
                                    borderRadius: t.radii.sm,
                                    transition: t.transitions.fast,
                                    fontFamily: 'inherit',
                                }, children: "\u2715" })] }), jsx("div", { style: { flex: 1, overflow: 'hidden' }, children: content })] }) }));
    }
    return jsx("div", { style: { width: '100%', height: '100%', minHeight: 500 }, children: content });
}

export { ClassroomViewer };
