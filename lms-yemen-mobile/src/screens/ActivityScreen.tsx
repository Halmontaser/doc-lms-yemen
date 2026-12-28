import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Image, Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { colors, font, radii, spacing } from '../theme/tokens';
import { LessonActivity } from '../data/mockCourse';
import { ScreenHeader } from '../components/ScreenHeader';
import { classroomUrl, htmlLessonUrl, sampleHtmlUrl, printedPageUrlForLesson, pageRangeForLesson } from '../services/contentUrls';
import { downloadLessonOffline, getOfflineLesson, clearOfflineLesson, offlineHtmlSource, offlinePageSource, OfflineLesson } from '../services/offlinePlayer';

const FLASHCARDS = [
  { q: 'ما هو قانون السرعة؟', a: 'السرعة = المسافة ÷ الزمن' },
  { q: 'ما وحدة قياس السرعة؟', a: 'المتر لكل ثانية (م/ث)' },
  { q: 'ما الفرق بين المسافة والإزاحة؟', a: 'المسافة قياسية والإزاحة متجهة' },
  { q: 'متى تتساوى السرعة المتوسطة واللحظية؟', a: 'عندما تكون السرعة ثابتة' },
];

const QUIZ = [
  { q: 'أي مما يلي يمثل قانون السرعة؟', c: ['السرعة × الزمن', 'المسافة ÷ الزمن', 'الكتلة × التسارع', 'القوة ÷ الكتلة'], a: 1 },
  { q: 'سيارة قطعت 100 كم في ساعتين. سرعتها:', c: ['25 كم/س', '50 كم/س', '100 كم/س', '200 كم/س'], a: 1 },
  { q: 'وحدة قياس السرعة في النظام الدولي:', c: ['كم/ساعة', 'م/ث', 'نيوتن', 'جول'], a: 1 },
  { q: 'الجسم المتحرك بسرعة ثابتة سرعته اللحظية:', c: ['تساوي المتوسطة', 'أكبر منها', 'أصغر منها', 'صفر'], a: 0 },
  { q: 'المسافة كمية:', c: ['متجهة', 'قياسية', 'وزنية', 'لا تقاس'], a: 1 },
];

const SLIDES = [
  { t: 'ما هي الحركة؟', b: ['تغير موضع الجسم بالنسبة لنقطة مرجعية.', 'تقاس المسافة بالأمتار.', 'الزمن بالثواني.'] },
  { t: 'السرعة', b: ['السرعة = المسافة ÷ الزمن.', 'وحدة القياس: م/ث.', 'السرعة كمية قياسية.'] },
  { t: 'السرعة المتوسطة واللحظية', b: ['المتوسطة = المسافة الكلية ÷ الزمن الكلي.', 'اللحظية = السرعة في لحظة معينة.'] },
  { t: 'أمثلة تطبيقية', b: ['سيارة قطعت 150 كم في 3 ساعات: السرعة 50 كم/س.', 'عدّاء قطع 100 م في 10 ثوانٍ: السرعة 10 م/ث.'] },
];

const GAME = [
  { q: 'السرعة = المسافة ÷ الزمن', a: true },
  { q: 'وحدة قياس السرعة هي النيوتن', a: false },
  { q: 'المسافة كمية قياسية', a: true },
  { q: 'السرعة اللحظية دائماً أكبر من المتوسطة', a: false },
];

export const ActivityScreen: React.FC<{ activity: LessonActivity; onBack: () => void; lessonId?: string }> = ({ activity, onBack, lessonId }) => {
  return (
    <View style={styles.root}>
      <ScreenHeader title={activity.title} subtitle={activity.meta} onBack={onBack} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ActivityBody type={activity.type} lessonId={lessonId} />
      </ScrollView>
    </View>
  );
};

const ActivityBody: React.FC<{ type: LessonActivity['type']; lessonId?: string }> = ({ type, lessonId }) => {
  switch (type) {
    case 'video': return <VideoMock />;
    case 'classroom': return <ClassroomMock lessonId={lessonId} />;
    case 'pages': return <PagesMock lessonId={lessonId} />;
    case 'html': return <HtmlMock lessonId={lessonId} />;
    case 'slides': return <SlidesMock />;
    case 'flashcards': return <FlashcardsMock />;
    case 'simulation': return <SimulationMock />;
    case 'game': return <GameMock />;
    case 'exercises': return <ExercisesMock />;
    case 'quiz': return <QuizMock />;
    case 'challenge': return <ChallengeMock />;
    case 'solutions': return <SolutionsMock />;
    case 'exam': return <ExamMock />;
    case 'tutor': return <TutorMock />;
    case 'notes': return <NotesMock />;
    case 'party': return <PartyMock />;
    case 'contentreader': return <ContentReaderMock />;
    case 'questionbank': return <QuestionBankMock />;
    case 'whiteboard': return <WhiteboardMock />;
    case 'engyup': return <EngyupMock />;
    case 'offline': return <OfflineMock lessonId={lessonId} />;
    default: return null;
  }
};

const VideoMock: React.FC = () => {
  const [idx, setIdx] = useState(0);
  const video = YT_VIDEOS[idx];
  return (
    <View>
      <View style={styles.ytWrap}>
        <WebView
          source={{ uri: 'https://www.youtube.com/embed/' + video.id + '?rel=0&modestbranding=1' }}
          style={styles.webview}
          allowsFullscreenVideo
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={['*']}
        />
      </View>
      <View style={styles.betweenRow}>
        <Text style={[styles.dimSmall, { flex: 1, marginLeft: 8 }]} numberOfLines={1}>{video.title}</Text>
        <TouchableOpacity style={styles.miniBtn} onPress={() => Linking.openURL('https://www.youtube.com/watch?v=' + video.id)}>
          <Text style={styles.miniBtnText}>فتح على يوتيوب ↗</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.sectionTitle}>قائمة التشغيل</Text>
      {YT_VIDEOS.map((v, i) => (
        <TouchableOpacity key={v.id} style={[styles.miniItem, i === idx && styles.miniItemActive]} onPress={() => setIdx(i)} activeOpacity={0.8}>
          <Text style={[styles.miniItemText, i === idx && styles.miniItemTextActive]}>{i + 1}. {v.title} ▶</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

const ClassroomMock: React.FC<{ lessonId?: string }> = ({ lessonId }) => {
  const [joined, setJoined] = useState(false);
  const [mic, setMic] = useState(true);
  const [hand, setHand] = useState(false);
  const url = classroomUrl(lessonId || 'phy10-u2-l2');
  if (!joined) {
    return (
      <View>
        <View style={[styles.heroBox, { backgroundColor: 'rgba(16,185,129,0.10)', borderColor: 'rgba(16,185,129,0.35)' }]}>
          <Text style={styles.bigEmoji}>🏫</Text>
          <Text style={styles.heroTitle}>الحصة الافتراضية</Text>
          <Text style={styles.heroBody}>الفصل الافتراضي OpenMAIC — بث مباشر مع المعلم.</Text>
          <TouchableOpacity style={styles.greenBtn} activeOpacity={0.85} onPress={() => setJoined(true)}><Text style={styles.greenBtnText}>▶ دخول القاعة</Text></TouchableOpacity>
        </View>
        <Text style={styles.sectionTitle}>الحضور</Text>
        <View style={styles.chipsRow}>
          {['👩‍🏫 المعلم', '28 طالب', '🎙️ صوت', '📶 خفيف'].map((c) => <View key={c} style={styles.chip}><Text style={styles.chipText}>{c}</Text></View>)}
        </View>
      </View>
    );
  }
  return (
    <View>
      <View style={styles.phetWrap}><WebView source={{ uri: url }} style={styles.webview} javaScriptEnabled domStorageEnabled allowsFullscreenVideo originWhitelist={['*']} /></View>
      <View style={styles.betweenRow}>
        <Text style={[styles.dimSmall, { flex: 1, marginLeft: 8 }]} numberOfLines={1}>الفصل الافتراضي OpenMAIC</Text>
        <TouchableOpacity style={styles.miniBtn} onPress={() => Linking.openURL(url)}><Text style={styles.miniBtnText}>فتح في المتصفح ↗</Text></TouchableOpacity>
      </View>
      <View style={styles.chipsRow}>
        <TouchableOpacity style={[styles.chip, mic && styles.chipActive]} onPress={() => setMic(!mic)}><Text style={[styles.chipText, mic && { color: colors.sky }]}>{mic ? '🎙️ الميكروفون' : '🔇 الميكروفون'}</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.chip, hand && styles.chipActive]} onPress={() => setHand(!hand)}><Text style={[styles.chipText, hand && { color: colors.sky }]}>{hand ? '✋ يدك مرفوعة' : 'ارفع يدك'}</Text></TouchableOpacity>
        <TouchableOpacity style={styles.chip} onPress={() => { setJoined(false); setHand(false); }}><Text style={styles.chipText}>🚪 مغادرة القاعة</Text></TouchableOpacity>
      </View>
      <View style={styles.gameQ}><Text style={styles.gameQText}>👩‍🏫 المعلم: راجعوا قانون السرعة قبل بدء الشرح.</Text></View>
    </View>
  );
};

const BOOK_PAGES = [36, 37, 38, 39, 40, 41, 42];
const BOOK_BASE = 'https://pub-82c5ce36837a4c7e8093a3bb8ff74057.r2.dev/phy10/u2/l2';
const bookPageUrl = (n: number) => BOOK_BASE + '/page-' + n + '-w900.webp';
const YT_VIDEOS = [
  { id: 'ZJIz_otgprw', title: 'الحركة في خط مستقيم — الجزء الأول' },
  { id: 'yAaFyyRYIq0', title: 'حل معادلات الحركة بسهولة' },
];
const PHET_URL = 'https://phet.colorado.edu/sims/html/forces-and-motion-basics/latest/forces-and-motion-basics_all.html?locale=ar';

const PagesMock: React.FC<{ lessonId?: string }> = ({ lessonId }) => {
  const range = lessonId ? pageRangeForLesson(lessonId) : null;
  const pages = range ? Array.from({ length: range.end - range.start + 1 }, (_, k) => range.start + k) : BOOK_PAGES;
  const [i, setI] = useState(0);
  const pageNum = pages[i] || 36;
  const endPage = range ? range.end : 42;
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState<OfflineLesson | null>(null);
  useEffect(() => { if (lessonId) getOfflineLesson(lessonId).then(setOffline); }, [lessonId]);
  return (
    <View>
      <View style={styles.bookFrame}>
        <Image
          source={offlinePageSource(offline, lessonId || 'phy10-u2-l2', pageNum)}
          style={styles.bookImage}
          resizeMode="contain"
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
        />
        {loading && <Text style={styles.dimSmall}>جاري تحميل صفحة الكتاب...</Text>}
      </View>
      <View style={styles.betweenRow}>
        <TouchableOpacity style={styles.miniBtn} onPress={() => setI(Math.max(0, i - 1))}><Text style={styles.miniBtnText}>‹ السابق</Text></TouchableOpacity>
        <Text style={styles.dimSmall}>صفحة {pageNum} / {endPage}</Text>
        <TouchableOpacity style={styles.miniBtn} onPress={() => setI(Math.min(pages.length - 1, i + 1))}><Text style={styles.miniBtnText}>التالي ›</Text></TouchableOpacity>
      </View>
      <Text style={styles.mediaCaption}>الكتاب المدرسي الرسمي — الفيزياء للصف العاشر · وحدة الحركة على خط مستقيم</Text>
    </View>
  );
};

const HtmlMock: React.FC<{ lessonId?: string }> = ({ lessonId }) => {
  const url = lessonId ? (htmlLessonUrl(lessonId) || sampleHtmlUrl()) : sampleHtmlUrl();
  const [offline, setOffline] = useState<OfflineLesson | null>(null);
  useEffect(() => { if (lessonId) getOfflineLesson(lessonId).then(setOffline); }, [lessonId]);
  return (
    <View>
      <View style={styles.phetWrap}><WebView source={offlineHtmlSource(offline, url)} style={styles.webview} javaScriptEnabled domStorageEnabled originWhitelist={['*']} /></View>
      <View style={styles.betweenRow}>
        <Text style={[styles.dimSmall, { flex: 1, marginLeft: 8 }]} numberOfLines={1}>الدرس التفاعلي الرسمي — فيزياء 10</Text>
        <TouchableOpacity style={styles.miniBtn} onPress={() => Linking.openURL(url)}><Text style={styles.miniBtnText}>فتح في المتصفح ↗</Text></TouchableOpacity>
      </View>
      <View style={styles.checkBox}>
        <Text style={styles.checkTitle}>تحقق من فهمك:</Text>
        <Text style={styles.checkText}>إذا قطعت سيارة 100 كم في ساعتين، فما سرعتها؟</Text>
        <Text style={styles.answerText}>الإجابة: 50 كم/ساعة ✅</Text>
      </View>
    </View>
  );
};

const SlidesMock: React.FC = () => {
  const [i, setI] = useState(0);
  const s = SLIDES[i];
  return (
    <View>
      <View style={styles.slideBox}>
        <Text style={styles.slideCount}>{i + 1} / {SLIDES.length}</Text>
        <Text style={styles.slideTitle}>{s.t}</Text>
        {s.b.map((b) => <Text key={b} style={styles.slideBullet}>• {b}</Text>)}
      </View>
      <View style={styles.betweenRow}>
        <TouchableOpacity style={styles.miniBtn} onPress={() => setI((i - 1 + SLIDES.length) % SLIDES.length)}><Text style={styles.miniBtnText}>‹ السابق</Text></TouchableOpacity>
        <Text style={styles.dimSmall}>عرض تقديمي</Text>
        <TouchableOpacity style={styles.miniBtn} onPress={() => setI((i + 1) % SLIDES.length)}><Text style={styles.miniBtnText}>التالي ›</Text></TouchableOpacity>
      </View>
    </View>
  );
};

const FlashcardsMock: React.FC = () => {
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const c = FLASHCARDS[i];
  return (
    <View>
      <TouchableOpacity style={[styles.flashcard, flipped && styles.flashcardBack]} onPress={() => setFlipped(!flipped)} activeOpacity={0.85}>
        <Text style={styles.flashEmoji}>🃏</Text>
        <Text style={[styles.flashTitle, flipped && { color: colors.gold }]}>{flipped ? c.a : c.q}</Text>
        <Text style={styles.dimSmall}>اضغط لقلب البطاقة</Text>
      </TouchableOpacity>
      <View style={styles.betweenRow}>
        <TouchableOpacity style={styles.miniBtn} onPress={() => { setI((i - 1 + FLASHCARDS.length) % FLASHCARDS.length); setFlipped(false); }}><Text style={styles.miniBtnText}>‹ السابق</Text></TouchableOpacity>
        <Text style={styles.dimSmall}>{i + 1} / {FLASHCARDS.length}</Text>
        <TouchableOpacity style={styles.miniBtn} onPress={() => { setI((i + 1) % FLASHCARDS.length); setFlipped(false); }}><Text style={styles.miniBtnText}>التالي ›</Text></TouchableOpacity>
      </View>
    </View>
  );
};

const SimulationMock: React.FC = () => {
  const [speed, setSpeed] = useState(5);
  return (
    <View>
      <View style={styles.phetWrap}>
        <WebView source={{ uri: PHET_URL }} style={styles.webview} javaScriptEnabled domStorageEnabled allowsFullscreenVideo originWhitelist={['*']} />
      </View>
      <View style={styles.betweenRow}>
        <Text style={[styles.dimSmall, { flex: 1, marginLeft: 8 }]}>مختبر PhET التفاعلي — القوى والحركة</Text>
        <TouchableOpacity style={styles.miniBtn} onPress={() => Linking.openURL('https://phet.colorado.edu/ar/simulations/forces-and-motion-basics')}>
          <Text style={styles.miniBtnText}>فتح في نافذة جديدة ↗</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.sectionTitle}>تجربة سريعة: السرعة</Text>
      <View style={[styles.heroBox, { backgroundColor: 'rgba(16,185,129,0.10)', borderColor: 'rgba(16,185,129,0.35)' }]}>
        <Text style={styles.heroBody}>غيّر السرعة ولاحظ حركة الكرة على المسار.</Text>
        <View style={styles.simTrack}><View style={[styles.simBall, { width: `${speed * 8}%` }]} /></View>
        <Text style={styles.dimSmall}>السرعة الحالية: {speed} م/ث</Text>
        <View style={styles.chipsRow}>
          {[2, 5, 8, 10].map((v) => (
            <TouchableOpacity key={v} style={[styles.chip, speed === v && styles.chipActive]} onPress={() => setSpeed(v)}>
              <Text style={[styles.chipText, speed === v && { color: colors.sky }]}>{v} م/ث</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const GameMock: React.FC = () => {
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState('');
  const cur = GAME[i];
  const answer = (v: boolean) => {
    const ok = v === cur.a;
    if (ok) setScore(score + 10);
    setMsg(ok ? '✅ إجابة صحيحة! +10' : '❌ إجابة خاطئة');
    setI((i + 1) % GAME.length);
  };
  return (
    <View style={styles.card}>
      <View style={styles.betweenRow}><Text style={styles.skyBold}>🎮 تحدي السرعة</Text><Text style={styles.skyBold}>النقاط: {score}</Text></View>
      <View style={styles.gameQ}><Text style={styles.gameQText}>{cur.q}</Text></View>
      <View style={styles.rowGap}>
        <TouchableOpacity style={[styles.greenBtn, { flex: 1 }]} onPress={() => answer(true)}><Text style={styles.greenBtnText}>صحيح</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.redBtn, { flex: 1 }]} onPress={() => answer(false)}><Text style={styles.redBtnText}>خطأ</Text></TouchableOpacity>
      </View>
      {msg !== '' && <Text style={styles.feedbackText}>{msg}</Text>}
    </View>
  );
};

const EXERCISES = [
  { q: 'احسب سرعة سيارة قطعت 150 كم في 3 ساعات.', a: 'الحل: ع = 150 ÷ 3 = 50 كم/ساعة' },
  { q: 'جسم تحرك بسرعة 10 م/ث لمدة 5 ثوانٍ. احسب المسافة.', a: 'الحل: ف = ع × ز = 10 × 5 = 50 متراً' },
  { q: 'متى تتساوى السرعة المتوسطة مع السرعة اللحظية؟', a: 'الحل: عندما تكون السرعة ثابتة خلال الحركة' },
];

const RevealCard: React.FC<{ title: string; solution: string }> = ({ title, solution }) => {
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>{title}</Text>
      <TouchableOpacity style={styles.miniBtn} onPress={() => setShown(!shown)}><Text style={styles.miniBtnText}>{shown ? 'إخفاء الحل' : 'اعرض الحل'}</Text></TouchableOpacity>
      {shown && <View style={styles.solutionBox}><Text style={styles.solutionText}>{solution}</Text></View>}
    </View>
  );
};

const ExercisesMock: React.FC = () => (
  <View>
    {EXERCISES.map((e, i) => <RevealCard key={i} title={(i + 1) + '. ' + e.q} solution={e.a} />)}
  </View>
);

const QuizMock: React.FC = () => {
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);
  if (done) {
    const pct = Math.round((score / QUIZ.length) * 100);
    return (
      <View style={styles.card}>
        <Text style={styles.bigEmoji}>🏆</Text>
        <Text style={styles.heroTitle}>نتيجتك: {score} / {QUIZ.length}</Text>
        <Text style={styles.heroBody}>نسبة الإتقان: {pct}% · نقاط مكتسبة: {score * 5}</Text>
        <TouchableOpacity style={styles.goldBtn} onPress={() => { setI(0); setScore(0); setSelected(null); setDone(false); }}><Text style={styles.goldBtnText}>إعادة الاختبار</Text></TouchableOpacity>
      </View>
    );
  }
  const q = QUIZ[i];
  const choose = (idx: number) => { if (selected !== null) return; setSelected(idx); if (idx === q.a) setScore(score + 1); };
  const next = () => { if (i + 1 >= QUIZ.length) setDone(true); else { setI(i + 1); setSelected(null); } };
  return (
    <View>
      <Text style={styles.quizProgress}>السؤال {i + 1} من {QUIZ.length}</Text>
      <Text style={styles.quizQ}>{q.q}</Text>
      {q.c.map((c, idx) => {
        const isCorrect = selected !== null && idx === q.a;
        const isWrong = selected === idx && idx !== q.a;
        return (
          <TouchableOpacity key={c} style={[styles.choice, isCorrect && styles.choiceCorrect, isWrong && styles.choiceWrong]} onPress={() => choose(idx)} activeOpacity={0.8}>
            <Text style={styles.choiceText}>{c}</Text>
          </TouchableOpacity>
        );
      })}
      {selected !== null && <Text style={styles.feedbackText}>{selected === q.a ? '✅ إجابة صحيحة! +5 نقاط' : '❌ الإجابة الصحيحة: ' + q.c[q.a]}</Text>}
      {selected !== null && <TouchableOpacity style={styles.goldBtn} onPress={next}><Text style={styles.goldBtnText}>{i + 1 >= QUIZ.length ? 'عرض النتيجة' : 'السؤال التالي'}</Text></TouchableOpacity>}
    </View>
  );
};

const CHALLENGE = [
  { q: 'ما وحدة قياس السرعة؟', c: ['كم/ساعة', 'م/ث', 'نيوتن', 'جول'], a: 1 },
  { q: 'السرعة = المسافة ÷ الزمن', c: ['صح', 'خطأ', 'أحياناً', 'لا شيء'], a: 0 },
  { q: 'سيارة قطعت 100 كم في ساعتين، سرعتها:', c: ['25 كم/س', '50 كم/س', '100 كم/س', '200 كم/س'], a: 1 },
];

const ChallengeMock: React.FC = () => {
  const [started, setStarted] = useState(false);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(45);
  const [selected, setSelected] = useState<number | null>(null);
  useEffect(() => {
    if (!started || idx >= CHALLENGE.length) return;
    if (time <= 0) { setStarted(false); return; }
    const id = setTimeout(() => setTime((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [started, time, idx]);
  const start = () => { setStarted(true); setIdx(0); setScore(0); setTime(45); setSelected(null); };
  if (!started) {
    return (
      <View style={styles.card}>
        <View style={styles.betweenRow}><Text style={styles.skyBold}>🏆 تحدي تنافسي</Text><Text style={styles.skyBold}>⏱️ 00:45</Text></View>
        <Text style={styles.cardBody}>أجب بأسرع وقت وتصدّر لوحة المتصدرين!</Text>
        <View style={[styles.miniItem, styles.miniItemActive]}><Text style={styles.miniItemTextActive}>1. أحمد — 120 نقطة</Text></View>
        <View style={styles.miniItem}><Text style={styles.miniItemText}>2. سارة — 100 نقطة</Text></View>
        <View style={styles.miniItem}><Text style={styles.miniItemText}>3. أنت — 80 نقطة</Text></View>
        <TouchableOpacity style={styles.goldBtn} onPress={start}><Text style={styles.goldBtnText}>▶ ابدأ التحدي</Text></TouchableOpacity>
      </View>
    );
  }
  if (idx >= CHALLENGE.length) {
    return (
      <View style={styles.card}>
        <Text style={styles.bigEmoji}>🏆</Text>
        <Text style={styles.heroTitle}>انتهى التحدي!</Text>
        <Text style={styles.heroBody}>نتيجتك: {score} نقطة</Text>
        <TouchableOpacity style={styles.goldBtn} onPress={start}><Text style={styles.goldBtnText}>تحدٍ جديد</Text></TouchableOpacity>
      </View>
    );
  }
  const q = CHALLENGE[idx];
  const choose = (i: number) => { if (selected !== null) return; setSelected(i); if (i === q.a) setScore(score + 20); };
  return (
    <View style={styles.card}>
      <View style={styles.betweenRow}><Text style={styles.skyBold}>🏆 تحدي تنافسي</Text><Text style={styles.skyBold}>⏱️ {time}ث · النقاط: {score}</Text></View>
      <Text style={styles.quizQ}>{idx + 1}. {q.q}</Text>
      {q.c.map((c, i) => (
        <TouchableOpacity key={c} style={[styles.choice, selected !== null && i === q.a && styles.choiceCorrect, selected === i && i !== q.a && styles.choiceWrong]} onPress={() => choose(i)} activeOpacity={0.8}>
          <Text style={styles.choiceText}>{c}</Text>
        </TouchableOpacity>
      ))}
      {selected !== null && <Text style={styles.feedbackText}>{selected === q.a ? '✅ صحيح! +20 نقطة' : '❌ الإجابة الصحيحة: ' + q.c[q.a]}</Text>}
      {selected !== null && <TouchableOpacity style={styles.goldBtn} onPress={() => { setIdx(idx + 1); setSelected(null); }}><Text style={styles.goldBtnText}>{idx + 1 >= CHALLENGE.length ? 'عرض النتيجة' : 'السؤال التالي'}</Text></TouchableOpacity>}
    </View>
  );
};

const SOLUTIONS = [
  { q: 'جسم يتحرك بسرعة 10 م/ث لمدة 5 ثوانٍ. احسب المسافة.', a: 'ف = ع × ز = 10 × 5 = 50 متراً' },
  { q: 'سيارة قطعت 200 كم في 4 ساعات. احسب سرعتها.', a: 'ع = 200 ÷ 4 = 50 كم/ساعة' },
  { q: 'عدّاء قطع 100 م في 10 ثوانٍ. احسب سرعته.', a: 'ع = 100 ÷ 10 = 10 م/ث' },
];

const SolutionsMock: React.FC = () => (
  <View>
    {SOLUTIONS.map((s, i) => <RevealCard key={i} title={'مسألة ' + (i + 1) + ': ' + s.q} solution={s.a} />)}
  </View>
);

const EXAM_SAMPLE = { q: 'ما هي وحدة قياس السرعة في النظام الدولي؟', c: ['كم/ساعة', 'م/ث', 'نيوتن', 'جول'], a: 1 };

const ExamMock: React.FC = () => {
  const [started, setStarted] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  if (!started) {
    return (
      <View style={styles.card}>
        <Text style={styles.bigEmoji}>🎓</Text>
        <Text style={styles.heroTitle}>الاختبار الوزاري المتأهب</Text>
        <Text style={styles.heroBody}>20 سؤالاً · 30 دقيقة · 50 نقطة · يشمل جميع دروس الوحدة.</Text>
        <View style={styles.miniItem}><Text style={styles.miniItemText}>✅ الأسئلة الموضوعية: 15</Text></View>
        <View style={styles.miniItem}><Text style={styles.miniItemText}>✍️ الأسئلة المقالية: 5</Text></View>
        <TouchableOpacity style={styles.goldBtn} onPress={() => { setStarted(true); setSelected(null); }}><Text style={styles.goldBtnText}>▶ بدء الاختبار</Text></TouchableOpacity>
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.betweenRow}><Text style={styles.skyBold}>السؤال 1 من 20</Text><Text style={styles.skyBold}>⏱️ 29:41</Text></View>
      <Text style={styles.quizQ}>{EXAM_SAMPLE.q}</Text>
      {EXAM_SAMPLE.c.map((c, idx) => (
        <TouchableOpacity key={c} style={[styles.choice, selected !== null && idx === EXAM_SAMPLE.a && styles.choiceCorrect, selected === idx && idx !== EXAM_SAMPLE.a && styles.choiceWrong]} onPress={() => setSelected(idx)} activeOpacity={0.8}>
          <Text style={styles.choiceText}>{c}</Text>
        </TouchableOpacity>
      ))}
      {selected !== null && <Text style={styles.feedbackText}>{selected === EXAM_SAMPLE.a ? '✅ إجابة صحيحة' : '❌ الإجابة الصحيحة: ' + EXAM_SAMPLE.c[EXAM_SAMPLE.a]}</Text>}
      <TouchableOpacity style={styles.goldBtn} onPress={() => setStarted(false)}><Text style={styles.goldBtnText}>إنهاء المعاينة</Text></TouchableOpacity>
    </View>
  );
};

const TUTOR_QUICK = ['اشرح قانون السرعة', 'أعطني مثالاً', 'اختبرني', 'ما هو التسارع؟'];

function tutorReply(text: string): string {
  const s = text.toLowerCase();
  if (s.includes('تسارع')) return 'التسارع هو تغير السرعة خلال وحدة الزمن: ت = (ع₂ − ع₁) ÷ ز. وحدته م/ث². عندما تزيد السرعة يكون التسارع موجباً، وعندما تقل يكون سالباً.';
  if (s.includes('اختبر')) return 'سؤال سريع: سيارة قطعت 150 كم في 3 ساعات. ما سرعتها؟ اكتب إجابتك وسأصححها لك. 💡';
  if (s.includes('مثال')) return 'مثال: سيارة قطعت 100 كم في ساعتين. السرعة = المسافة ÷ الزمن = 100 ÷ 2 = 50 كم/ساعة.';
  if (s.includes('سرعة') || s.includes('قانون')) return 'قانون السرعة: السرعة = المسافة ÷ الزمن (ع = ف ÷ ز). وحدتها في النظام الدولي المتر لكل ثانية (م/ث). مثال: جسم قطع 20 م في 4 ثوانٍ → ع = 20 ÷ 4 = 5 م/ث.';
  if (s.includes('مسافة')) return 'المسافة = السرعة × الزمن (ف = ع × ز). إذا تحرك جسم بسرعة 10 م/ث لمدة 5 ثوانٍ فالمسافة = 10 × 5 = 50 متراً.';
  if (s.includes('زمن')) return 'الزمن = المسافة ÷ السرعة (ز = ف ÷ ع). مثال: سيارة قطعت 200 كم بسرعة 50 كم/س ← الزمن = 200 ÷ 50 = 4 ساعات.';
  if (s.includes('نيوتن')) return 'قوانين نيوتن: 1) الجسم الساكن يبقى ساكناً ما لم تؤثر عليه قوة. 2) القوة = الكتلة × التسارع (ق = ك × ت). 3) لكل فعل رد فعل مساوٍ له في المقدار ومضاد في الاتجاه.';
  if (s.includes('حركة')) return 'الحركة هي تغير موضع الجسم بالنسبة لنقطة مرجعية مع مرور الزمن. أهم مفاهيمها: الإزاحة، السرعة، والتسارع.';
  return 'سؤال جيد! أنا متخصص في درس الحركة على خط مستقيم: السرعة، المسافة، الزمن، التسارع وقوانين نيوتن. اختر أحد الأسئلة السريعة أو أعد صياغة سؤالك.';
}

const TutorMock: React.FC = () => {
  const [messages, setMessages] = useState<{ role: 'ai' | 'user'; text: string }[]>([
    { role: 'ai', text: '👋 مرحباً! أنا المعلم الذكي. اسألني عن الحركة والسرعة، أو اختر سؤالاً سريعاً.' },
  ]);
  const [input, setInput] = useState('');
  const send = (preset?: string) => {
    const q = (preset ?? input).trim();
    if (!q) return;
    setMessages((m) => [...m, { role: 'user', text: q }, { role: 'ai', text: tutorReply(q) }]);
    setInput('');
  };
  return (
    <View>
      <ScrollView style={styles.tutorMessages} nestedScrollEnabled>
        {messages.map((m, i) => (
          <View key={i} style={[styles.bubble, m.role === 'user' ? styles.bubbleUser : styles.bubbleAi]}>
            <Text style={styles.bubbleText}>{m.text}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.chatInput}>
        <TextInput style={styles.chatField} placeholder="اكتب سؤالك..." placeholderTextColor={colors.textDim} value={input} onChangeText={setInput} onSubmitEditing={() => send()} textAlign="right" />
        <TouchableOpacity style={styles.miniBtn} onPress={() => send()}><Text style={styles.miniBtnText}>إرسال</Text></TouchableOpacity>
      </View>
      <View style={styles.chipsRow}>
        {TUTOR_QUICK.map((q) => (
          <TouchableOpacity key={q} style={styles.chip} onPress={() => send(q)}><Text style={styles.chipText}>{q}</Text></TouchableOpacity>
        ))}
      </View>
    </View>
  );
};

const NotesMock: React.FC = () => {
  const [text, setText] = useState('السرعة = المسافة ÷ الزمن. تذكر تحويل الوحدات إلى المتر والثانية.');
  const [saved, setSaved] = useState(false);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>📝 ملاحظاتي على الدرس</Text>
      <TextInput style={styles.notesArea} multiline value={text} onChangeText={(v) => { setText(v); setSaved(false); }} textAlign="right" />
      {saved && <Text style={styles.savedText}>✅ تم حفظ الملاحظة</Text>}
      <TouchableOpacity style={styles.miniBtnGold} onPress={() => setSaved(true)}><Text style={styles.miniBtnGoldText}>حفظ الملاحظة</Text></TouchableOpacity>
    </View>
  );
};

const PartyMock: React.FC = () => {
  const [joined, setJoined] = useState(false);
  const [mic, setMic] = useState(true);
  const [hand, setHand] = useState(false);
  const [messages, setMessages] = useState<{ who: string; text: string }[]>([]);
  const [input, setInput] = useState('');
  const join = () => {
    setJoined(true);
    if (messages.length === 0) {
      setMessages([
        { who: 'سارة', text: 'أهلاً بك! نراجع قانون السرعة الآن.' },
        { who: 'أحمد', text: 'تفضّل بكتابة ملاحظاتك أو اسأل.' },
      ]);
    }
  };
  const send = () => {
    const q = input.trim();
    if (!q) return;
    setMessages((m) => [...m, { who: 'أنت', text: q }, { who: 'المعلم', text: 'أحسنت! هذه ملاحظة مهمة، سنراجعها معاً.' }]);
    setInput('');
  };
  if (!joined) {
    return (
      <View style={styles.card}>
        <Text style={styles.bigEmoji}>🎉</Text>
        <Text style={styles.heroTitle}>سهرة مذاكرة جماعية</Text>
        <Text style={styles.heroBody}>3 أصدقاء يذاكرون الآن · غرفة صوتية خفيفة على البيانات.</Text>
        <View style={styles.chipsRow}>
          {['👥 4 أعضاء', '🎙️ صوتي', '📶 خفيف'].map((c) => <View key={c} style={styles.chip}><Text style={styles.chipText}>{c}</Text></View>)}
        </View>
        <TouchableOpacity style={styles.goldBtn} onPress={join}><Text style={styles.goldBtnText}>▶ انضم للسهرة</Text></TouchableOpacity>
      </View>
    );
  }
  return (
    <View style={styles.card}>
      <View style={styles.betweenRow}><Text style={styles.skyBold}>🎉 سهرة مذاكرة — مباشر</Text><Text style={styles.skyBold}>🟢 4 أعضاء</Text></View>
      <View style={styles.chipsRow}>
        {['🧑‍🎓 أحمد', '👩‍🎓 سارة', '🧑‍🎓 خالد', '👩‍🏫 المعلم'].map((c) => <View key={c} style={styles.chip}><Text style={styles.chipText}>{c}</Text></View>)}
      </View>
      <View style={styles.chipsRow}>
        <TouchableOpacity style={[styles.chip, mic && styles.chipActive]} onPress={() => setMic(!mic)}><Text style={[styles.chipText, mic && { color: colors.sky }]}>{mic ? '🎙️ الميكروفون مفتوح' : '🔇 الميكروفون مكتوم'}</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.chip, hand && styles.chipActive]} onPress={() => setHand(!hand)}><Text style={[styles.chipText, hand && { color: colors.sky }]}>{hand ? '✋ يدك مرفوعة' : 'ارفع يدك'}</Text></TouchableOpacity>
        <TouchableOpacity style={styles.chip} onPress={() => setJoined(false)}><Text style={styles.chipText}>🚪 مغادرة</Text></TouchableOpacity>
      </View>
      <View style={styles.gameQ}><Text style={styles.gameQText}>الجميع يراجع: السرعة = المسافة ÷ الزمن</Text></View>
      <ScrollView style={styles.tutorMessages} nestedScrollEnabled>
        {messages.map((m, i) => (
          <View key={i} style={[styles.bubble, m.who === 'أنت' ? styles.bubbleUser : styles.bubbleAi]}>
            <Text style={styles.bubbleText}>{m.who === 'أنت' ? '🧑‍🎓 أنت: ' : '💬 ' + m.who + ': '}{m.text}</Text>
          </View>
        ))}
      </ScrollView>
      <View style={styles.chatInput}>
        <TextInput style={styles.chatField} placeholder="اكتب رسالة..." placeholderTextColor={colors.textDim} value={input} onChangeText={setInput} onSubmitEditing={send} textAlign="right" />
        <TouchableOpacity style={styles.miniBtn} onPress={send}><Text style={styles.miniBtnText}>إرسال</Text></TouchableOpacity>
      </View>
    </View>
  );
};

const QB = [
  { q: 'ما وحدة قياس السرعة في النظام الدولي؟', a: 'المتر لكل ثانية (م/ث)' },
  { q: 'إذا قطعت سيارة 100 كم في ساعتين فما سرعتها؟', a: '50 كم/ساعة' },
  { q: 'متى تتساوى السرعة المتوسطة مع اللحظية؟', a: 'عندما تكون السرعة ثابتة' },
];

const ContentReaderMock: React.FC = () => {
  const [size, setSize] = useState(16);
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>مذكرة الدرس: الحركة في خط مستقيم</Text>
      <View style={styles.chipsRow}>
        {[14, 16, 18, 20].map((s) => (
          <TouchableOpacity key={s} style={[styles.chip, size === s && styles.chipActive]} onPress={() => setSize(s)}>
            <Text style={[styles.chipText, size === s && { color: colors.sky }]}>A{s}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={[styles.readerText, { fontSize: size }]}>الحركة هي تغير موضع الجسم بالنسبة لنقطة مرجعية مع مرور الزمن. أهم مفاهيمها: الإزاحة، السرعة، والتسارع. السرعة = المسافة ÷ الزمن.</Text>
    </View>
  );
};

const QuestionBankMock: React.FC = () => {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <View>
      {QB.map((q, i) => (
        <View key={i} style={styles.card}>
          <Text style={styles.cardTitle}>{i + 1}. {q.q}</Text>
          <TouchableOpacity style={styles.miniBtn} onPress={() => setOpen(open === i ? null : i)}>
            <Text style={styles.miniBtnText}>{open === i ? "إخفاء الحل" : "اعرض الحل"}</Text>
          </TouchableOpacity>
          {open === i && <View style={styles.solutionBox}><Text style={styles.solutionText}>{q.a}</Text></View>}
        </View>
      ))}
    </View>
  );
};

const WhiteboardMock: React.FC = () => {
  const [color, setColor] = useState("#38BDF8");
  const [cleared, setCleared] = useState(false);
  const colors = ["#38BDF8", "#FBBF24", "#F43F5E", "#34D399", "#FFFFFF"];
  return (
    <View style={styles.board}>
      {!cleared ? (
        <View style={styles.boardStrokes}>
          <Text style={[styles.boardText, { color }]}>ع = ف ÷ ز</Text>
          <View style={[styles.boardLine, { backgroundColor: color }]} />
        </View>
      ) : <Text style={styles.boardEmpty}>تم مسح السبورة</Text>}
      <View style={styles.chipsRow}>
        {colors.map((c) => <TouchableOpacity key={c} style={[styles.swatch, { backgroundColor: c }, color === c && styles.swatchActive]} onPress={() => { setColor(c); setCleared(false); }} />)}
        <TouchableOpacity style={styles.miniBtn} onPress={() => setCleared(!cleared)}><Text style={styles.miniBtnText}>{cleared ? "استعادة" : "مسح"}</Text></TouchableOpacity>
      </View>
    </View>
  );
};

const EngyupMock: React.FC = () => (
  <View style={styles.card}>
    <Text style={styles.bigEmoji}>🧪</Text>
    <Text style={styles.heroTitle}>عارض Engyup</Text>
    <Text style={styles.heroBody}>محتوى تفاعلي خارجي جاهز للعرض.</Text>
    <TouchableOpacity style={styles.goldBtn} onPress={() => Linking.openURL("https://engyup.com")}><Text style={styles.goldBtnText}>فتح العارض ↗</Text></TouchableOpacity>
  </View>
);
const OfflineMock: React.FC<{ lessonId?: string }> = ({ lessonId }) => {
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const start = async () => {
    setProgress(0); setDone(false);
    if (!lessonId) { setProgress(100); setDone(true); return; }
    await downloadLessonOffline(lessonId, setProgress);
    setDone(true);
  };
  const clear = async () => {
    if (lessonId) await clearOfflineLesson(lessonId);
    setProgress(0); setDone(false);
  };
  return (
    <View style={styles.card}>
      <Text style={styles.bigEmoji}>📥</Text>
      <Text style={styles.heroTitle}>تحميل الدرس أوفلاين</Text>
      <Text style={styles.heroBody}>يتم تنزيل صفحة الدرس التفاعلي وصفحات الكتاب المدرسي لتشغيلها بدون إنترنت.</Text>
      <View style={styles.offlineTrack}><View style={[styles.offlineFill, { width: `${progress}%` }]} /></View>
      <Text style={styles.dimSmall}>{progress}% تم التحميل</Text>
      <TouchableOpacity style={styles.goldBtn} disabled={progress > 0 && !done} onPress={done ? clear : start}><Text style={styles.goldBtnText}>{done ? '🗑️ مسح التحميل' : progress > 0 ? 'جارٍ التحميل...' : 'تحميل الدرس'}</Text></TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.navyDeep },
  scroll: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 40 },
  heroBox: { borderRadius: 24, padding: 20, alignItems: 'center', backgroundColor: 'rgba(14,165,233,0.10)', borderWidth: 1, borderColor: 'rgba(56,189,248,0.35)' },
  bigEmoji: { fontSize: 42, textAlign: 'center' },
  heroTitle: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800', marginTop: 10, textAlign: 'center', lineHeight: 26 },
  heroBody: { color: colors.textDim, fontSize: font.sizes.small, fontWeight: '600', textAlign: 'center', lineHeight: 21, marginTop: 6 },
  playerBar: { height: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.12)', alignSelf: 'stretch', marginTop: 16, overflow: 'hidden' },
  playerFill: { height: '100%', width: '28%', borderRadius: 999, backgroundColor: colors.sky },
  betweenRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, alignSelf: 'stretch' },
  dimSmall: { color: colors.textDim, fontSize: font.sizes.micro, fontWeight: '700' },
  goldBtn: { minHeight: 46, justifyContent: 'center', backgroundColor: colors.gold, borderRadius: radii.control, paddingVertical: 11, paddingHorizontal: 18, alignItems: 'center', marginTop: 14, alignSelf: 'stretch' },
  goldBtnText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  greenBtn: { minHeight: 46, justifyContent: 'center', backgroundColor: '#34D399', borderRadius: radii.control, paddingVertical: 11, paddingHorizontal: 18, alignItems: 'center', marginTop: 14 },
  greenBtnText: { color: colors.navyDeep, fontSize: font.sizes.small, fontWeight: '800' },
  redBtn: { minHeight: 46, justifyContent: 'center', backgroundColor: colors.danger, borderRadius: radii.control, paddingVertical: 11, paddingHorizontal: 18, alignItems: 'center', marginTop: 14 },
  redBtnText: { color: '#fff', fontSize: font.sizes.small, fontWeight: '800' },
  sectionTitle: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800', marginTop: spacing.xl, marginBottom: spacing.md },
  miniItem: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, marginBottom: 8 },
  miniItemActive: { borderColor: 'rgba(56,189,248,0.45)', backgroundColor: 'rgba(14,165,233,0.12)' },
  miniItemText: { color: colors.text, fontSize: font.sizes.small, fontWeight: '700' },
  miniItemTextActive: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  chip: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  chipActive: { backgroundColor: 'rgba(14,165,233,0.16)', borderColor: 'rgba(56,189,248,0.45)' },
  chipText: { color: colors.textDim, fontSize: font.sizes.small, fontWeight: '700' },
  pageView: { backgroundColor: '#f8fafc', borderRadius: 20, padding: 20 },
  pageHead: { color: '#0369A1', fontSize: 12, fontWeight: '800', marginBottom: 10 },
  pageTitle: { color: '#0f172a', fontSize: 18, fontWeight: '800', marginBottom: 10 },
  pageText: { color: '#334155', fontSize: 13, lineHeight: 24, marginBottom: 10 },
  formula: { backgroundColor: '#e0f2fe', borderWidth: 1, borderColor: '#7dd3fc', borderRadius: 12, padding: 12, alignItems: 'center', marginVertical: 10 },
  formulaText: { color: '#075985', fontSize: 16, fontWeight: '800' },
  miniBtn: { minHeight: 44, justifyContent: 'center', backgroundColor: 'rgba(14,165,233,0.12)', borderWidth: 1, borderColor: 'rgba(56,189,248,0.35)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  miniBtnText: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800' },
  miniBtnGold: { minHeight: 44, justifyContent: 'center', backgroundColor: 'rgba(251,191,36,0.12)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.4)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, alignSelf: 'flex-start', marginTop: 10 },
  miniBtnGoldText: { color: colors.gold, fontSize: font.sizes.micro, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 22, padding: 16, marginBottom: 12 },
  cardTitle: { color: colors.text, fontSize: font.sizes.body, fontWeight: '800', lineHeight: 23 },
  cardBody: { color: colors.textDim, fontSize: font.sizes.small, lineHeight: 21, marginTop: 6 },
  checkBox: { backgroundColor: 'rgba(14,165,233,0.10)', borderWidth: 1, borderColor: 'rgba(56,189,248,0.3)', borderRadius: 14, padding: 13, marginTop: 12 },
  checkTitle: { color: colors.text, fontSize: font.sizes.small, fontWeight: '800' },
  checkText: { color: colors.text, fontSize: font.sizes.small, lineHeight: 21, marginTop: 4, marginBottom: 8 },
  answerText: { color: '#34D399', fontSize: font.sizes.small, fontWeight: '800', marginBottom: 8 },
  slideBox: { backgroundColor: colors.navy, borderWidth: 1, borderColor: 'rgba(56,189,248,0.35)', borderRadius: 22, padding: 20, minHeight: 200 },
  slideCount: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800', marginBottom: 8 },
  slideTitle: { color: colors.text, fontSize: 18, fontWeight: '800', marginBottom: 12 },
  slideBullet: { color: '#dbeafe', fontSize: font.sizes.small, lineHeight: 26, fontWeight: '600' },
  flashcard: { backgroundColor: 'rgba(251,191,36,0.10)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.4)', borderRadius: 24, padding: 24, alignItems: 'center', minHeight: 190, justifyContent: 'center' },
  flashcardBack: { backgroundColor: 'rgba(14,165,233,0.10)', borderColor: 'rgba(56,189,248,0.4)' },
  flashEmoji: { fontSize: 34 },
  flashTitle: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800', textAlign: 'center', lineHeight: 26, marginTop: 10 },
  simTrack: { height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: colors.border, alignSelf: 'stretch', marginTop: 16, marginBottom: 10, overflow: 'hidden', justifyContent: 'center' },
  simBall: { height: 24, borderRadius: 12, backgroundColor: colors.sky },
  gameQ: { backgroundColor: 'rgba(14,165,233,0.10)', borderWidth: 1, borderColor: 'rgba(56,189,248,0.3)', borderRadius: 16, padding: 18, marginTop: 12, marginBottom: 12 },
  gameQText: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800', textAlign: 'center' },
  rowGap: { flexDirection: 'row', gap: 10 },
  feedbackText: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800', marginTop: 12 },
  solutionBox: { backgroundColor: 'rgba(16,185,129,0.10)', borderWidth: 1, borderColor: 'rgba(16,185,129,0.35)', borderRadius: 12, padding: 10, marginTop: 10 },
  solutionText: { color: '#6ee7b7', fontSize: font.sizes.small, fontWeight: '700', lineHeight: 21 },
  quizProgress: { color: colors.sky, fontSize: font.sizes.micro, fontWeight: '800', marginBottom: 8 },
  quizQ: { color: colors.text, fontSize: font.sizes.title, fontWeight: '800', lineHeight: 26, marginBottom: 14 },
  choice: { borderWidth: 1, borderColor: colors.border, borderRadius: radii.control, padding: 14, marginBottom: 10, backgroundColor: colors.surface },
  choiceCorrect: { borderColor: '#34D399', backgroundColor: 'rgba(16,185,129,0.12)' },
  choiceWrong: { borderColor: colors.danger, backgroundColor: 'rgba(244,63,94,0.12)' },
  choiceText: { color: colors.text, fontSize: font.sizes.body, fontWeight: '700' },
  skyBold: { color: colors.sky, fontSize: font.sizes.small, fontWeight: '800' },
  bubble: { borderRadius: 18, padding: 13, marginBottom: 10, maxWidth: '90%' },
  bubbleAi: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignSelf: 'flex-start' },
  bubbleUser: { backgroundColor: 'rgba(14,165,233,0.16)', borderWidth: 1, borderColor: 'rgba(56,189,248,0.4)', alignSelf: 'flex-end' },
  bubbleText: { color: colors.text, fontSize: font.sizes.small, lineHeight: 22 },
  chatInput: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 10, marginTop: 10 },
  notesArea: { minHeight: 120, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: colors.border, borderRadius: 14, color: colors.text, fontSize: font.sizes.small, lineHeight: 22, padding: 12, marginTop: 10 },
  savedText: { color: '#34D399', fontSize: font.sizes.small, fontWeight: '800', marginTop: 8 },
  offlineTrack: { height: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.08)', alignSelf: 'stretch', marginTop: 16, overflow: 'hidden' },
  offlineFill: { height: '100%', borderRadius: 999, backgroundColor: colors.sky },
  ytWrap: { width: '100%', aspectRatio: 16 / 9, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000', marginTop: 14, borderWidth: 1, borderColor: colors.border },
  phetWrap: { width: '100%', aspectRatio: 4 / 3, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000', marginTop: 14, borderWidth: 1, borderColor: colors.border },
  webview: { flex: 1, backgroundColor: '#000' },
  bookFrame: { backgroundColor: '#fff', borderRadius: 18, padding: 8, marginTop: 14, alignItems: 'center', justifyContent: 'center' },
  bookImage: { width: '100%', aspectRatio: 0.72, borderRadius: 12, backgroundColor: '#fff' },
  mediaCaption: { color: colors.textDim, fontSize: font.sizes.micro, textAlign: 'center', lineHeight: 20, marginTop: 10, fontWeight: '600' },
  tutorMessages: { maxHeight: 320, marginBottom: 4 },
  readerText: { color: colors.text, lineHeight: 28, marginTop: 12 },
  board: { minHeight: 240, borderRadius: 20, backgroundColor: '#0b1b33', borderWidth: 1, borderColor: colors.border, padding: 16, marginTop: 14 },
  boardStrokes: { alignItems: 'center', marginBottom: 16 },
  boardText: { fontSize: 26, fontWeight: '800' },
  boardLine: { width: 120, height: 4, borderRadius: 2, marginTop: 10 },
  boardEmpty: { color: colors.textDim, fontSize: font.sizes.small, textAlign: 'center', marginBottom: 16 },
  swatch: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)' },
  swatchActive: { borderColor: colors.sky },
  chatField: { flex: 1, color: colors.text, fontSize: font.sizes.small, paddingVertical: 8, textAlign: 'right' },
});
