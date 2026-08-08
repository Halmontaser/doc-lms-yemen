import { jsx } from 'react/jsx-runtime';
import { SlideScene } from './SlideScene.js';
import { QuizScene } from './QuizScene.js';
import { InteractiveScene } from './InteractiveScene.js';
import { getTheme } from './theme.js';

function SceneRenderer({ scene, effects, whiteboardOpen, whiteboardElements, darkMode, mediaBaseUrl }) {
    const t = getTheme(darkMode);
    const inner = (() => {
        switch (scene.type) {
            case 'slide':
                return (jsx(SlideScene, { scene: scene, effects: effects, whiteboardOpen: whiteboardOpen, whiteboardElements: whiteboardElements, darkMode: darkMode, mediaBaseUrl: mediaBaseUrl }));
            case 'quiz':
                return jsx(QuizScene, { scene: scene, darkMode: darkMode });
            case 'interactive':
                return jsx(InteractiveScene, { scene: scene, darkMode: darkMode });
            case 'pbl':
                return jsx("div", { style: { padding: 40, color: t.colors.textSecondary, fontFamily: t.fonts.sans }, children: "PBL Scene" });
            default:
                return jsx("div", { style: { padding: 40, color: t.colors.textMuted, fontFamily: t.fonts.sans }, children: "Unknown scene type" });
        }
    })();
    // Wrap in a fade-in animation keyed on scene.id for transitions
    return (jsx("div", { style: {
            width: '100%',
            height: '100%',
            animation: 'cv-fadeIn 0.25s ease-out',
        }, children: inner }, scene.id));
}

export { SceneRenderer };
