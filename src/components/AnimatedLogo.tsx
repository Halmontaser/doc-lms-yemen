import React from 'react';

interface AnimatedLogoProps {
  className?: string;
  width?: number | string;
  height?: number | string;
  /** @deprecated Logo animation is now only on the splash screen. This prop has no effect. */
  animate?: boolean;
}

/**
 * Renders the actual brand logo as a static image.
 * Animation is exclusively handled by the SplashScreen component during initial load.
 */
export const AnimatedLogo: React.FC<AnimatedLogoProps> = ({ 
  className = '', 
  width = '100%', 
  height = '100%',
}) => {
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
        src="/logo.png" 
        alt="المنهج التفاعلي الذكي - Smart Interactive Curriculum" 
        style={{ 
          width: '100%', 
          height: '100%', 
          objectFit: 'contain',
        }} 
      />
    </div>
  );
};
