import React from 'react';
import ReactDOM from 'react-dom/client';
import { DeepTutorPlugin } from './DeepTutorPlugin';
import type { CourseLessonContext, DeepTutorTheme } from './deeptutor-types';

export interface DeepTutorEmbedOptions {
  containerId?: string;
  courseData?: CourseLessonContext;
  mode?: 'widget' | 'sidebar' | 'fullscreen';
  theme?: DeepTutorTheme;
  primaryColor?: string;
}

export class DeepTutor {
  private static rootMap = new Map<HTMLElement, any>();

  /**
   * Mount DeepTutor into any HTML container element
   */
  public static mount(target: string | HTMLElement, options: DeepTutorEmbedOptions = {}): void {
    const el = typeof target === 'string' 
      ? document.getElementById(target.replace(/^#/, '')) 
      : target;

    if (!el) {
      console.error(`[DeepTutor] Target element "${target}" not found.`);
      return;
    }

    if (this.rootMap.has(el)) {
      this.unmount(el);
    }

    const root = ReactDOM.createRoot(el);
    this.rootMap.set(el, root);

    root.render(
      React.createElement(DeepTutorPlugin, {
        courseData: options.courseData,
        mode: options.mode || 'fullscreen',
        theme: options.theme || 'dark',
        primaryColor: options.primaryColor,
        isOpen: true
      })
    );
  }

  /**
   * Unmount DeepTutor from container element
   */
  public static unmount(target: string | HTMLElement): void {
    const el = typeof target === 'string' 
      ? document.getElementById(target.replace(/^#/, '')) 
      : target;

    if (el && this.rootMap.has(el)) {
      const root = this.rootMap.get(el);
      root.unmount();
      this.rootMap.delete(el);
    }
  }
}

// Global Browser Window export
if (typeof window !== 'undefined') {
  (window as any).DeepTutor = DeepTutor;
}
