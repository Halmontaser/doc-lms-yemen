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
 * EP08: Classroom Player Light Mode & Teacher Substitute Reel (9:16, 60fps, 1800 frames)
 */

export interface ClassroomReelProps {
  audioPath?: string;
}

const ClassroomHook: React.FC = () => {
  const frame = useCurrentFrame();
  const y = interpolate(frame, [0, 26], [65, 0], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          transform: `translateY(${y}px)`,
          background: '#ffffff',
          border: '4px solid #0284c7',
          borderRadius: 34,
          padding: '46px 36px',
          textAlign: 'center',
          boxShadow: '0 24px 60px rgba(2, 132, 199, 0.2)',
        }}
      >
        <div style={{ fontSize: 34, color: '#0284c7', fontWeight: 700, marginBottom: 16 }}>
          🏫 مشغل الجلسات التفاعلية (Classroom Player)
        </div>
        <div style={{ fontSize: 50, color: '#0f172a', fontWeight: 900, lineHeight: 1.35 }}>
          مدرسة بلا معلم؟ هنا الحصة التفاعلية الكاملة!
        </div>
      </div>
    </ReelSafeFrame>
  );
};

const ClassroomScreenPhase: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 30], [0.9, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const altOpacity = interpolate(frame, [350, 368], [0, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <ReelSafeFrame>
      <div
        style={{
          position: 'relative',
          transform: `scale(${scale})`,
          width: 880,
          borderRadius: 38,
          border: '10px solid #0ea5e9',
          overflow: 'hidden',
          background: '#ffffff',
        }}
      >
        <Img
          src={staticFile('marketing/handbook/images/24-act-classroom.png')}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />
        <Img
          src={staticFile('marketing/handbook/images/classroom-test.png')}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: altOpacity,
          }}
        />
      </div>
      <div
        style={{
          marginTop: 28,
          background: '#0369a1',
          color: '#ffffff',
          fontSize: 36,
          fontWeight: 800,
          padding: '16px 34px',
          borderRadius: 22,
        }}
      >
        ☀️ وضع فاتح مريح + صوت نقي + محاكاة و3D انتقائي
      </div>
    </ReelSafeFrame>
  );
};

const ClassroomProof: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 24], [0.92, 1], {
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
          background: '#f0f9ff',
          border: '4px solid #0284c7',
          borderRadius: 34,
          padding: '44px 36px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 42, fontWeight: 900, color: '#0369a1', marginBottom: 20 }}>
          📱 يعمل على كل الأجهزة مجاناً وبخفة فائقة
        </div>
        <div style={{ fontSize: 34, color: '#334155', fontWeight: 700, lineHeight: 1.5 }}>
          شرائح تفاعلية • اختبارات مدمجة داخل الحصة • بديل عملي عند نقص الكادر التعليمي
        </div>
      </div>
    </ReelSafeFrame>
  );
};

const ClassroomCta: React.FC = () => {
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
          background: '#0284c7',
          border: '4px solid #bae6fd',
          borderRadius: 36,
          padding: '48px 44px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 48, fontWeight: 900, color: '#ffffff', marginBottom: 18 }}>
          جرب مشغل الجلسات التفاعلية الآن!
        </div>
        <div style={{ fontSize: 44, fontWeight: 800, color: '#fde047' }}>lms-yem.com</div>
      </div>
    </ReelSafeFrame>
  );
};

export const LmsYemClassroomReel: React.FC<ClassroomReelProps> = ({
  audioPath = 'audio_tracks/EP08_CLASSROOM_PLAYER_VIRAL.mp3',
}) => {
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #e0f2fe 0%, #bae6fd 55%, #f0f9ff 100%)',
      }}
    >
      {audioPath ? <Audio src={staticFile(audioPath)} /> : null}
      <Sequence from={0} durationInFrames={180}>
        <ClassroomHook />
      </Sequence>
      <Sequence from={180} durationInFrames={720}>
        <ClassroomScreenPhase />
      </Sequence>
      <Sequence from={900} durationInFrames={480}>
        <ClassroomProof />
      </Sequence>
      <Sequence from={1380} durationInFrames={420}>
        <ClassroomCta />
      </Sequence>
    </AbsoluteFill>
  );
};
