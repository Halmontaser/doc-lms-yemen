import React from 'react';
import { HtmlViewer, type HtmlViewerProps } from './HtmlViewer';

export type HtmlLessonViewerProps = HtmlViewerProps;

export function HtmlLessonViewer(props: HtmlLessonViewerProps = {}) {
  return <HtmlViewer {...props} mode={props.mode ?? 'view'} />;
}
