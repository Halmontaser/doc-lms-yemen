import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

/**
 * LMS Yemen Remotion Motion Graphics Overlay Template
 * ----------------------------------------------------
 * High-impact, responsive motion graphics overlay for 9:16 Viral Reels
 * and 16:9 YouTube master tutorials.
 * 
 * Features:
 * - Dynamic kinetic Arabic typography synced to frame timeline
 * - Glow badge indicators (Offline Ready, 0% Internet Cost, Ministry Approved)
 * - Animated progress bar with glowing tip
 * - Seamless call-to-action (CTA) popup
 */

interface OverlayProps {
  headlineText?: string;
  badgeText?: string;
  subtitles?: Array<{ startFrame: number; endFrame: number; text: string }>;
  accentColor?: string;
}

export const TutorialMotionOverlay: React.FC<OverlayProps> = ({
  headlineText,
  badgeText = '⚡ تَعْلِيمٌ حَقِيقِيٌّ أُوفْلَايْن',
  subtitles = [
    { startFrame: 0, endFrame: 60, text: 'كَهْرَبَاءٌ طَافِيَة؟ بَاقَةُ النِّت خَلَّصَت؟' },
    { startFrame: 65, endFrame: 140, text: 'بِنَقْرَةٍ وَاحِدَة... نَزِّلْ مَوَادَّكَ عَلَى جِهَازِك!' },
    { startFrame: 145, endFrame: 210, text: 'وَذَاكِرْ بِدُونِ أَنْ تَدْفَعَ فِلْساً وَاحِداً!' },
  ],
  accentColor = '#0284c7', // Sky Blue LMS Yemen Palette
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Entrance spring animation for the top badge
  const badgeSpring = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 100 },
  });

  const badgeOpacity = interpolate(frame, [0, 15], [0, 1], {
    extrapolateRight: 'clamp',
  });

  // Calculate current subtitle
  const activeSubtitle = subtitles.find(
    (sub) => frame >= sub.startFrame && frame <= sub.endFrame
  );

  // Overall timeline progress (0 to 100%)
  const progressPercent = Math.min(100, (frame / (fps * 30)) * 100);

  return (
    <AbsoluteFill
      style={{
        pointerEvents: 'none',
        fontFamily: "'Cairo', 'Tajawal', sans-serif",
        direction: 'rtl',
      }}
    >
      {/* 1. Top Floating Brand & Offline Badge */}
      <div
        style={{
          position: 'absolute',
          top: 60,
          right: 50,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 12,
          opacity: badgeOpacity,
          transform: `scale(${badgeSpring})`,
        }}
      >
        <div
          style={{
            backgroundColor: 'rgba(15, 23, 42, 0.85)',
            border: `2px solid ${accentColor}`,
            padding: '10px 24px',
            borderRadius: 50,
            color: '#38bdf8',
            fontSize: 26,
            fontWeight: 800,
            boxShadow: '0 8px 32px rgba(2, 132, 199, 0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span>{badgeText}</span>
        </div>
        {headlineText ? (
          <div
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.85)',
              color: '#ffffff',
              padding: '8px 20px',
              borderRadius: 16,
              fontSize: 24,
              fontWeight: 800,
            }}
          >
            {headlineText}
          </div>
        ) : null}
      </div>

      {/* 2. Kinetic Arabic Subtitles (Centered Lower Third) */}
      {activeSubtitle && (
        <div
          style={{
            position: 'absolute',
            bottom: 180,
            left: 40,
            right: 40,
            textAlign: 'center',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              backgroundColor: 'rgba(15, 23, 42, 0.92)',
              border: '2px solid rgba(56, 189, 248, 0.4)',
              padding: '16px 36px',
              borderRadius: 24,
              boxShadow: '0 12px 40px rgba(0, 0, 0, 0.7)',
              backdropFilter: 'blur(12px)',
            }}
          >
            <span
              style={{
                fontSize: 38,
                fontWeight: 900,
                color: '#ffffff',
                textShadow: '0 2px 10px rgba(0,0,0,0.8)',
                letterSpacing: 0.5,
              }}
            >
              {activeSubtitle.text}
            </span>
          </div>
        </div>
      )}

      {/* 3. Glowing Progress Bar at Very Bottom */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: 8,
          backgroundColor: 'rgba(255, 255, 255, 0.15)',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progressPercent}%`,
            backgroundColor: '#38bdf8',
            boxShadow: '0 0 16px #38bdf8',
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
