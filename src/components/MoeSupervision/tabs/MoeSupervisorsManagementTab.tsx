import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserPlus, 
  ShieldCheck, 
  Search, 
  Filter, 
  GraduationCap, 
  BookOpen, 
  Phone, 
  Mail, 
  Copy, 
  Check, 
  Lock, 
  Power, 
  Trash2, 
  Loader2, 
  CheckCircle2, 
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { Button } from '../../ui';
import { 
  SupervisorUser, 
  SpecializationCode, 
  EducationalStage 
} from '../../../types/moeSupervision';
import { moeSupervisionService } from '../../../services/moeSupervisionService';
import { CreateSupervisorModal } from '../modals/CreateSupervisorModal';
import { copyTextToClipboard } from '../../../lib/clipboard';

export const MoeSupervisorsManagementTab: React.FC = () => {
  const [supervisors, setSupervisors] = useState<SupervisorUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [specializationFilter, setSpecializationFilter] = useState<string>('all');
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSupervisors();
    }, 300);
    return () => clearTimeout(timer);
  }, [search, specializationFilter, stageFilter, statusFilter]);

  const loadSupervisors = async () => {
    setLoading(true);
    try {
      const list = await moeSupervisionService.getSupervisors({
        specialization: specializationFilter,
        stage: stageFilter,
        status: statusFilter,
        search
      });
      setSupervisors(list);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadSupervisors();
  };

  const handleToggleStatus = async (sup: SupervisorUser) => {
    const nextStatus = sup.status === 'active' ? 'suspended' : 'active';
    await moeSupervisionService.updateSupervisor(sup.id, { status: nextStatus });
    setSupervisors(prev => prev.map(s => s.id === sup.id ? { ...s, status: nextStatus } : s));
  };

  const handleDeleteSupervisor = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من رغبتك في سحب ترخيص وحذف هذا الحساب الإشرافي؟')) return;
    await moeSupervisionService.deleteSupervisor(id);
    setSupervisors(prev => prev.filter(s => s.id !== id));
  };

  const handleCopyCard = (sup: SupervisorUser) => {
    const text = `🇾🇪 بطاقة اعتماد موجه وزارة التربية والتعليم
الاسم: ${sup.full_name}
الرقم الوظيفي: ${sup.employee_id}
التخصص: ${sup.specialization_code.toUpperCase()}
المرحلة: ${sup.assigned_stage}
معرف الدخول: ${sup.email}
كلمة المرور: ${sup.temporary_password || 'مخصصة'}
الرابط: ${typeof window !== 'undefined' ? window.location.origin : 'https://lms-yemen.com'}/moe-inspection`;

    copyTextToClipboard(text);
    setCopiedId(sup.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  return (
    <div className="space-y-5 text-right font-sans" dir="rtl">
      {/* Top Banner & Generation Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 rounded-3xl shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <span>إدارة وتوليد حسابات الموجهين الوزاريين 🇾🇪</span>
            </h2>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/30">
              صلاحية المشرف العام
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
            يُمنع التسجيل الذاتي للموجهين تماماً؛ يتم إصدار وتعيين نطاق كل موجه (التخصص الأكاديمي والمرحلة التعليمية) وتوليد بطاقة الدخول عبر الإدارة العليا فقط.
          </p>
        </div>

        <Button
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-black px-4 py-2.5 rounded-2xl flex items-center gap-2 shadow-lg shadow-emerald-600/20 shrink-0"
        >
          <UserPlus className="w-4 h-4" />
          <span>توليد حساب موجه جديد</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 rounded-3xl shadow-xs space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row items-center gap-3">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم، الرقم الوظيفي، البريد، أو المحافظة..."
              className="w-full pr-10 pl-4 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
            />
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
            {/* Specialization Filter */}
            <select
              value={specializationFilter}
              onChange={(e) => setSpecializationFilter(e.target.value)}
              className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none text-slate-900 dark:text-white"
            >
              <option value="all">كافة التخصصات</option>
              <option value="phy">الفيزياء 🔬</option>
              <option value="chem">الكيمياء ⚗️</option>
              <option value="bio">الأحياء 🧬</option>
              <option value="math">الرياضيات 📐</option>
              <option value="qrn">القرآن والإسلامية 📖</option>
              <option value="ar">اللغة العربية ✒️</option>
              <option value="eng">الإنجليزية 🌍</option>
              <option value="sci">العلوم العامة 🧪</option>
              <option value="soc">الاجتماعيات 🗺️</option>
            </select>

            {/* Stage Filter */}
            <select
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
              className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none text-slate-900 dark:text-white"
            >
              <option value="all">كافة المراحل</option>
              <option value="secondary">المرحلة الثانوية (10 - 12)</option>
              <option value="middle">المرحلة الإعدادية (7 - 9)</option>
              <option value="primary">المرحلة الابتدائية (1 - 6)</option>
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold outline-none text-slate-900 dark:text-white"
            >
              <option value="all">كافة الحالات</option>
              <option value="active">نشط ومعتمد</option>
              <option value="suspended">موقوف مؤقتاً</option>
            </select>

            <Button
              type="submit"
              variant="subtle"
              className="py-2 px-3 text-xs font-bold"
            >
              تطبيق
            </Button>
          </div>
        </form>
      </div>

      {/* Supervisors Table / List */}
      {loading ? (
        <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
          <span className="text-xs font-bold">جارٍ استدعاء دليل الموجهين الوزاريين...</span>
        </div>
      ) : supervisors.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl text-slate-400 space-y-2">
          <Users className="w-8 h-8 mx-auto text-slate-400 opacity-60" />
          <h3 className="text-sm font-black text-slate-700 dark:text-slate-300">لم يتم العثور على موجهين مطابقين للبحث</h3>
          <p className="text-xs">اضغط على زر "توليد حساب موجه جديد" لإصدار أول حساب إشرافي معتمد.</p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold">
                <tr>
                  <th className="p-3.5">الموجه الوزاري</th>
                  <th className="p-3.5">الرقم الوظيفي</th>
                  <th className="p-3.5">التخصص المعتمد</th>
                  <th className="p-3.5">المرحلة المسندة</th>
                  <th className="p-3.5">المحافظة</th>
                  <th className="p-3.5">بيانات الدخول</th>
                  <th className="p-3.5">الحالة</th>
                  <th className="p-3.5 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {supervisors.map(sup => (
                  <tr key={sup.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                    {/* Name & Role */}
                    <td className="p-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center justify-center font-black">
                          {sup.full_name.charAt(0)}
                        </div>
                        <div>
                          <strong className="text-slate-900 dark:text-white block font-bold">{sup.full_name}</strong>
                          <span className="text-[10px] text-slate-400">صادر بواسطة: {sup.created_by || 'المشرف العام'}</span>
                        </div>
                      </div>
                    </td>

                    {/* Employee ID */}
                    <td className="p-3.5">
                      <span className="font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                        {sup.employee_id}
                      </span>
                    </td>

                    {/* Specialization */}
                    <td className="p-3.5">
                      <span className="px-2.5 py-1 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 font-bold border border-purple-500/20 text-[11px]">
                        {sup.specialization_code.toUpperCase()}
                      </span>
                    </td>

                    {/* Stage Tier */}
                    <td className="p-3.5">
                      <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border ${
                        sup.assigned_stage === 'secondary'
                          ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                          : sup.assigned_stage === 'middle'
                          ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          : sup.assigned_stage === 'primary'
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                      }`}>
                        {sup.assigned_stage === 'secondary' ? 'ثانوي (10-12)' : sup.assigned_stage === 'middle' ? 'إعدادي (7-9)' : sup.assigned_stage === 'primary' ? 'ابتدائي (1-6)' : 'جميع المراحل'}
                      </span>
                    </td>

                    {/* Governorate */}
                    <td className="p-3.5 text-slate-600 dark:text-slate-300">
                      {sup.governorate}
                      {sup.directorate && <span className="text-slate-400 text-[10px] block">{sup.directorate}</span>}
                    </td>

                    {/* Login ID / Email */}
                    <td className="p-3.5 font-mono text-[11px]">
                      <div className="text-slate-800 dark:text-slate-200 font-medium">{sup.email}</div>
                      {sup.temporary_password && (
                        <div className="text-amber-500 text-[10px]">كلمة المرور: {sup.temporary_password}</div>
                      )}
                    </td>

                    {/* Status */}
                    <td className="p-3.5">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                        sup.status === 'active'
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                          : 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30'
                      }`}>
                        {sup.status === 'active' ? 'نشط ومعتمد' : 'موقوف مؤقتاً'}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleCopyCard(sup)}
                          className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/20 hover:text-emerald-400 text-slate-500 transition-colors"
                          title="نسخ بطاقة الدخول"
                        >
                          {copiedId === sup.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          onClick={() => handleToggleStatus(sup)}
                          className={`p-1.5 rounded-xl transition-colors ${
                            sup.status === 'active'
                              ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
                              : 'bg-emerald-500/10 text-emerald-500 hover:bg-emerald-500/20'
                          }`}
                          title={sup.status === 'active' ? 'تجميد الحساب' : 'تنشيط الحساب'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteSupervisor(sup.id)}
                          className="p-1.5 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500/20 transition-colors"
                          title="سحب الترخيص وحذف الحساب"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Supervisor Modal */}
      <CreateSupervisorModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreated={() => loadSupervisors()}
      />
    </div>
  );
};
