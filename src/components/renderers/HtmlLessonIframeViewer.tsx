import React from 'react';
import { HtmlViewer, type HtmlViewerProps } from './HtmlViewer';

export type { HtmlViewerProps };

export function HtmlLessonIframeViewer(props: HtmlViewerProps) {
  return <HtmlViewer {...props} mode={props.mode ?? 'file'} />;
}

export { HtmlLessonIframeViewer as HtmlViewer };
