import React from 'react';

interface AnimatedLogoProps {
  className?: string;
  width?: number | string;
  height?: number | string;
}

export const AnimatedLogo: React.FC<AnimatedLogoProps> = ({ 
  className = '', 
  width = '100%', 
  height = '100%' 
}) => {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 400 400" 
      className={className}
      width={width} 
      height={height}
    >
      <defs>
        <linearGradient id="oceanGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0EA5E9" /> {/* Ocean Blue */}
          <stop offset="100%" stopColor="#06B6D4" /> {/* Cyan */}
        </linearGradient>
        
        <linearGradient id="navyGradient" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1E3A8A" /> {/* Navy */}
          <stop offset="100%" stopColor="#312E81" /> {/* Deep Indigo */}
        </linearGradient>

        <style>
          {`
            .dome-piece {
              transform-origin: center bottom;
              animation: riseUp 2s cubic-bezier(0.16, 1, 0.3, 1) infinite alternate;
            }
            .dome-piece-1 { animation-delay: 0.1s; }
            .dome-piece-2 { animation-delay: 0.3s; }
            .dome-piece-3 { animation-delay: 0.5s; }
            
            .book-page {
              transform-origin: center;
              animation: bookPulse 4s ease-in-out infinite;
            }
            
            .cursor {
              transform-origin: 250px 250px;
              animation: cursorClick 3s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
            }
            
            .click-wave {
              transform-origin: 210px 220px;
              animation: waveExpand 3s ease-out infinite;
            }

            @keyframes riseUp {
              0% { transform: translateY(5px) scale(0.95); opacity: 0.8; }
              100% { transform: translateY(-5px) scale(1.05); opacity: 1; }
            }

            @keyframes bookPulse {
              0%, 100% { transform: scaleY(1); }
              50% { transform: scaleY(1.05); }
            }

            @keyframes cursorClick {
              0% { transform: translate(30px, 30px); opacity: 0; }
              20% { transform: translate(0, 0); opacity: 1; }
              40% { transform: scale(0.9); }
              45% { transform: scale(1); }
              80% { transform: translate(0, 0); opacity: 1; }
              100% { transform: translate(30px, 30px); opacity: 0; }
            }

            @keyframes waveExpand {
              0%, 40% { transform: scale(0); opacity: 0; stroke-width: 8; }
              45% { transform: scale(0.2); opacity: 1; stroke-width: 6; }
              60% { transform: scale(1.5); opacity: 0; stroke-width: 1; }
              100% { transform: scale(1.5); opacity: 0; stroke-width: 1; }
            }
          `}
        </style>
      </defs>

      {/* Yemeni Architectural Dome Pattern */}
      <g className="dome" transform="translate(100, 60)">
        {/* Center top arch */}
        <path className="dome-piece dome-piece-3" d="M 100 0 C 130 30, 140 60, 140 80 L 60 80 C 60 60, 70 30, 100 0 Z" fill="url(#navyGradient)" />
        {/* Left window */}
        <path className="dome-piece dome-piece-1" d="M 60 40 C 30 50, 10 70, 0 100 L 50 100 C 50 80, 55 60, 60 40 Z" fill="url(#oceanGradient)" opacity="0.9" />
        {/* Right window */}
        <path className="dome-piece dome-piece-2" d="M 140 40 C 170 50, 190 70, 200 100 L 150 100 C 150 80, 145 60, 140 40 Z" fill="url(#oceanGradient)" opacity="0.9" />
        {/* Center circle */}
        <circle className="dome-piece dome-piece-2" cx="100" cy="100" r="25" fill="#FFFFFF" />
        <circle className="dome-piece dome-piece-2" cx="100" cy="100" r="15" fill="url(#navyGradient)" />
      </g>

      {/* Open Book */}
      <g className="book-page" transform="translate(70, 160)">
        {/* Left page */}
        <path d="M 130 90 L 130 20 C 100 20, 50 10, 0 0 L 0 70 C 50 80, 100 90, 130 90 Z" fill="url(#oceanGradient)" stroke="#0284C7" strokeWidth="8" strokeLinejoin="round" />
        <path d="M 130 90 L 130 20 C 100 20, 50 10, 0 0 L 0 70 C 50 80, 100 90, 130 90 Z" fill="#FFFFFF" transform="translate(5, -10)" stroke="url(#oceanGradient)" strokeWidth="6" strokeLinejoin="round" />
        
        {/* Right page */}
        <path d="M 130 90 L 130 20 C 160 20, 210 10, 260 0 L 260 70 C 210 80, 160 90, 130 90 Z" fill="url(#navyGradient)" stroke="#1E3A8A" strokeWidth="8" strokeLinejoin="round" />
        <path d="M 130 90 L 130 20 C 160 20, 210 10, 260 0 L 260 70 C 210 80, 160 90, 130 90 Z" fill="#FFFFFF" transform="translate(-5, -10)" stroke="url(#navyGradient)" strokeWidth="6" strokeLinejoin="round" />
        
        {/* Center fold */}
        <line x1="130" y1="10" x2="130" y2="80" stroke="#0EA5E9" strokeWidth="6" strokeLinecap="round" />
      </g>

      {/* Click Ripple Effect */}
      <circle className="click-wave" cx="210" cy="220" r="20" fill="none" stroke="#0EA5E9" />

      {/* Mouse Cursor */}
      <g className="cursor" transform="translate(195, 205)">
        <path d="M 0 0 L 20 60 L 35 40 L 55 65 L 70 55 L 50 30 L 75 25 Z" fill="url(#navyGradient)" stroke="#FFFFFF" strokeWidth="4" strokeLinejoin="round" />
        <path d="M 0 0 L 20 60 L 35 40 L 55 65 L 70 55 L 50 30 L 75 25 Z" fill="none" stroke="#0EA5E9" strokeWidth="2" strokeLinejoin="round" />
      </g>

      {/* Typography */}
      <g transform="translate(200, 310)" textAnchor="middle" fontFamily="system-ui, -apple-system, sans-serif">
        <text y="0" fontSize="36" fontWeight="900" fill="url(#navyGradient)" letterSpacing="-0.5">المنهج اليمني التفاعلي</text>
        <text y="35" fontSize="16" fontWeight="800" fill="url(#oceanGradient)" letterSpacing="1.5">INTERACTIVE YEMENI CURRICULUM</text>
      </g>
    </svg>
  );
};
