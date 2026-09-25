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
  ExternalLink
} from 'lucide-react';
import { teacherService, TeacherProfile } from '../../services/teacherService';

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
      {/* Student Invitation & Acquisition Suite */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 p-6 md:p-8 text-white border border-emerald-500/30 shadow-2xl">
        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-300">
              <Share2 className="w-5 h-5" />
            </span>
            <h2 className="text-lg md:text-xl font-black">أداة دعوة الطلاب ومضاعفة المتابعين 🚀</h2>
          </div>

          <p className="text-xs md:text-sm text-slate-200 max-w-2xl leading-relaxed">
            شارك رابط انضمام صفك مع طلاب مدرستك عبر واتساب وتليجرام. يحصل كل طالب ينضم عبرك على 50 نقطة فورية، وتضاف درجاتهم إلى سجل صفك تلقائياً!
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <button
              onClick={handleWhatsAppInvite}
              className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl text-xs transition-all shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              مشاركة الدعوة عبر واتساب
            </button>

            <button
              onClick={handleCopyLink}
              className="px-4 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/15"
            >
              {copiedLink ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              {copiedLink ? 'تم نسخ الرابط' : 'نسخ رابط الدعوة'}
            </button>

            <button
              onClick={() => setShowQrModal(true)}
              className="px-4 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border border-white/15"
            >
              <QrCode className="w-4 h-4" />
              طباعة ملصق QR لغرفة الصف
            </button>
          </div>
        </div>
      </div>

      {/* Connected Students List */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-400" />
              طلابي المسجلون ({students.length} طالب)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              متابعة حضور الطلاب، محاولات حل الاختبارات، ومعدلات النجاح التراكمية.
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن طالب..."
              className="w-full pr-10 pl-4 py-2 bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-400 text-xs font-medium focus:ring-1 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 text-[11px]">
                <th className="pb-3 font-bold pr-2">اسم الطالب</th>
                <th className="pb-3 font-bold">الصف والمدرسة</th>
                <th className="pb-3 font-bold text-center">الاختبارات المنجزة</th>
                <th className="pb-3 font-bold text-center">متوسط الدرجات</th>
                <th className="pb-3 font-bold text-left pl-2">آخر نشاط</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredStudents.map(student => (
                <tr key={student.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3.5 pr-2">
                    <div className="font-bold text-white flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold text-xs">
                        {student.name.charAt(0)}
                      </div>
                      <span>{student.name}</span>
                    </div>
                  </td>
                  <td className="py-3.5 text-slate-300">
                    <div>الصف {student.grade}</div>
                    <div className="text-[10px] text-slate-400">{student.school}</div>
                  </td>
                  <td className="py-3.5 text-center font-bold text-slate-200">
                    {student.quizzes_taken} اختبارات
                  </td>
                  <td className="py-3.5 text-center">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                      {student.avg_score}%
                    </span>
                  </td>
                  <td className="py-3.5 text-left pl-2 text-slate-400 text-[11px]">
                    {student.last_active}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* QR Code Poster Modal */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-white text-slate-950 rounded-3xl p-6 shadow-2xl text-center space-y-4">
            <h3 className="font-black text-lg text-slate-900">ملصق انضمام الصف المدرسي</h3>
            <p className="text-xs text-slate-600">
              الصف التفاعلي لمادة {profile.specialization} مع {profile.full_name}
            </p>

            <div className="p-4 bg-slate-50 border-2 border-dashed border-slate-300 rounded-2xl flex flex-col items-center justify-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(inviteUrl)}`}
                alt="QR Code"
                className="w-44 h-44 rounded-lg shadow-sm"
              />
              <span className="text-[10px] text-slate-500 mt-2 font-mono">امسح الكاميرا للانضمام فوراً</span>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2 bg-blue-600 text-white rounded-xl text-xs font-bold hover:bg-blue-500 transition-colors flex items-center justify-center gap-1.5"
              >
                <Printer className="w-4 h-4" />
                طباعة الملصق
              </button>
              <button
                onClick={() => setShowQrModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
