'use client';

import { useState } from 'react';
import type { Scene } from '../dsl/index';
import type { Action } from './action-types';
import { getTheme } from './theme';
import { GifLoader } from '../../../../components/GifLoader';

interface InteractiveContent {
  type: 'interactive';
  url?: string;
  html?: string;
}

interface InteractiveSceneProps {
  scene: Scene<Action>;
  darkMode: boolean;
}

export function InteractiveScene({ scene, darkMode }: InteractiveSceneProps) {
  const t = getTheme(darkMode);
  const content = scene.content as unknown as InteractiveContent;
  const [loaded, setLoaded] = useState(false);

  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: t.colors.bg,
      position: 'relative',
    }}>
      {/* Loading overlay */}
      {!loaded && (content?.html || content?.url) && (
        <GifLoader
          overlay
          size="md"
          dark={darkMode}
          label="جاري تحميل النشاط..."
        />
      )}

      {content?.html ? (
        <div style={{
          width: '100%',
          height: '100%',
          borderRadius: t.radii.lg,
          overflow: 'hidden',
        }}>
          <iframe
            srcDoc={content.html}
            style={{ width: '100%', height: '100%', border: 'none' }}
            sandbox="allow-scripts allow-same-origin"
            title={scene.title}
            onLoad={() => setLoaded(true)}
          />
        </div>
      ) : content?.url ? (
        <div style={{
          width: '100%',
          height: '100%',
          borderRadius: t.radii.lg,
          overflow: 'hidden',
        }}>
          <iframe
            src={content.url}
            style={{ width: '100%', height: '100%', border: 'none' }}
            allow="autoplay"
            title={scene.title}
            onLoad={() => setLoaded(true)}
          />
        </div>
      ) : (
        <div style={{
          padding: 40,
          color: t.colors.textMuted,
          fontFamily: t.fonts.sans,
          textAlign: 'center',
        }}>
          لا يوجد نشاط متاح حالياً
        </div>
      )}
    </div>
  );
}
