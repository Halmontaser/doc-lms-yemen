import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
} from 'remotion';
import { EASE_OUT, ReelSafeFrame } from './ReelSafeFrame';

/**
 * EP05: DeepTutor Adaptive Learning, Confetti & XP Bar Reel (9:16, 60fps, 1800 frames)
 */

export interface DeepTutorReelProps {
  audioPath?: string;
}

const DeepTutorHook: React.FC = () => {
  const frame = useCurrentFrame();
  const y = interpolate(frame, [0, 26], [60, 0], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(frame, [0, 16], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          opacity,
          transform: `translateY(${y}px)`,
          background: 'rgba(17, 24, 39, 0.9)',
          border: '3px solid #a855f7',
          borderRadius: 34,
          padding: '44px 36px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 34, color: '#c084fc', fontWeight: 700, marginBottom: 16 }}>
          🤖 أستاذك الذكي DeepTutor 24/7
        </div>
        <div style={{ fontSize: 52, color: '#ffffff', fontWeight: 900, lineHeight: 1.35 }}>
          لا يعطيك الجواب لتغش... بل يدرّب عقلك لتفهم!
        </div>
      </div>
    </ReelSafeFrame>
  );
};

const DeepTutorScreen: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 30], [0.9, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          transform: `scale(${scale})`,
          width: 880,
          borderRadius: 40,
          border: '10px solid #312e81',
          overflow: 'hidden',
          background: '#ffffff',
        }}
      >
        <Img
          src={staticFile('marketing/handbook/images/07-deeptutor.png')}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />
      </div>
      <div
        style={{
          marginTop: 28,
          background: '#7c3aed',
          color: '#ffffff',
          fontSize: 36,
          fontWeight: 800,
          padding: '16px 34px',
          borderRadius: 22,
        }}
      >
        🧠 مسار تكيفي + خرائط ذهنية للمنهج اليمني
      </div>
    </ReelSafeFrame>
  );
};

const GamificationProof: React.FC = () => {
  const frame = useCurrentFrame();
  const xpProgress = interpolate(frame, [20, 200], [25, 100], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const confettiOpacity = interpolate(frame, [380, 470], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const confettiPieces = Array.from({ length: 14 }, (_, i) => {
    const startX = (i * 73) % 860;
    const fallY = interpolate(frame, [20, 460], [-60, 560], {
      easing: EASE_OUT,
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const colors = ['#facc15', '#38bdf8', '#f472b6', '#34d399', '#a855f7'];
    return { x: startX, y: fallY, color: colors[i % colors.length] };
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          position: 'relative',
          width: 880,
          overflow: 'hidden',
          borderRadius: 34,
          textAlign: 'center',
        }}
      >
        {confettiPieces.map((c, idx) => (
          <div
            key={idx}
            style={{
              position: 'absolute',
              left: c.x,
              top: c.y,
              width: 18,
              height: 18,
              borderRadius: 4,
              backgroundColor: c.color,
              opacity: confettiOpacity,
            }}
          />
        ))}
        <div
          style={{
            background: '#1e1b4b',
            border: '4px solid #facc15',
            borderRadius: 34,
            padding: '44px 36px',
          }}
        >
          <div style={{ fontSize: 44, fontWeight: 900, color: '#fde047', marginBottom: 24 }}>
            🎉 ترقية المستوى + نقاط XP!
          </div>
          <div
            style={{
              width: '100%',
              height: 36,
              background: '#312e81',
              borderRadius: 18,
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${xpProgress}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #34d399 0%, #facc15 100%)',
              }}
            />
          </div>
          <div style={{ fontSize: 32, color: '#e2e8f0', marginTop: 22, fontWeight: 700 }}>
            🎁 فترة سماح مجانية 4 أشهر كاملة لكل طالب جديد
          </div>
        </div>
      </div>
    </ReelSafeFrame>
  );
};

const DeepTutorCta: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 22], [0.88, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          transform: `scale(${scale})`,
          background: '#4c1d95',
          border: '4px solid #c084fc',
          borderRadius: 36,
          padding: '48px 44px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 48, fontWeight: 900, color: '#ffffff', marginBottom: 18 }}>
          اكتشف نقاط ضعفك قبل الامتحان!
        </div>
        <div style={{ fontSize: 44, fontWeight: 800, color: '#fde047' }}>lms-yem.com</div>
      </div>
    </ReelSafeFrame>
  );
};

export const LmsYemDeepTutorReel: React.FC<DeepTutorReelProps> = ({
  audioPath = 'audio_tracks/EP05_VIRAL_01.mp3',
}) => {
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #0f172a 0%, #2e1065 55%, #0f172a 100%)',
      }}
    >
      {audioPath ? <Audio src={staticFile(audioPath)} /> : null}
      <Sequence from={0} durationInFrames={180}>
        <DeepTutorHook />
      </Sequence>
      <Sequence from={180} durationInFrames={720}>
        <DeepTutorScreen />
      </Sequence>
      <Sequence from={900} durationInFrames={480}>
        <GamificationProof />
      </Sequence>
      <Sequence from={1380} durationInFrames={420}>
        <DeepTutorCta />
      </Sequence>
    </AbsoluteFill>
  );
};
