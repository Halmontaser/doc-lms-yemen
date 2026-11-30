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
 * EP06: Teacher Command Center, A4 Exam Paper & Monetization Reel (9:16, 60fps, 1800 frames)
 * Case Study: الأستاذ أحمد - معلم الفيزياء
 */

export interface TeacherReelProps {
  audioPath?: string;
}

const TeacherHook: React.FC = () => {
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
          background: 'rgba(15, 23, 42, 0.9)',
          border: '3px solid #f59e0b',
          borderRadius: 34,
          padding: '46px 36px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 34, color: '#fbbf24', fontWeight: 700, marginBottom: 16 }}>
          👨‍🏫 قصة الأستاذ أحمد — معلم الفيزياء
        </div>
        <div style={{ fontSize: 50, color: '#ffffff', fontWeight: 900, lineHeight: 1.35 }}>
          30 سؤالاً وزارياً + ورقة A4 رسمية في 60 ثانية فقط!
        </div>
      </div>
    </ReelSafeFrame>
  );
};

const TeacherScreenPhase: React.FC = () => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, 30], [0.9, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const printableOpacity = interpolate(frame, [350, 368], [0, 1], {
    easing: EASE_OUT,
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const showPrintable = frame >= 360;

  return (
    <ReelSafeFrame>
      <div
        style={{
          position: 'relative',
          transform: `scale(${scale})`,
          width: 880,
          borderRadius: 36,
          border: '8px solid #334155',
          overflow: 'hidden',
          background: '#ffffff',
        }}
      >
        <Img
          src={staticFile('marketing/handbook/images/12-teacher-dashboard.png')}
          style={{ width: '100%', height: 'auto', display: 'block' }}
        />
        <Img
          src={staticFile('marketing/handbook/images/moe_quiz_printable_a4.png')}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: printableOpacity,
          }}
        />
      </div>
      <div
        style={{
          marginTop: 28,
          background: '#d97706',
          color: '#ffffff',
          fontSize: 36,
          fontWeight: 800,
          padding: '16px 34px',
          borderRadius: 22,
        }}
      >
        {showPrintable ? '🖨️ ترويسة الوزارة + ورقة التظليل A4' : '📊 لوحة تحكم المعلم وإدارة الفصول'}
      </div>
    </ReelSafeFrame>
  );
};

const WalletMonetizationProof: React.FC = () => {
  const frame = useCurrentFrame();
  const bookingsCount = Math.floor(
    interpolate(frame, [10, 220], [1, 24], {
      easing: EASE_OUT,
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  return (
    <ReelSafeFrame>
      <div
        style={{
          width: 880,
          background: '#064e3b',
          border: '4px solid #34d399',
          borderRadius: 36,
          padding: '48px 40px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 42, fontWeight: 900, color: '#6ee7b7', marginBottom: 20 }}>
          💼 حصص تقوية مباشرة + تمكين مالي كريم
        </div>
        <div style={{ fontSize: 64, fontWeight: 900, color: '#ffffff', marginBottom: 16 }}>
          {bookingsCount} حجزاً جديداً هذا الأسبوع
        </div>
        <div style={{ fontSize: 34, color: '#d1fae5', fontWeight: 700 }}>
          انشر ملفك عبر الواتساب واستلم أرباحك عبر الحوالات المحلية
        </div>
      </div>
    </ReelSafeFrame>
  );
};

const TeacherCta: React.FC = () => {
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
          background: '#b45309',
          border: '4px solid #fde047',
          borderRadius: 36,
          padding: '48px 44px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 48, fontWeight: 900, color: '#ffffff', marginBottom: 18 }}>
          أيها المعلم اليمني، علمك ثروة!
        </div>
        <div style={{ fontSize: 44, fontWeight: 800, color: '#fef08a' }}>lms-yem.com</div>
      </div>
    </ReelSafeFrame>
  );
};

export const LmsYemTeacherReel: React.FC<TeacherReelProps> = ({
  audioPath = 'audio_tracks/EP06_TEACHER_EXAM_VIRAL.mp3',
}) => {
  return (
    <AbsoluteFill
      style={{
        background: 'linear-gradient(180deg, #0f172a 0%, #1e293b 55%, #0f172a 100%)',
      }}
    >
      {audioPath ? <Audio src={staticFile(audioPath)} /> : null}
      <Sequence from={0} durationInFrames={180}>
        <TeacherHook />
      </Sequence>
      <Sequence from={180} durationInFrames={720}>
        <TeacherScreenPhase />
      </Sequence>
      <Sequence from={900} durationInFrames={480}>
        <WalletMonetizationProof />
      </Sequence>
      <Sequence from={1380} durationInFrames={420}>
        <TeacherCta />
      </Sequence>
    </AbsoluteFill>
  );
};
