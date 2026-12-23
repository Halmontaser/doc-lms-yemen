import React from 'react';
import { splitMathSegments, renderKatexHtml } from '../DeepTutor/katexMath';

// Browser-only: load the KaTeX stylesheet without breaking Node test runners (they import this module).
if (typeof document !== 'undefined') {
  void import('katex/dist/katex.min.css');
}

function MathInline({ text, className = '' }: { text: string; className?: string }) {
  const segments = splitMathSegments(String(text ?? ''));
  return (
    <span className={className + ' whitespace-pre-line'}>
      {segments.map((seg, i) =>
        seg.type === 'math' ? (
          <span
            key={i}
            dir="ltr"
            className={seg.displayMode ? 'block my-1 overflow-x-auto text-center py-0.5' : 'inline-block align-middle mx-0.5'}
            dangerouslySetInnerHTML={{ __html: renderKatexHtml(seg.content, Boolean(seg.displayMode)) }}
          />
        ) : (
          <React.Fragment key={i}>{seg.content}</React.Fragment>
        )
      )}
    </span>
  );
}

/**
 * Renders plain lesson text (flashcards, questions, options...) with inline/display LaTeX
 * via bundled KaTeX. Fenced blocks (e.g. division steps) are rendered as math/pre blocks.
 */
export function MathText({ text, className = '' }: { text: string; className?: string }) {
  const raw = String(text ?? '');
  if (raw.includes('\x60\x60\x60')) {
    const parts = raw.split('\x60\x60\x60');
    return (
      <span className={className}>
        {parts.map((part, i) => {
          if (i % 2 === 1) {
            const body = part.trim();
            if (/[\\^_]/.test(body)) {
              return (
                <span
                  key={i}
                  dir="ltr"
                  className="block my-1 overflow-x-auto text-center py-0.5"
                  dangerouslySetInnerHTML={{ __html: renderKatexHtml(body, true) }}
                />
              );
            }
            return (
              <pre key={i} dir="ltr" className="my-1 overflow-x-auto rounded-xl bg-slate-950 border border-slate-800 p-2 text-[11px] text-slate-200 font-mono whitespace-pre text-center">
                {body}
              </pre>
            );
          }
          return <MathInline key={i} text={part} />;
        })}
      </span>
    );
  }
  return <MathInline text={raw} className={className} />;
}
