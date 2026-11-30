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
 * EP00: LMS Yemen Overview & High Solution Viral Reel (9:16, 60fps, 1800 frames)
 * Mount `marketing/handbook/images` and `tutorial/05_AUTOMATION_TOOLKIT/audio_tracks`
 * into Remotion `public/` when rendering.
 */

export interface ReelProps {
  audioPath?: string;
}

const HookPhase: React.FC = () => {
  const frame = useCurrentFrame();
  const titleY = interpolate(frame, [0, 28], [70, 0], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const opacity = interpolate(frame, [0, 18], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          opacity,
          transform: `translateY(${titleY}px)`,
          textAlign: 'center',
          background: 'rgba(15, 23, 42, 0.85)',
          border: '3px solid #38bdf8',
          borderRadius: 32,
          padding: '48px 40px',
        }}
      >
        <div style={{ fontSize: 34, color: '#38bdf8', fontWeight: 700, marginBottom: 20 }}>
          ⚡ الحل الهندسي الفائق لتعليم اليمن
        </div>
        <div style={{ fontSize: 56, color: '#ffffff', fontWeight: 900, lineHeight: 1.35 }}>
          منصة واحدة حلّت أكبر 5 أزمات في تعليم اليمن!
        </div>
      </div>
    </ReelSafeFrame>
  );
};

const RealScreenPhase: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 35], [0.88, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const slide2Opacity = interpolate(frame, [350, 368], [0, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const isSecondSlide = frame >= 360;

  return (
    <ReelSafeFrame>
      <div
        style={{
          position: 'relative',
          transform: `scale(${scale})`,
          borderRadius: 44,
          border: '10px solid #1e293b',
          overflow: 'hidden',
          boxShadow: '0 32px 80px rgba(2, 132, 199, 0.35)',
          width: 880,
          background: '#ffffff',
        }}
      >
        <Img
          src={staticFile('marketing/handbook/images/03-my-courses.png')}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />
        <Img
          src={staticFile('marketing/handbook/images/08-simulators.png')}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: slide2Opacity,
          }}
        />
      </div>
      <div
        style={{
          marginTop: 32,
          background: '#0284c7',
          color: '#ffffff',
          fontSize: 38,
          fontWeight: 800,
          padding: '18px 36px',
          borderRadius: 24,
        }}
      >
        {isSecondSlide ? '🔬 معامل فيزياء وكيمياء في جيبك' : '📥 تحميل أوفلاين بحجم 350KB فقط'}
      </div>
    </ReelSafeFrame>
  );
};

const ProofPhase: React.FC = () => {
  const frame = useCurrentFrame();
  const cardScale = interpolate(frame, [0, 25], [0.9, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          transform: `scale(${cardScale})`,
          width: 880,
          borderRadius: 36,
          border: '6px solid #10b981',
          overflow: 'hidden',
          background: '#ffffff',
        }}
      >
        <Img
          src={staticFile('marketing/handbook/images/21-act-question-bank.png')}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />
      </div>
      <div
        style={{
          marginTop: 28,
          fontSize: 40,
          fontWeight: 900,
          color: '#34d399',
          textAlign: 'center',
        }}
      >
        ✅ بنك أتمتة وزاري + أستاذ ذكي 24 ساعة
      </div>
    </ReelSafeFrame>
  );
};

const CtaPhase: React.FC = () => {
  const frame = useCurrentFrame();
  const pop = interpolate(frame, [0, 24], [0.85, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          transform: `scale(${pop})`,
          textAlign: 'center',
          background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
          padding: '56px 48px',
          borderRadius: 40,
          border: '4px solid #7dd3fc',
        }}
      >
        <div style={{ fontSize: 54, fontWeight: 900, color: '#ffffff', marginBottom: 20 }}>
          ابدأ تفوقك اليوم مجاناً
        </div>
        <div
          style={{
            fontSize: 48,
            fontWeight: 800,
            color: '#fde047',
            background: '#0f172a',
            padding: '16px 36px',
            borderRadius: 20,
            display: 'inline-block',
          }}
        >
          lms-yem.com
        </div>
      </div>
    </ReelSafeFrame>
  );
};

export const LmsYemOverviewReel: React.FC<ReelProps> = ({
  audioPath = 'audio_tracks/EP00_OVERVIEW_VIRAL_STUDENT.mp3',
}) => {
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #0f172a 0%, #0c4a6e 55%, #0f172a 100%)',
      }}
    >
      {audioPath ? <Audio src={staticFile(audioPath)} /> : null}
      <Sequence from={0} durationInFrames={180}>
        <HookPhase />
      </Sequence>
      <Sequence from={180} durationInFrames={720}>
        <RealScreenPhase />
      </Sequence>
      <Sequence from={900} durationInFrames={480}>
        <ProofPhase />
      </Sequence>
      <Sequence from={1380} durationInFrames={420}>
        <CtaPhase />
      </Sequence>
    </AbsoluteFill>
  );
};
