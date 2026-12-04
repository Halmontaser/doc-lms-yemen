import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, Tenant } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { 
  Plus, 
  School, 
  Search, 
  UserPlus, 
  Shield, 
  Loader2, 
  CheckCircle2,
  AlertCircle,
  Edit2,
  Trash2,
  X,
  History,
  Building2,
  Users,
  Copy,
  ExternalLink,
  Phone,
  Sparkles,
  MapPin,
  Eye,
  Award,
  Download,
  Filter,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { superAdminService, NationalSchoolItem } from '../services/superAdminService';
import { cn } from '../lib/utils';
import { WhatsAppIcon } from './ui';
import { copyTextToClipboard } from '../lib/clipboard';

export const SchoolManagement: React.FC = () => {
  const navigate = useNavigate();
  const { activeTenant, setActiveTenant, memberships, session, profile } = useAuth();
  
  const [schools, setSchools] = useState<NationalSchoolItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'certified' | 'pending' | 'suspended'>('all');
  const [govFilter, setGovFilter] = useState<string>('all');
  
  // Modals
  const [isCreating, setIsCreating] = useState(false);
  const [editingSchool, setEditingSchool] = useState<NationalSchoolItem | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [lastInviteLink, setLastInviteLink] = useState<string | null>(null);
  const [createdTempPassword, setCreatedTempPassword] = useState<string | null>(null);
  
  // Form State
  const [formName, setFormName] = useState('');
  const [formSlug, setFormSlug] = useState('');
  const [formGov, setFormGov] = useState('صنعاء');
  const [formCity, setFormCity] = useState('الأمانة');
  const [formManagerName, setFormManagerName] = useState('');
  const [formManagerPhone, setFormManagerPhone] = useState('+967');
  const [formManagerEmail, setFormManagerEmail] = useState('');
  const [formLicense, setFormLicense] = useState('');
  
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const isSuperAdmin = profile?.role === 'super_admin' || memberships.some(m => m.role === 'super_admin');

  useEffect(() => {
    loadSchools();
  }, []);

  const loadSchools = async () => {
    setLoading(true);
    try {
      // 1. Fetch from superAdminService which unifies Supabase tenants and resilient mocks
      const data = await superAdminService.getSchools();
      setSchools(data);
    } catch (err: any) {
      console.error('Error loading schools:', err);
      // Fallback direct query
      const { data: directTenants } = await supabase
        .from('tenants')
        .select('*')
        .neq('slug', 'general')
        .order('name');
      
      if (directTenants) {
        const mapped: NationalSchoolItem[] = directTenants.map((t: any) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          governorate: 'صنعاء',
          city: 'المركز الرئيسي',
          manager_name: 'مدير الفرع',
          manager_phone: '+967770000000',
          accreditation_status: t.status === 'active' ? 'certified' : 'pending',
          total_students: 150,
          total_teachers: 12,
          plan_tier: 'pro',
          created_at: t.created_at
        }));
        setSchools(mapped);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formSlug.trim()) {
      setError('يرجى إدخال اسم المدرسة والمعرف الرقمي (Slug)');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      const created = await superAdminService.createSchool({
        name: formName.trim(),
        slug: formSlug.trim().toLowerCase().replace(/\s+/g, '-'),
        governorate: formGov,
        city: formCity,
        manager_name: formManagerName || 'مدير المدرسة',
        manager_phone: formManagerPhone,
        manager_email: formManagerEmail,
        license_number: formLicense || `MOE-YE-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        accreditation_status: 'certified',
        plan_tier: 'pro'
      });

      // Also call legacy backend if available for session/invitation token creation
      try {
        const res = await fetch('/api/schools', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`
          },
          body: JSON.stringify({
            name: formName.trim(),
            slug: formSlug.trim().toLowerCase().replace(/\s+/g, '-'),
            managerEmail: formManagerEmail,
            managerRole: 'school_admin'
          })
        });
        const resData = await res.json();
        if (resData.invitation) {
          setLastInviteLink(`${window.location.origin}/accept-invite?id=${resData.invitation.id}`);
        }
        if (resData.temporaryPassword) {
          setCreatedTempPassword(resData.temporaryPassword);
        }
      } catch (_) {}

      setSuccess(`تم بنجاح تدشين واعتماد مدرسة "${formName}" في المنصة الوطنية!`);
      setFormName('');
      setFormSlug('');
      setFormManagerName('');
      setFormManagerPhone('+967');
      setFormManagerEmail('');
      setFormLicense('');
      setIsCreating(false);
      loadSchools();
    } catch (err: any) {
      setError(err.message || 'تعذر إضافة المدرسة');
    } finally {
      setLoading(false);
    }
  };

  const formatWhatsAppUrl = (phone?: string) => {
    if (!phone) return null;
    const digits = phone.replace(/[^\d]/g, '');
    let clean = digits;
    if (clean.startsWith('00967')) clean = clean.substring(5);
    else if (clean.startsWith('967')) clean = clean.substring(3);
    else if (clean.startsWith('0')) clean = clean.substring(1);
    if (!clean) return null;
    return `https://wa.me/967${clean}`;
  };

  const handleCopyInvitation = async (school: NationalSchoolItem) => {
    try {
      const { data } = await supabase
        .from('invitations')
        .select('id')
        .eq('tenant_id', school.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      let link = '';
      if (data && data.id) {
        link = `${window.location.origin}/accept-invite?id=${data.id}`;
      } else {
        link = `${window.location.origin}/accept-invite?tenant=${school.slug}&role=school_admin`;
      }

      await copyTextToClipboard(link);
      setSuccess(`تم نسخ رابط دعوة مدير مدرسة "${school.name}" إلى الحافظة!`);
    } catch (_) {
      const fallbackLink = `${window.location.origin}/accept-invite?tenant=${school.slug}&role=school_admin`;
      try {
        await copyTextToClipboard(fallbackLink);
        setSuccess(`تم نسخ رابط دعوة مدير مدرسة "${school.name}" إلى الحافظة!`);
      } catch (err: any) {
        setError('تعذر نسخ رابط الدعوة');
      }
    }
  };

  const handleUpdateSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSchool) return;

    setLoading(true);
    setError(null);
    try {
      // 1. Update via superAdminService (cache + localStorage + Supabase)
      await superAdminService.updateSchool(editingSchool.slug, {
        name: editingSchool.name.trim(),
        slug: editingSchool.slug.trim().toLowerCase().replace(/\s+/g, '-'),
        governorate: editingSchool.governorate,
        city: editingSchool.city,
        manager_name: editingSchool.manager_name,
        manager_phone: editingSchool.manager_phone
      });

      // 2. Direct update in Supabase if online
      try {
        await supabase
          .from('tenants')
          .update({
            name: editingSchool.name.trim(),
            slug: editingSchool.slug.trim().toLowerCase().replace(/\s+/g, '-')
          })
          .eq('id', editingSchool.id);
      } catch (_) {}

      setSuccess(`تم تحديث بيانات مدرسة "${editingSchool.name}" بنجاح!`);
      setEditingSchool(null);
      loadSchools();
    } catch (err: any) {
      setError(err.message || 'تعذر تحديث بيانات المدرسة');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSchool = async (schoolId: string) => {
    setLoading(true);
    setError(null);
    try {
      const targetSchool = schools.find(s => s.id === schoolId || s.slug === schoolId);
      const slugOrId = targetSchool ? targetSchool.slug : schoolId;

      // 1. Delete via superAdminService (cache + localStorage + Supabase)
      await superAdminService.deleteSchool(slugOrId);

      // 2. Direct delete in Supabase if online
      try {
        await supabase.from('tenants').delete().eq('id', schoolId);
      } catch (_) {}

      setSuccess('تم حذف الفرع المدرسي بنجاح.');
      setDeleteConfirm(null);
      loadSchools();
    } catch (err: any) {
      setError(err.message || 'تعذر حذف الفرع');
    } finally {
      setLoading(false);
    }
  };

  const handleConsoleJump = (school: NationalSchoolItem) => {
    // 1. Set active tenant in context and localStorage
    if (setActiveTenant) {
      setActiveTenant({
        id: school.slug,
        name: school.name,
        slug: school.slug
      } as any);
    }
    localStorage.setItem('lms_active_tenant', school.slug);
    localStorage.setItem('preferred_tenant_id', school.id || school.slug);

    // 2. Navigate straight into School Admin Dashboard with explicit tenantId param
    navigate(`/school-admin?tenantId=${school.slug}`);
  };

  const handleExportCSV = () => {
    superAdminService.exportSchoolsToCSV(schools);
  };

  const filteredSchools = schools.filter(s => {
    const matchesSearch = 
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      s.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (s.governorate && s.governorate.includes(searchQuery)) ||
      (s.manager_name && s.manager_name.includes(searchQuery));
    
    const matchesStatus = statusFilter === 'all' || s.accreditation_status === statusFilter;
    const matchesGov = govFilter === 'all' || s.governorate === govFilter;

    return matchesSearch && matchesStatus && matchesGov;
  });

  return (
    <div className="space-y-6 text-right font-sans" dir="rtl">
      {/* Top Header & Overview */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 p-6 rounded-3xl shadow-xl">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-xs font-black mb-2">
            <School className="w-3.5 h-3.5" />
            <span>منظومة الحوكمة والفروع المدرسية للمنصة الوطنية</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
            <Building2 className="w-6 h-6 text-indigo-400" />
            <span>إدارة وتراخيص المدارس والفروع التعليمية 🏫</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            متابعة الفروع المدرسية المعتمدة، الدخول الفوري للوحة تحكم الفرع، واستعراض الصفحات العامة للترويج وقبول الطلاب
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleExportCSV}
            className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl font-bold text-xs flex items-center gap-2 border border-slate-700 transition-all shadow-sm"
            title="تصدير كشف المدارس كملف Excel / CSV"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>تصدير الكشف (CSV)</span>
          </button>

          {isSuperAdmin && (
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-600/30"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مدرسة جديدة</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-900/60 border border-slate-800 p-4 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="ابحث باسم المدرسة، المعرف، أو المحافظة..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-9 pl-4 py-2.5 bg-slate-800/80 border border-slate-700 rounded-xl focus:ring-2 focus:ring-indigo-500 text-slate-100 placeholder-slate-400 outline-none text-xs transition-all"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          <div className="flex bg-slate-800/90 p-1 rounded-xl border border-slate-700">
            <button
              onClick={() => setStatusFilter('all')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                statusFilter === 'all' ? "bg-indigo-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
              )}
            >
              الكل ({schools.length})
            </button>
            <button
              onClick={() => setStatusFilter('certified')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                statusFilter === 'certified' ? "bg-emerald-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
              )}
            >
              معتمدة
            </button>
            <button
              onClick={() => setStatusFilter('pending')}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-bold transition-all",
                statusFilter === 'pending' ? "bg-amber-600 text-white shadow-sm" : "text-slate-400 hover:text-white"
              )}
            >
              قيد التفعيل
            </button>
          </div>

          <select
            value={govFilter}
            onChange={(e) => setGovFilter(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-xl px-3 py-2 outline-none font-bold focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">كافة المحافظات</option>
            <option value="صنعاء">صنعاء</option>
            <option value="عدن">عدن</option>
            <option value="تعز">تعز</option>
            <option value="حضرموت">حضرموت</option>
            <option value="إب">إب</option>
            <option value="الحديدة">الحديدة</option>
            <option value="ذمار">ذمار</option>
          </select>
        </div>
      </div>

      {/* Notifications */}
      {error && (
        <div className="p-4 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-2xl flex items-center gap-3 text-xs font-bold">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 rounded-2xl space-y-3 text-xs">
          <div className="flex items-center gap-3 font-bold">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span>{success}</span>
          </div>
          {lastInviteLink && (
            <div className="bg-slate-900 p-3 rounded-xl border border-emerald-500/30 flex items-center justify-between gap-3">
              <div className="truncate font-mono text-[11px] text-emerald-400" dir="ltr">
                {lastInviteLink}
              </div>
              <button
                onClick={() => {
                  copyTextToClipboard(lastInviteLink!);
                  setSuccess('تم نسخ رابط الدعوة إلى الحافظة!');
                }}
                className="p-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-all shrink-0"
                title="نسخ الرابط"
              >
                <Copy className="w-4 h-4" />
              </button>
            </div>
          )}
          {createdTempPassword && (
            <div className="bg-amber-500/10 border border-amber-500/30 p-2.5 rounded-xl text-amber-300 flex items-center justify-between text-xs">
              <span>كلمة المرور المؤقتة لمدير المدرسة: <strong className="font-mono text-white ml-2">{createdTempPassword}</strong></span>
              <button
                onClick={() => copyTextToClipboard(createdTempPassword!)}
                className="p-1 hover:bg-amber-500/20 rounded text-amber-300"
                title="نسخ كلمة المرور"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Schools Cards Grid */}
      {loading ? (
        <div className="p-16 flex flex-col items-center justify-center text-slate-400 gap-3">
          <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
          <span className="text-xs font-bold">جارٍ تحميل قائمة المدارس والمؤسسات التعليمية...</span>
        </div>
      ) : filteredSchools.length === 0 ? (
        <div className="p-12 text-center bg-slate-900/40 border border-slate-800 rounded-3xl text-slate-400 space-y-3">
          <School className="w-12 h-12 text-slate-600 mx-auto" />
          <p className="font-bold text-sm">لم يتم العثور على أي مدارس مطابقة للبحث</p>
          <p className="text-xs text-slate-500">جرب تغيير معايير البحث أو تصفية المحافظة</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSchools.map((school) => {
            const isCertified = school.accreditation_status === 'certified';
            const isPending = school.accreditation_status === 'pending';

            return (
              <motion.div
                key={school.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-slate-900 border border-slate-800 rounded-3xl p-5 hover:border-indigo-500/50 hover:shadow-xl hover:shadow-indigo-500/10 transition-all flex flex-col justify-between group relative overflow-hidden"
              >
                {/* Top Badges & Crest */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="w-13 h-13 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 p-2 flex items-center justify-center text-indigo-400 shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-all shadow-inner overflow-hidden">
                      {school.logo_url ? (
                        <img src={school.logo_url} alt={school.name} className="w-full h-full object-cover rounded-xl" />
                      ) : (
                        <School className="w-7 h-7 text-emerald-600 dark:text-emerald-400" />
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      {isCertified ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-black">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>معتمدة رسمياً</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-[10px] font-black">
                          <AlertCircle className="w-3 h-3" />
                          <span>قيد التفعيل</span>
                        </span>
                      )}

                      <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 font-mono text-[10px] border border-slate-700" dir="ltr">
                        /{school.slug}
                      </span>
                    </div>
                  </div>

                  {/* School Title & Location */}
                  <h3 className="text-base font-black text-white group-hover:text-indigo-400 transition-colors line-clamp-1 mb-1">
                    {school.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-4">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      <span>{school.governorate || 'صنعاء'} - {school.city || 'المركز'}</span>
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1.5 flex-wrap">
                      <span>المدير: <strong className="text-slate-300">{school.manager_name || 'غير محدد'}</strong></span>
                      {school.manager_phone && (
                        <a
                          href={formatWhatsAppUrl(school.manager_phone) || `https://wa.me/${school.manager_phone.replace(/[^\d]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/20 text-[10px] font-mono transition-colors"
                          title="مراسلة المدير عبر واتساب"
                          dir="ltr"
                        >
                          <WhatsAppIcon className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>{school.manager_phone}</span>
                        </a>
                      )}
                    </span>
                  </div>

                  {/* Mini Stats Matrix */}
                  <div className="grid grid-cols-2 gap-2 bg-slate-950/60 p-3 rounded-2xl border border-slate-800/80 mb-5">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-sky-400" />
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold">الطلاب المسجلون</div>
                        <div className="text-xs font-black text-white">{school.total_students || 0} طالب</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      <div>
                        <div className="text-[10px] text-slate-400 font-bold">الكادر التعليمي</div>
                        <div className="text-xs font-black text-white">{school.total_teachers || 0} معلماً</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Actions Row */}
                <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleConsoleJump(school)}
                      className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 transition-all shadow-md shadow-indigo-600/20"
                      title="الدخول إلى لوحة إدارة هذا الفرع المدرسي"
                    >
                      <span>لوحة الفرع</span>
                      <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                    </button>

                    <a
                      href={`/s/${school.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="p-2 bg-slate-800 hover:bg-slate-700 text-sky-400 rounded-xl transition-all"
                      title="معاينة الصفحة الترويجية العامة للمدرسة"
                    >
                      <Eye className="w-4 h-4" />
                    </a>
                  </div>

                  <div className="flex items-center gap-1">
                    {isPending && (
                      <button
                        onClick={() => handleCopyInvitation(school)}
                        className="p-2 text-amber-400 hover:bg-amber-500/10 rounded-xl transition-all"
                        title="نسخ رابط دعوة المدير"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    )}

                    <button
                      onClick={() => setEditingSchool(school)}
                      className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-all"
                      title="تعديل بيانات الفرع"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    {isSuperAdmin && (
                      <button
                        onClick={() => setDeleteConfirm(school.id)}
                        className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all"
                        title="حذف الفرع"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Delete Confirm Modal Overlay */}
                <AnimatePresence>
                  {deleteConfirm === school.id && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 bg-slate-950/95 backdrop-blur-sm z-20 flex flex-col items-center justify-center p-4 text-center"
                    >
                      <AlertCircle className="w-9 h-9 text-rose-500 mb-2" />
                      <h4 className="font-black text-white text-sm mb-1">هل أنت متأكد من حذف الفرع؟</h4>
                      <p className="text-[11px] text-slate-400 mb-4 px-2">سيتم إلغاء قيد هذا الفرع المدرسي وسائر بياناته.</p>
                      <div className="flex items-center gap-2 w-full">
                        <button
                          onClick={() => setDeleteConfirm(null)}
                          className="flex-1 py-2 bg-slate-800 text-slate-300 text-xs font-bold rounded-xl hover:bg-slate-700 transition-all"
                        >
                          إلغاء
                        </button>
                        <button
                          onClick={() => handleDeleteSchool(school.id)}
                          className="flex-1 py-2 bg-rose-600 text-white text-xs font-black rounded-xl hover:bg-rose-500 transition-all shadow-md shadow-rose-600/30"
                        >
                          تأكيد الحذف
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Create School Modal */}
      <AnimatePresence>
        {isCreating && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
              onClick={() => setIsCreating(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden p-6 text-right"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
                <div>
                  <h3 className="text-lg font-black text-white">إضافة وتدشين مدرسة جديدة 🏫</h3>
                  <p className="text-xs text-slate-400">إدخال البيانات الرسمية واعتماد الفرع المدرسي في المنصة الوطنية</p>
                </div>
                <button onClick={() => setIsCreating(false)} className="p-2 hover:bg-slate-800 text-slate-400 rounded-xl">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSchool} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">اسم المدرسة الرسمي *</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: مدرسة النهضة الحديثة الأهلية"
                      value={formName}
                      onChange={(e) => {
                        setFormName(e.target.value);
                        if (!formSlug) {
                          setFormSlug(e.target.value.toLowerCase().trim().replace(/\s+/g, '-'));
                        }
                      }}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المعرف الرقمي بالرابط (Slug) *</label>
                    <input
                      type="text"
                      required
                      placeholder="al-nahda-school"
                      value={formSlug}
                      onChange={(e) => setFormSlug(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المحافظة</label>
                    <select
                      value={formGov}
                      onChange={(e) => setFormGov(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-bold outline-none"
                    >
                      <option value="صنعاء">صنعاء</option>
                      <option value="عدن">عدن</option>
                      <option value="تعز">تعز</option>
                      <option value="حضرموت">حضرموت</option>
                      <option value="إب">إب</option>
                      <option value="الحديدة">الحديدة</option>
                      <option value="ذمار">ذمار</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المدينة / الحي</label>
                    <input
                      type="text"
                      placeholder="مثال: الأمانة - السبعين"
                      value={formCity}
                      onChange={(e) => setFormCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">اسم المدير المسؤول</label>
                    <input
                      type="text"
                      placeholder="أ.د. عبد الله الصالحي"
                      value={formManagerName}
                      onChange={(e) => setFormManagerName(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">رقم هاتف / واتساب المدير</label>
                    <input
                      type="text"
                      placeholder="+967771234567"
                      value={formManagerPhone}
                      onChange={(e) => setFormManagerPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">البريد الإلكتروني للإدارة</label>
                    <input
                      type="email"
                      placeholder="principal@school.ye"
                      value={formManagerEmail}
                      onChange={(e) => setFormManagerEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">رقم الترخيص الوزاري</label>
                    <input
                      type="text"
                      placeholder="MOE-YE-2024-9021"
                      value={formLicense}
                      onChange={(e) => setFormLicense(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="flex-1 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-bold transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-indigo-600/30 flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'اعتماد وتدشين المدرسة'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit School Modal */}
      <AnimatePresence>
        {editingSchool && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
              onClick={() => setEditingSchool(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden p-6 text-right"
            >
              <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
                <div>
                  <h3 className="text-lg font-black text-white">تعديل بيانات المدرسة</h3>
                  <p className="text-xs text-slate-400">معرف الفرع: {editingSchool.slug}</p>
                </div>
                <button onClick={() => setEditingSchool(null)} className="p-2 hover:bg-slate-800 text-slate-400 rounded-xl">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdateSchool} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">اسم المدرسة الرسمي</label>
                    <input
                      type="text"
                      required
                      value={editingSchool.name}
                      onChange={(e) => setEditingSchool({ ...editingSchool, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المعرف الرقمي (Slug)</label>
                    <input
                      type="text"
                      required
                      value={editingSchool.slug}
                      onChange={(e) => setEditingSchool({ ...editingSchool, slug: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                      dir="ltr"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المحافظة</label>
                    <select
                      value={editingSchool.governorate || 'صنعاء'}
                      onChange={(e) => setEditingSchool({ ...editingSchool, governorate: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                    >
                      <option value="أمانة العاصمة / صنعاء">أمانة العاصمة / صنعاء</option>
                      <option value="صنعاء">صنعاء</option>
                      <option value="عدن">عدن</option>
                      <option value="تعز">تعز</option>
                      <option value="حضرموت">حضرموت</option>
                      <option value="إب">إب</option>
                      <option value="الحديدة">الحديدة</option>
                      <option value="ذمار">ذمار</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">المديرية / المدينة</label>
                    <input
                      type="text"
                      value={editingSchool.city || ''}
                      onChange={(e) => setEditingSchool({ ...editingSchool, city: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1">اسم مدير المدرسة</label>
                    <input
                      type="text"
                      value={editingSchool.manager_name || ''}
                      onChange={(e) => setEditingSchool({ ...editingSchool, manager_name: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-bold focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-300 mb-1">رقم هاتف / واتساب المدير</label>
                    <input
                      type="text"
                      value={editingSchool.manager_phone || ''}
                      onChange={(e) => setEditingSchool({ ...editingSchool, manager_phone: e.target.value })}
                      placeholder="+967..."
                      className="w-full px-3.5 py-2.5 bg-slate-800 border border-slate-700 rounded-xl text-slate-100 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setEditingSchool(null)}
                    className="flex-1 py-2.5 bg-slate-800 text-slate-300 rounded-xl text-xs font-bold hover:bg-slate-700 transition-all"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-indigo-600/30 flex items-center justify-center gap-2"
                  >
                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'حفظ التعديلات'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
