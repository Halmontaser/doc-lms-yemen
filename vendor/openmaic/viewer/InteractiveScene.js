import { jsxs, jsx } from 'react/jsx-runtime';
import { useState } from 'react';
import { getTheme } from './theme.js';

function InteractiveScene({ scene, darkMode }) {
    const t = getTheme(darkMode);
    const content = scene.content;
    const [loaded, setLoaded] = useState(false);
    return (jsxs("div", { style: {
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: t.colors.bg,
            position: 'relative',
        }, children: [!loaded && (content?.html || content?.url) && (jsxs("div", { style: {
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexDirection: 'column',
                    gap: 12,
                    zIndex: 1,
                    background: t.colors.bg,
                }, children: [jsx("div", { style: {
                            width: 36,
                            height: 36,
                            border: `3px solid ${t.colors.border}`,
                            borderTopColor: t.colors.primary,
                            borderRadius: '50%',
                            animation: 'cv-spin 0.8s linear infinite',
                        } }), jsx("span", { style: {
                            fontSize: 13,
                            color: t.colors.textMuted,
                            fontFamily: t.fonts.sans,
                        }, children: "Loading activity\u2026" })] })), content?.html ? (jsx("div", { style: {
                    width: '100%',
                    height: '100%',
                    borderRadius: t.radii.lg,
                    overflow: 'hidden',
                }, children: jsx("iframe", { srcDoc: content.html, style: { width: '100%', height: '100%', border: 'none' }, sandbox: "allow-scripts allow-same-origin", title: scene.title, onLoad: () => setLoaded(true) }) })) : content?.url ? (jsx("div", { style: {
                    width: '100%',
                    height: '100%',
                    borderRadius: t.radii.lg,
                    overflow: 'hidden',
                }, children: jsx("iframe", { src: content.url, style: { width: '100%', height: '100%', border: 'none' }, allow: "autoplay", title: scene.title, onLoad: () => setLoaded(true) }) })) : (jsx("div", { style: {
                    padding: 40,
                    color: t.colors.textMuted,
                    fontFamily: t.fonts.sans,
                    textAlign: 'center',
                }, children: "Interactive scene \u2014 no content available" }))] }));
}

export { InteractiveScene };
