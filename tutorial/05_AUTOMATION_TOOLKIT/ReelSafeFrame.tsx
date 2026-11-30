import React from 'react';
import { Easing } from 'remotion';

/**
 * Shared 9:16 Viral Reel Safe-Area Frame (1080x1400 safe zone inside 1080x1920)
 * and standard spring-like cubic-bezier easing curve.
 */
export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);

export const ReelSafeFrame: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    style={{
      width: 1080,
      height: 1400,
      marginTop: 220,
      padding: '0 64px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      direction: 'rtl',
      fontFamily: 'Cairo, Tajawal, sans-serif',
      boxSizing: 'border-box',
    }}
  >
    {children}
  </div>
);
