import { jsxs, jsx } from 'react/jsx-runtime';
import { useState } from 'react';
import { getTheme } from './theme.js';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
function isCorrectAnswer(opt, q) {
    if (Array.isArray(q.answer)) {
        return q.answer.includes(opt.value);
    }
    return opt.value === q.answer;
}
function QuizScene({ scene, darkMode }) {
    const t = getTheme(darkMode);
    const content = scene.content;
    const questions = content?.questions ?? [];
    const [revealed, setRevealed] = useState(new Set());
    return (jsxs("div", { style: {
            padding: 32,
            height: '100%',
            overflow: 'auto',
            background: t.colors.bg,
            fontFamily: t.fonts.sans,
        }, children: [jsx("h2", { style: {
                    fontSize: 22,
                    fontWeight: 700,
                    marginBottom: 8,
                    color: t.colors.text,
                    margin: 0,
                }, children: scene.title }), jsx("div", { style: {
                    display: 'flex',
                    gap: 6,
                    marginBottom: 28,
                    marginTop: 12,
                }, children: questions.map((_, qi) => (jsx("div", { style: {
                        width: 8,
                        height: 8,
                        borderRadius: '50%',
                        background: revealed.has(qi) ? t.colors.success : t.colors.border,
                        transition: t.transitions.fast,
                    } }, qi))) }), jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: 32 }, children: questions.map((q, qi) => {
                    const isRevealed = revealed.has(qi);
                    return (jsxs("div", { style: { animation: 'cv-slideUp 0.3s ease-out' }, children: [jsxs("div", { style: {
                                    fontSize: 12,
                                    fontWeight: 600,
                                    color: t.colors.textMuted,
                                    marginBottom: 8,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.05em',
                                }, children: ["Question ", qi + 1, " of ", questions.length] }), jsx("div", { style: {
                                    padding: '20px 24px',
                                    borderRadius: t.radii.lg,
                                    background: t.colors.surface,
                                    border: `1px solid ${t.colors.border}`,
                                    marginBottom: 16,
                                    boxShadow: t.shadows.sm,
                                }, children: jsx("p", { style: {
                                        fontWeight: 600,
                                        fontSize: 16,
                                        color: t.colors.text,
                                        margin: 0,
                                        lineHeight: 1.6,
                                    }, children: q.question }) }), q.type === 'short_answer' ? (jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 12 }, children: [jsx("button", { onClick: () => setRevealed(r => new Set([...r, qi])), style: {
                                            padding: '12px 20px',
                                            borderRadius: t.radii.md,
                                            border: `1px solid ${t.colors.border}`,
                                            background: t.colors.surface,
                                            color: t.colors.primary,
                                            fontWeight: 600,
                                            cursor: isRevealed ? 'default' : 'pointer',
                                            transition: t.transitions.fast,
                                            fontFamily: 'inherit',
                                            fontSize: 14,
                                            display: isRevealed ? 'none' : 'block',
                                        }, children: "Reveal Answer" }), isRevealed && (jsxs("div", { style: {
                                            padding: '14px 20px',
                                            borderRadius: t.radii.md,
                                            border: `2px solid ${t.colors.success}`,
                                            background: t.colors.successBg,
                                            animation: 'cv-slideUp 0.3s ease-out',
                                        }, children: [jsx("div", { style: {
                                                    fontSize: 11,
                                                    fontWeight: 600,
                                                    color: t.colors.success,
                                                    marginBottom: 6,
                                                    textTransform: 'uppercase',
                                                    letterSpacing: '0.05em',
                                                }, children: "Answer" }), jsx("div", { style: {
                                                    padding: '10px 16px',
                                                    borderRadius: t.radii.sm,
                                                    background: darkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)',
                                                    color: t.colors.text,
                                                    fontFamily: t.fonts.mono,
                                                    fontSize: 14,
                                                }, children: q.answer })] }))] })) : (jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: 10 }, children: q.options?.map((opt, oi) => {
                                    const correct = isCorrectAnswer(opt, q);
                                    const showCorrect = isRevealed && correct;
                                    const showWrong = isRevealed && !correct;
                                    return (jsxs("button", { className: "cv-option-hover", onClick: () => setRevealed(r => new Set([...r, qi])), style: {
                                            padding: '14px 18px',
                                            borderRadius: t.radii.md,
                                            cursor: isRevealed ? 'default' : 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            gap: 14,
                                            border: `2px solid ${showCorrect ? t.colors.success
                                                : showWrong ? t.colors.error
                                                    : t.colors.border}`,
                                            background: showCorrect ? t.colors.successBg
                                                : showWrong ? t.colors.errorBg
                                                    : t.colors.surface,
                                            color: t.colors.text,
                                            fontWeight: showCorrect ? 600 : 400,
                                            opacity: showWrong ? 0.65 : 1,
                                            transition: t.transitions.normal,
                                            boxShadow: showCorrect ? `0 0 0 3px ${t.colors.successBg}` : t.shadows.sm,
                                            animation: showCorrect ? 'cv-correctPulse 1s ease-out' : undefined,
                                            textAlign: 'start',
                                            fontFamily: 'inherit',
                                            fontSize: 14,
                                            width: '100%',
                                        }, children: [jsx("span", { style: {
                                                    width: 32,
                                                    height: 32,
                                                    borderRadius: t.radii.sm,
                                                    background: showCorrect ? t.colors.success
                                                        : showWrong ? t.colors.error
                                                            : darkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                                                    color: showCorrect || showWrong ? '#fff' : t.colors.textSecondary,
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    fontWeight: 700,
                                                    fontSize: 13,
                                                    flexShrink: 0,
                                                    transition: t.transitions.fast,
                                                }, children: showCorrect ? '✓' : showWrong ? '✗' : LETTERS[oi] }), jsx("span", { style: { flex: 1 }, children: opt.label || opt.text }), !isRevealed && (jsx("span", { style: {
                                                    width: 18,
                                                    height: 18,
                                                    borderRadius: '50%',
                                                    border: `2px solid ${t.colors.border}`,
                                                    flexShrink: 0,
                                                } }))] }, oi));
                                }) })), isRevealed && q.analysis && (jsxs("div", { style: {
                                    marginTop: 16,
                                    padding: '14px 20px',
                                    borderRadius: t.radii.md,
                                    background: darkMode ? 'rgba(99,102,241,0.08)' : 'rgba(99,102,241,0.05)',
                                    borderInlineStart: `3px solid ${t.colors.primary}`,
                                    color: t.colors.textSecondary,
                                    fontSize: 14,
                                    lineHeight: 1.7,
                                    animation: 'cv-slideUp 0.3s ease-out',
                                }, children: [jsx("div", { style: {
                                            fontSize: 11,
                                            fontWeight: 700,
                                            color: t.colors.primary,
                                            marginBottom: 6,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.05em',
                                        }, children: "Explanation" }), q.analysis] }))] }, qi));
                }) })] }));
}

export { QuizScene };
