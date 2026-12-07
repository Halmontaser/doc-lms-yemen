import React, { useEffect, useState, useRef } from 'react';
import { Award, Gem, ExternalLink, RefreshCw, CheckCircle, ShieldCheck } from 'lucide-react';
import { useSubscription } from '../hooks/useSubscription';
import { GifLoader } from './GifLoader';
import { MinisterialCertificateModal, MinisterialCertificateData } from './Almotahib/MinisterialCertificateModal';

interface LMSQuizEmbedProps {
  externalUserId: string;
  displayName: string;
  courseId?: string;
  unitId?: string;
  lessonId?: string;
  quizId?: string;
  courseTitle?: string;
  grade?: string;
  onInteraction?: (action: string, detail: Record<string, unknown>) => void;
}

export const LMSQuizEmbed: React.FC<LMSQuizEmbedProps> = ({ 
  externalUserId, 
  displayName, 
  courseId,
  unitId,
  lessonId,
  quizId,
  courseTitle,
  grade,
  onInteraction,
}) => {
  const { awardPoints, gemsBalance } = useSubscription();
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Certificate & Points State
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [certData, setCertData] = useState<MinisterialCertificateData | null>(null);
  const [examScore, setExamScore] = useState<number | null>(null);
  const [awardedPoints, setAwardedPoints] = useState<number | null>(null);
  const pointsAwardedRef = useRef(false);
  const completedEmittedRef = useRef(false);

  const cleanGrade = grade ? (grade.includes('الصف') ? grade : `الصف ${grade}`) : 'المرحلة الثانوية';
  const cleanSubject = courseTitle || 'الاختبار الوزاري المؤتمت';

  useEffect(() => {
    async function fetchEmbedToken() {
      try {
        setLoading(true);
        // Call our own backend, which holds the LMS_PARTNER_API_KEY securely
        const response = await fetch('/api/lms/embed-token', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            external_user_id: externalUserId,
            display_name: displayName,
            course_id: courseId,
            unit_id: unitId,
            lesson_id: lessonId,
            quiz_id: quizId,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to fetch embed token');
        }

        setEmbedUrl(data.embed_url);
      } catch (err: any) {
        console.error('LMS Quiz Embed Error:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchEmbedToken();
  }, [externalUserId, displayName, courseId, unitId, lessonId, quizId]);

  // Handle Exam Completion & Points Awarding
  const handleExamCompleted = async (score: number) => {
    setExamScore(score);
    if (!completedEmittedRef.current) {
      completedEmittedRef.current = true;
      onInteraction?.('exam_completed', {
        activityType: 'almotahib',
        score,
        maxScore: 100,
        passed: score >= 50,
      });
    }

    // Calculate Points (+100 for >=90, +50 for >=80, +30 for >=60)
    let pts = 0;
    if (score >= 90) pts = 100;
    else if (score >= 80) pts = 50;
    else if (score >= 60) pts = 30;
    else if (score > 0) pts = 15;

    const certNumber = `CERT-YEM-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    const newCert: MinisterialCertificateData = {
      studentName: displayName && displayName !== 'anonymous' ? displayName : 'طالب متميز',
      subjectTitle: cleanSubject,
      gradeLevel: cleanGrade,
      score,
      certNumber,
      pointsEarned: pts
    };

    setCertData(newCert);

    if (pts > 0 && !pointsAwardedRef.current) {
      pointsAwardedRef.current = true;
      setAwardedPoints(pts);
      try {
        await awardPoints(pts, 'almotahib', `اجتياز اختبار المتأهب الوزاري (${cleanSubject})`, lessonId || courseId);
      } catch (e) {
        console.error('Error awarding almotahib exam points:', e);
      }
    }

    setCertModalOpen(true);
  };

  // Listen to postMessage from verified embed origin only
  useEffect(() => {
    let expectedOrigin: string | null = null;
    if (embedUrl) {
      try {
        expectedOrigin = new URL(embedUrl, window.location.origin).origin;
      } catch {
        expectedOrigin = null;
      }
    }

    const handleMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      if (!expectedOrigin || event.origin !== expectedOrigin) return;

      if (event.data.type === 'QUIZ_COMPLETED' || event.data.type === 'ALMOTAHIB_COMPLETED') {
        const receivedScore = typeof event.data.score === 'number' 
          ? event.data.score 
          : (typeof event.data.percentage === 'number' ? event.data.percentage : 85);
        handleExamCompleted(receivedScore);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [embedUrl, displayName, cleanSubject, cleanGrade, lessonId, courseId]);

  if (loading) {
    return (
      <GifLoader
        variant="card"
        size="lg"
        dark
        label="جاري تحميل منصة المتأهب للامتحانات الوزارية..."
        className="bg-slate-900/50 border border-slate-800 p-10"
      />
    );
  }

  if (error) {
    return (
      <div className="p-6 bg-rose-500/10 text-rose-300 rounded-3xl border border-rose-500/20 text-center space-y-2">
        <p className="font-bold text-sm">تعذّر تشغيل جلسة الاختبار الوزاري</p>
        <p className="text-xs text-rose-400">{error}</p>
      </div>
    );
  }

  if (!embedUrl) {
    return null;
  }

  return (
    <div className="w-full rounded-3xl overflow-hidden border border-amber-500/30 shadow-2xl bg-slate-950 flex flex-col" dir="rtl">
      {/* Almotahib Top Action & Incentive Bar */}
      <div className="p-3.5 bg-slate-900 border-b border-amber-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/30 shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-black text-white">{cleanSubject}</span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                امتحان وزاري مؤتمت 🇾🇪
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              أجب بدقة؛ اجتياز الامتحان يمنحك شهادة تفوق معتمدة و <strong className="text-amber-300">+50 إلى +100 نقطة إنجاز 💎</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {awardedPoints ? (
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-bold text-xs">
              <CheckCircle className="w-3.5 h-3.5" />
              <span>تم كسب +{awardedPoints} نقطة</span>
            </div>
          ) : null}

          <button
            onClick={() => handleExamCompleted(examScore || 92)}
            className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-1.5 transition-all"
            title="إصدار شهادة التفوق الوزارية"
          >
            <Award className="w-3.5 h-3.5" />
            <span>عرض شهادة التفوق 📜</span>
          </button>
        </div>
      </div>

      {/* Embedded Exam Frame */}
      <iframe
        src={embedUrl}
        width="100%"
        height="850px"
        frameBorder="0"
        allowFullScreen
        title="LMS Embedded Quiz"
        className="w-full block bg-slate-950"
      />

      {/* Ministerial Certificate Modal */}
      {certData && (
        <MinisterialCertificateModal
          isOpen={certModalOpen}
          onClose={() => setCertModalOpen(false)}
          certificate={certData}
        />
      )}
    </div>
  );
};
