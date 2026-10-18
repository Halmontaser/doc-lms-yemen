import React, { useState, useEffect } from 'react';
import { 
  Inbox, 
  UserCheck, 
  Phone, 
  Clock, 
  CheckCircle2, 
  Loader2, 
  Search, 
  Sparkles,
  ExternalLink,
  GraduationCap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { WhatsAppIcon } from '../ui';
import { schoolAdminService, AdmissionInquiry } from '../../services/schoolAdminService';
import { cn } from '../../lib/utils';

interface SchoolInquiriesTabProps {
  tenantId: string;
  onStudentAdmitted?: () => void;
}

export const SchoolInquiriesTab: React.FC<SchoolInquiriesTabProps> = ({ tenantId, onStudentAdmitted }) => {
  const [inquiries, setInquiries] = useState<AdmissionInquiry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    loadInquiries();
  }, [tenantId]);

  const loadInquiries = async () => {
    setLoading(true);
    try {
      const data = await schoolAdminService.getInquiries(tenantId);
      setInquiries(data);
    } finally {
      setLoading(false);
    }
  };

  const handleConvertLead = async (inquiry: AdmissionInquiry) => {
    setConvertingId(inquiry.id);
    try {
      const student = await schoolAdminService.admitStudent(tenantId, {
        fullName: inquiry.student_name,
        grade: inquiry.grade || '10',
        parentPhone: inquiry.parent_phone,
        parentName: inquiry.parent_name,
        userNote: `قيد إلكتروني عبر طلب التحاق من الموقع: ${inquiry.notes || 'طلب نظامي'}`,
        autoEnrollGrade: true
      });

      await schoolAdminService.convertInquiryToStudent(inquiry.id, student.student_id || student.id);

      setInquiries(prev => prev.map(inq => inq.id === inquiry.id ? { ...inq, status: 'converted' } : inq));
      setSuccessMessage(`تم قبول قيد الطالب ${inquiry.student_name} بنجاح وإنشاء حسابات الطالب وولي الأمر!`);
      if (onStudentAdmitted) onStudentAdmitted();
      setTimeout(() => setSuccessMessage(null), 4000);
    } finally {
      setConvertingId(null);
    }
  };

  const filteredInquiries = inquiries.filter(inq => {
    const q = search.toLowerCase();
    return !search || 
      inq.student_name.toLowerCase().includes(q) || 
      inq.parent_name.toLowerCase().includes(q) || 
      inq.parent_phone.includes(q);
  });

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2">
            <Inbox className="w-6 h-6 text-rose-400" />
            <span>طلبات الالتحاق والتسجيل الإلكترونية (استقطاب الطلاب) 🎯</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            الطلبات الواردة مباشرة من الصفحة العامة للمدرسة مع إمكانية تحويل الطلب لقيد رسمي بنقرة واحدة
          </p>
        </div>

        <div className="px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-black self-start sm:self-auto">
          {inquiries.filter(i => i.status === 'pending').length} طلبات جديدة بانتظار الاعتماد
        </div>
      </div>

      {successMessage && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 font-bold text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="ابحث باسم الطالب المتقدم، ولي الأمر، أو رقم الهاتف..."
          className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-2xl text-xs font-bold text-white focus:outline-none focus:border-rose-500 pr-10"
        />
        <Search className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
      </div>

      {/* Inquiries Table */}
      {loading ? (
        <div className="p-16 text-center text-slate-400 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-rose-500" />
          <span className="text-xs font-bold">جارٍ استرجاع طلبات التسجيل...</span>
        </div>
      ) : filteredInquiries.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl space-y-3">
          <Inbox className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-300">لا توجد طلبات تسجيل معلقة حالياً</div>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            شارك رابط مدرستك العام لاستقبال طلبات الالتحاق المباشرة من أولياء الأمور والطلاب
          </p>
        </div>
      ) : (
        <div className="bg-slate-900/70 border border-slate-800 rounded-3xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-800/60 text-slate-400 font-bold border-b border-slate-800">
                <tr>
                  <th className="p-4">اسم الطالب المتقدم</th>
                  <th className="p-4">الصف المطلوب</th>
                  <th className="p-4">بيانات ولي الأمر (الهاتف)</th>
                  <th className="p-4">ملاحظات وسبب التقديم</th>
                  <th className="p-4">الحالة</th>
                  <th className="p-4 text-left">الإجراء الفوري</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-medium text-slate-300">
                {filteredInquiries.map(inq => (
                  <tr key={inq.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="p-4">
                      <div className="font-black text-white text-sm">{inq.student_name}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(inq.created_at).toLocaleDateString('ar-YE')}</span>
                      </div>
                    </td>

                    <td className="p-4">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-black border border-slate-700/60">
                        الصف {inq.grade}
                      </span>
                    </td>

                    <td className="p-4">
                      <div className="font-bold text-slate-200">{inq.parent_name}</div>
                      <a
                        href={schoolAdminService.getWhatsAppChatUrl(inq.parent_phone, `مرحباً بكم من إدارة المدرسة بخصوص طلب تسجيل الطالب ${inq.student_name}`)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-emerald-400 font-mono font-bold hover:underline flex items-center gap-1 mt-0.5"
                      >
                        <WhatsAppIcon className="w-3 h-3 shrink-0" />
                        <span className="dir-ltr">{inq.parent_phone}</span>
                      </a>
                    </td>

                    <td className="p-4 max-w-xs">
                      {inq.notes ? (
                        <span className="text-[11px] text-slate-300 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/50 inline-block line-clamp-2">
                          {inq.notes}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-600 italic">بدون ملاحظات إضافية</span>
                      )}
                    </td>

                    <td className="p-4">
                      <span className={cn(
                        "px-2.5 py-1 rounded-full text-[10px] font-black border",
                        (inq.status === 'approved' || inq.status === 'converted') 
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                      )}>
                        {(inq.status === 'approved' || inq.status === 'converted') ? 'مقبول ومقيد' : 'طلب جديد'}
                      </span>
                    </td>

                    <td className="p-4 text-left">
                      {(inq.status === 'approved' || inq.status === 'converted') ? (
                        <span className="text-emerald-400 text-xs font-bold flex items-center gap-1 ml-auto">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>مقيد بنجاح</span>
                        </span>
                      ) : (
                        <button
                          onClick={() => handleConvertLead(inq)}
                          disabled={convertingId === inq.id}
                          className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-black shadow-md shadow-rose-600/20 transition-all flex items-center gap-1.5 ml-auto disabled:opacity-50"
                        >
                          {convertingId === inq.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <UserCheck className="w-4 h-4" />
                          )}
                          <span>قبول وتثبيت القيد فوراً</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
