import React, { useState } from 'react';
import { toSafeAssetUrl } from '../lib/apiConfig';

interface AnimatedLogoProps {
  className?: string;
  width?: number | string;
  height?: number | string;
  /** @deprecated Logo animation is now only on the splash screen. This prop has no effect. */
  animate?: boolean;
}

/**
 * Renders the actual brand logo as a static image.
 * Resolves offline-safe relative paths when running inside the mobile file:// WebView.
 */
export const AnimatedLogo: React.FC<AnimatedLogoProps> = ({ 
  className = '', 
  width = '100%', 
  height = '100%',
}) => {
  const [srcIndex, setSrcIndex] = useState(0);
  const sources = [
    toSafeAssetUrl('/logo.png'),
    toSafeAssetUrl('/logo.svg'),
    'https://lms-yemen.com/logo.png',
  ];
  const currentSrc = sources[Math.min(srcIndex, sources.length - 1)];

  return (
    <div 
      className={className}
      style={{ 
        width, 
        height, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center' 
      }}
    >
      <img 
        src={currentSrc} 
        alt="المدرسة الرقمية الذكية - Smart Digital School" 
        onError={() => {
          if (srcIndex < sources.length - 1) {
            setSrcIndex((prev) => prev + 1);
          }
        }}
        style={{ 
          width: '100%', 
          height: '100%', 
          objectFit: 'contain',
        }} 
      />
    </div>
  );
};
