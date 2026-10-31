import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  Search, 
  Filter, 
  ShieldCheck, 
  AlertTriangle, 
  CheckCircle2, 
  XCircle, 
  ExternalLink, 
  Download, 
  Plus, 
  Eye, 
  Terminal, 
  Phone, 
  Mail, 
  Loader2,
  Users,
  Award
} from 'lucide-react';
import { superAdminService, NationalSchoolItem } from '../../services/superAdminService';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';

interface SchoolsGovernanceTabProps {
  schools: NationalSchoolItem[];
  onRefresh: () => void;
}

export const SchoolsGovernanceTab: React.FC<SchoolsGovernanceTabProps> = ({ schools, onRefresh }) => {
  const { setActiveTenant } = useAuth();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [governorateFilter, setGovernorateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [quotaRequests, setQuotaRequests] = useState<any[]>([]);
  const [approvingRequestId, setApprovingRequestId] = useState<string | null>(null);

  useEffect(() => {
    loadQuotaRequests();
  }, []);

  const loadQuotaRequests = async () => {
    try {
      const reqs = await superAdminService.getQuotaRequests();
      setQuotaRequests(reqs);
    } catch (_) {}
  };

  const handleApproveQuota = async (tenantId: string, reqId: string, additionalSeats: number) => {
    setApprovingRequestId(reqId);
    try {
      const res = await superAdminService.approveQuotaRequest(tenantId, reqId, additionalSeats);
      if (res.success) {
        onRefresh();
        loadQuotaRequests();
      }
    } finally {
      setApprovingRequestId(null);
    }
  };

  // New School Form State
  const [newSchoolName, setNewSchoolName] = useState('');
  const [newSchoolSlug, setNewSchoolSlug] = useState('');
  const [newSchoolGov, setNewSchoolGov] = useState('أمانة العاصمة / صنعاء');
  const [newSchoolCity, setNewSchoolCity] = useState('');
  const [newSchoolManager, setNewSchoolManager] = useState('');
  const [newSchoolPhone, setNewSchoolPhone] = useState('');
  const [newSchoolLicense, setNewSchoolLicense] = useState('');

  // Filtering
  const filteredSchools = schools.filter(s => {
    if (governorateFilter !== 'all' && !s.governorate.includes(governorateFilter)) return false;
    if (statusFilter !== 'all' && s.accreditation_status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      return (
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        (s.manager_name && s.manager_name.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const handleVerify = async (schoolId: string, status: 'certified' | 'pending' | 'suspended') => {
    setProcessingId(schoolId);
    try {
      await superAdminService.verifySchool(schoolId, status);
      onRefresh();
    } finally {
      setProcessingId(null);
    }
  };

  const handleImpersonateConsole = (school: NationalSchoolItem) => {
    // Switch tenant context and navigate to School Admin Dashboard
    if (setActiveTenant) {
      setActiveTenant({
        id: school.slug,
        name: school.name,
        slug: school.slug
      } as any);
    }
    localStorage.setItem('lms_active_tenant', school.slug);
    localStorage.setItem('preferred_tenant_id', school.id || school.slug);
    navigate(`/school-admin?tenantId=${school.slug}`);
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchoolName || !newSchoolSlug) return;

    await superAdminService.createSchool({
      name: newSchoolName,
      slug: newSchoolSlug.toLowerCase().trim().replace(/\s+/g, '-'),
      governorate: newSchoolGov,
      city: newSchoolCity,
      manager_name: newSchoolManager,
      manager_phone: newSchoolPhone,
      license_number: newSchoolLicense,
      accreditation_status: 'certified',
      plan_tier: 'pro'
    });

    setShowAddModal(false);
    setNewSchoolName('');
    setNewSchoolSlug('');
    setNewSchoolCity('');
    setNewSchoolManager('');
    setNewSchoolPhone('');
    setNewSchoolLicense('');
    onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Quick Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Building2 className="w-5 h-5 text-amber-400" />
            <span>حوكمة المدارس وتراخيص الفروع المعتمدة</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            إدارة تراخيص المدارس الحكومية والأهلية، الاعتماد بضغطة زر، والدعم الفني الفوري
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto">
          <button
            onClick={() => superAdminService.exportSchoolsToCSV(filteredSchools)}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border border-slate-700"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير Excel/CSV</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-2xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shadow-lg shadow-amber-500/20"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مدرسة معتمدة</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="بحث باسم المدرسة، المدير، أو الرابط..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500"
          />
        </div>

        <div>
          <select
            value={governorateFilter}
            onChange={(e) => setGovernorateFilter(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل المحافظات اليمنية</option>
            <option value="صنعاء">صنعاء والأمانة</option>
            <option value="عدن">عدن</option>
            <option value="تعز">تعز</option>
            <option value="إب">إب</option>
            <option value="حضرموت">حضرموت</option>
            <option value="الحديدة">الحديدة</option>
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-amber-500"
          >
            <option value="all">كل حالات الاعتماد</option>
            <option value="certified">معتمد رسمياً فقط (Certified)</option>
            <option value="pending">قيد المراجعة والتدقيق (Pending)</option>
            <option value="suspended">ترخيص معلّق (Suspended)</option>
          </select>
        </div>
      </div>

      {/* Schools Registry Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-950/70 text-slate-400 font-bold border-b border-slate-800">
              <tr>
                <th className="p-4">المدرسة والفرع</th>
                <th className="p-4">المحافظة والمدينة</th>
                <th className="p-4">إدارة المدرسة والتواصل</th>
                <th className="p-4">الطلاب والكادر</th>
                <th className="p-4">الترخيص والاعتماد</th>
                <th className="p-4 text-center">الإجراءات والتحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredSchools.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500 font-bold">
                    لا توجد مدارس مطابقة لبحثك الحالي.
                  </td>
                </tr>
              ) : (
                filteredSchools.map((school) => {
                  const isProcessing = processingId === school.id;
                  return (
                    <tr key={school.id} className="hover:bg-slate-800/30 transition-colors">
                      {/* Name & Slug */}
                      <td className="p-4 space-y-1">
                        <div className="font-black text-white text-sm flex items-center gap-1.5">
                          <span>{school.name}</span>
                          {school.accreditation_status === 'certified' && (
                            <span title="معتمد رسمياً">
                              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          /school/{school.slug}
                        </div>
                      </td>

                      {/* Location */}
                      <td className="p-4">
                        <div className="font-bold text-slate-200">{school.governorate}</div>
                        <div className="text-[11px] text-slate-400">{school.city}</div>
                      </td>

                      {/* Manager */}
                      <td className="p-4 space-y-0.5">
                        <div className="font-bold text-slate-200">{school.manager_name}</div>
                        {school.manager_phone && (
                          <div className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-500" />
                            <span>{school.manager_phone}</span>
                          </div>
                        )}
                      </td>

                      {/* Capacity & Quota Gauge */}
                      <td className="p-4 space-y-1.5">
                        {(() => {
                          const maxSeats = (school as any).max_seats || 500;
                          const percent = Math.min(100, Math.round(((school.total_students || 0) / maxSeats) * 100));
                          const isCritical = percent >= 95;
                          const isWarning = percent >= 85 && percent < 95;

                          return (
                            <>
                              <div className="flex items-center justify-between gap-1.5">
                                <span className="font-black text-white">{school.total_students} طالب</span>
                                {isCritical ? (
                                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30">
                                    سعة حرجة ({percent}%)
                                  </span>
                                ) : isWarning ? (
                                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                    قرب النفاد ({percent}%)
                                  </span>
                                ) : (
                                  <span className="text-[9px] font-bold text-slate-400 font-mono">
                                    {percent}% من {maxSeats}
                                  </span>
                                )}
                              </div>
                              <div className="w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all",
                                    isCritical ? "bg-rose-500" : isWarning ? "bg-amber-400" : "bg-emerald-400"
                                  )}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                            </>
                          );
                        })()}
                        {(() => {
                          const schoolReq = quotaRequests.find(r => 
                            (r.tenant_id === school.slug || r.tenant_id === school.id) && r.status === 'pending'
                          );
                          if (!schoolReq) return null;

                          return (
                            <div className="mt-2 p-2 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between gap-1.5 text-xs animate-pulse">
                              <span className="text-[10px] font-bold text-amber-300">
                                طلب توسيع: +{schoolReq.requested_seats} مقعد
                              </span>
                              <button
                                onClick={() => handleApproveQuota(school.slug || school.id, schoolReq.id, schoolReq.requested_seats)}
                                disabled={approvingRequestId === schoolReq.id}
                                className="px-2 py-0.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded text-[10px] transition-all cursor-pointer shadow-sm"
                              >
                                {approvingRequestId === schoolReq.id ? 'جارٍ الاعتماد...' : 'موافقة فورية ✓'}
                              </button>
                            </div>
                          );
                        })()}
                        <div className="text-[10px] text-indigo-400 font-bold">{school.total_teachers} معلم معتمد</div>
                      </td>

                      {/* Accreditation */}
                      <td className="p-4 space-y-1">
                        <div>
                          {school.accreditation_status === 'certified' ? (
                            <span className="inline-flex items-center gap-1 bg-emerald-500/10 text-emerald-400 text-[10px] font-black px-2.5 py-1 rounded-full border border-emerald-500/20">
                              <CheckCircle2 className="w-3 h-3" />
                              معتمد رسمياً
                            </span>
                          ) : school.accreditation_status === 'pending' ? (
                            <span className="inline-flex items-center gap-1 bg-amber-500/10 text-amber-400 text-[10px] font-black px-2.5 py-1 rounded-full border border-amber-500/20">
                              <AlertTriangle className="w-3 h-3" />
                              قيد المراجعة
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 bg-rose-500/10 text-rose-400 text-[10px] font-black px-2.5 py-1 rounded-full border border-rose-500/20">
                              <XCircle className="w-3 h-3" />
                              ترخيص معلّق
                            </span>
                          )}
                        </div>
                        {school.license_number && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            {school.license_number}
                          </div>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="p-4">
                        <div className="flex items-center justify-center gap-1.5 flex-wrap">
                          {/* Impersonate / Console Jump */}
                          <button
                            onClick={() => handleImpersonateConsole(school)}
                            className="p-2 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 rounded-xl text-xs font-bold transition-all border border-indigo-500/30 flex items-center gap-1 cursor-pointer"
                            title="دخول لوحة المدرسة للدعم الفني (Console Jump)"
                          >
                            <Terminal className="w-3.5 h-3.5" />
                            <span className="hidden xl:inline">لوحة المدرسة</span>
                          </button>

                          {/* Public Page View */}
                          <a
                            href={`/school/${school.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all border border-slate-700 flex items-center gap-1 cursor-pointer"
                            title="معاينة الصفحة العامة للمدرسة"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </a>

                          {/* 1-Click Accreditation */}
                          {school.accreditation_status !== 'certified' ? (
                            <button
                              disabled={isProcessing}
                              onClick={() => handleVerify(school.id, 'certified')}
                              className="px-2.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold transition-all flex items-center gap-1 cursor-pointer text-[11px]"
                              title="اعتماد المدرسة وتفعيل التراخيص فورياً"
                            >
                              {isProcessing ? <Loader2 className="w-3 h-3 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                              <span>اعتماد</span>
                            </button>
                          ) : (
                            <button
                              disabled={isProcessing}
                              onClick={() => handleVerify(school.id, 'suspended')}
                              className="px-2.5 py-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl font-bold transition-all flex items-center gap-1 cursor-pointer text-[11px] border border-rose-500/30"
                              title="تعليق ترخيص المدرسة مؤقتاً"
                            >
                              {isProcessing ? <Loader2 className="w-3 h-3 animate-spin" /> : <XCircle className="w-3.5 h-3.5" />}
                              <span>تعليق</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add School Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-5 text-right font-sans" dir="rtl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-amber-400" />
                <span>إضافة مدرسة واعتماد ترخيصها الوطني</span>
              </h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateSchool} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-300 font-bold mb-1">اسم المدرسة الرسمي *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: مدارس المتفوقين الحديثة"
                  value={newSchoolName}
                  onChange={(e) => {
                    setNewSchoolName(e.target.value);
                    if (!newSchoolSlug) {
                      setNewSchoolSlug(e.target.value.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-'));
                    }
                  }}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">المعرف الإداري (Slug) *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: al-mutafawiqin"
                  value={newSchoolSlug}
                  onChange={(e) => setNewSchoolSlug(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">المحافظة</label>
                  <select
                    value={newSchoolGov}
                    onChange={(e) => setNewSchoolGov(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                  >
                    <option value="أمانة العاصمة / صنعاء">أمانة العاصمة / صنعاء</option>
                    <option value="عدن">عدن</option>
                    <option value="تعز">تعز</option>
                    <option value="إب">إب</option>
                    <option value="حضرموت">حضرموت</option>
                    <option value="الحديدة">الحديدة</option>
                    <option value="ذمار">ذمار</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">المدينة / الحي</label>
                  <input
                    type="text"
                    placeholder="مثال: السبعين"
                    value={newSchoolCity}
                    onChange={(e) => setNewSchoolCity(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-bold mb-1">اسم المدير العام</label>
                  <input
                    type="text"
                    placeholder="د. أحمد المتوكل"
                    value={newSchoolManager}
                    onChange={(e) => setNewSchoolManager(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-bold mb-1">هاتف المدير / الإدارة</label>
                  <input
                    type="text"
                    placeholder="771234567"
                    value={newSchoolPhone}
                    onChange={(e) => setNewSchoolPhone(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">رقم الترخيص الوزاري</label>
                <input
                  type="text"
                  placeholder="MOE-SAN-2026-XXXX"
                  value={newSchoolLicense}
                  onChange={(e) => setNewSchoolLicense(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-all cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl font-black transition-all cursor-pointer shadow-md shadow-amber-500/20"
                >
                  حفظ واعتماد المدرسة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
