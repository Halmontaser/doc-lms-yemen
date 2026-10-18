import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Share2, 
  Copy, 
  Check, 
  Send, 
  QrCode, 
  Printer, 
  Search, 
  Award, 
  GraduationCap, 
  Sparkles,
  School,
  ExternalLink,
  Layers
} from 'lucide-react';
import { teacherService, TeacherProfile } from '../../services/teacherService';
import { BatchManagementModal } from './BatchManagementModal';
import { WhatsAppIcon } from '../ui';

interface StudentsManagementTabProps {
  teacherId: string;
  profile: TeacherProfile;
}

export const StudentsManagementTab: React.FC<StudentsManagementTabProps> = ({
  teacherId,
  profile
}) => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);
  const [search, setSearch] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showBatchModal, setShowBatchModal] = useState(false);

  useEffect(() => {
    async function loadStudents() {
      setLoading(true);
      const data = await teacherService.getTeacherStudents(teacherId);
      setStudents(data);
      setLoading(false);
    }
    loadStudents();
  }, [teacherId]);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com';
  const inviteUrl = `${origin}/auth?mode=signup&ref=${profile.slug || teacherId.slice(0, 6)}&teacher=${encodeURIComponent(profile.full_name || 'الأستاذ')}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleWhatsAppInvite = () => {
    const message = `🇾🇪 دعوة خاصة من الأستاذ ${profile.full_name || ''} (${profile.specialization}) للانضمام إلى الصف التفاعلي الذكي على منصة مدرستي الذكية:\n\n✨ الوصول لجميع المناهج، حلول الاختبارات الوزارية، الحصص المباشرة، والتجارب التفاعلية.\n\nانضم الآن عبر الرابط التالي:\n${inviteUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  const filteredStudents = students.filter(s => 
    s.name.toLowerCase().includes(search.toLowerCase()) || 
    s.school.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6" dir="rtl">
      {/* Student Invitation & Batch Suite */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 md:p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base md:text-lg font-black text-slate-900 dark:text-white">إدارة الطلاب ودعوة الصف 👨‍🎓</h2>
              <span className="text-xs text-emerald-700 dark:text-emerald-400 font-bold">
                {students.length} طالب مسجل في صفك
              </span>
            </div>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 max-w-xl">
            شارك رابط أو كود صفك مع طلابك، أو أدر الشُعب ومجموعات الفصول الدراسية لمتابعة إنجازهم في الاختبارات.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={handleWhatsAppInvite}
            className="px-3.5 py-2.5 min-h-[40px] bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-emerald-600/20 flex items-center gap-1.5 cursor-pointer"
          >
            <WhatsAppIcon className="w-3.5 h-3.5 shrink-0" />
            <span>دعوة واتساب</span>
          </button>
          <button
            onClick={handleCopyLink}
            className="px-3.5 py-2.5 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-slate-300 dark:border-slate-700"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'تم النسخ' : 'نسخ الرابط'}</span>
          </button>
          <button
            onClick={() => setShowQrModal(true)}
            className="px-3.5 py-2.5 min-h-[40px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-slate-300 dark:border-slate-700"
            title="ملصق QR للطباعة"
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>ملصق QR</span>
          </button>
          <button
            onClick={() => setShowBatchModal(true)}
            className="px-3.5 py-2.5 min-h-[40px] bg-sky-50 dark:bg-sky-950/60 hover:bg-sky-100 dark:hover:bg-sky-900/60 text-sky-800 dark:text-sky-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-sky-300 dark:border-sky-800"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>إدارة الشُعب</span>
          </button>
        </div>
      </div>

      {/* Connected Students List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              طلابي المسجلون ({students.length} طالب)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              متابعة حضور الطلاب، محاولات حل الاختبارات، ومعدلات النجاح التراكمية.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن طالب..."
              className="w-full pr-10 pl-4 py-2 min-h-[40px] bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400 text-xs font-bold focus:ring-2 focus:ring-sky-500 outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200 text-xs font-black">
                <th className="p-3 pr-4 font-black">اسم الطالب</th>
                <th className="p-3 font-black">الصف والمدرسة</th>
                <th className="p-3 font-black text-center">الاختبارات المنجزة</th>
                <th className="p-3 font-black text-center">متوسط الدرجات</th>
                <th className="p-3 font-black text-left pl-4">آخر نشاط</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-700 dark:text-slate-300 font-bold">
                    {loading ? 'جاري تحميل قائمة الطلاب...' : 'لا يوجد طلاب مسجلون يطابقون بحثك'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map(student => (
                  <tr key={student.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3.5 pr-4">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-sky-600/20 text-sky-600 dark:text-sky-300 flex items-center justify-center font-bold text-xs">
                          {student.name.charAt(0)}
                        </div>
                        <span>{student.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 text-slate-800 dark:text-slate-200">
                      <div className="font-bold">الصف {student.grade}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-400 font-medium">{student.school}</div>
                    </td>
                    <td className="py-3.5 text-center font-bold text-slate-800 dark:text-slate-200">
                      {student.quizzes_taken} اختبارات
                    </td>
                    <td className="py-3.5 text-center">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 font-bold border border-emerald-300 dark:border-emerald-800">
                        {student.avg_score}%
                      </span>
                    </td>
                    <td className="py-3.5 text-left pl-4 text-slate-600 dark:text-slate-300 text-xs font-medium">
                      {student.last_active}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Code Poster Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 text-slate-900 dark:text-white rounded-3xl p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-center space-y-4">
            <h3 className="font-black text-lg text-slate-900 dark:text-white">ملصق انضمام الصف المدرسي</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              الصف التفاعلي لمادة {profile.specialization} مع {profile.full_name}
            </p>

            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl flex flex-col items-center justify-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(inviteUrl)}`}
                alt="QR Code"
                className="w-44 h-44 rounded-lg shadow-sm"
              />
              <span className="text-xs text-slate-600 dark:text-slate-400 mt-2 font-mono font-bold">امسح الكاميرا للانضمام فوراً</span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-sky-600 text-white rounded-xl text-xs font-bold hover:bg-sky-500 transition-colors flex items-center justify-center gap-1.5 min-h-[40px] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                طباعة الملصق
              </button>
              <button
                onClick={() => setShowQrModal(false)}
                className="px-4 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px] cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Batch Management Modal */}
      <BatchManagementModal
        isOpen={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        teacherId={teacherId}
      />
    </div>
  );
};
