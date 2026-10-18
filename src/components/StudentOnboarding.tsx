import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { Loader2, GraduationCap, MapPin, School, User, ChevronDown } from 'lucide-react';
import { motion } from 'motion/react';
import { GradeSelector } from './GradeSelector';

const YEMEN_CITIES = [
  { value: 'صنعاء', label: 'صنعاء (أمانة العاصمة)' },
  { value: 'عدن', label: 'عدن' },
  { value: 'تعز', label: 'تعز' },
  { value: 'الحديدة', label: 'الحديدة' },
  { value: 'إب', label: 'إب' },
  { value: 'حضرموت', label: 'حضرموت (المكلا / سيئون)' },
  { value: 'ذمار', label: 'ذمار' },
  { value: 'مأرب', label: 'مأرب' },
  { value: 'صعدة', label: 'صعدة' },
  { value: 'حجة', label: 'حجة' },
  { value: 'عمران', label: 'عمران' },
  { value: 'البيضاء', label: 'البيضاء' },
  { value: 'لحج', label: 'لحج' },
  { value: 'أبين', label: 'أبين' },
  { value: 'شبوة', label: 'شبوة' },
  { value: 'المهرة', label: 'المهرة' },
  { value: 'الضالع', label: 'الضالع' },
  { value: 'الجوف', label: 'الجوف' },
  { value: 'ريمة', label: 'ريمة' },
  { value: 'المحويت', label: 'المحويت' },
  { value: 'سقطرى', label: 'أرخبيل سقطرى' }
];


export const StudentOnboarding: React.FC<{ onComplete: () => void }> = ({ onComplete }) => {
  const { profile, refreshData } = useAuth();
  const [loading, setLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState<'student' | 'parent' | null>(profile?.role as any || null);
  const [selectedGrade, setSelectedGrade] = useState<number | string>(() => {
    if (profile?.grade) {
      const parsed = parseInt(String(profile.grade), 10);
      return isNaN(parsed) ? 10 : parsed;
    }
    return 10;
  });
  const [city, setCity] = useState('');

  const [schoolName, setSchoolName] = useState('');
  const [parentId, setParentId] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !selectedRole) return;
    
    setLoading(true);
    setError(null);

    try {
      // If parent, just update role and complete
      if (selectedRole === 'parent') {
        const { error: updateError } = await supabase
          .from('profiles')
          .update({ 
            role: 'parent',
            updated_at: new Date().toISOString()
          })
          .eq('id', profile.id);

        if (updateError) throw updateError;
        
        // Also update membership in general tenant if it exists
        const { data: generalTenant } = await supabase
          .from('tenants')
          .select('id')
          .eq('slug', 'general')
          .single();
          
        if (generalTenant) {
          await supabase
            .from('memberships')
            .update({ role: 'parent' })
            .eq('user_id', profile.id)
            .eq('tenant_id', generalTenant.id);
        }

        await refreshData();
        onComplete();
        return;
      }

      // Student flow
      // Validate parent ID if provided
      if (parentId) {
        const { data: parentProfile, error: parentError } = await supabase
          .from('profiles')
          .select('id, role')
          .eq('id', parentId)
          .single();

        if (parentError || !parentProfile) {
          throw new Error('Invalid Parent ID. Please check and try again.');
        }
        if (parentProfile.role !== 'parent') {
          throw new Error('The provided ID does not belong to a parent account.');
        }
      }

      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          role: 'student',
          grade: String(selectedGrade || profile.grade || '10'),
          city,
          school_name: schoolName.trim() || null,
          parent_id: parentId.trim() || null,
          updated_at: new Date().toISOString()
        })
        .eq('id', profile.id);

      if (updateError) throw updateError;

      // Ensure membership is 'student'
      const { data: generalTenant } = await supabase
        .from('tenants')
        .select('id')
        .eq('slug', 'general')
        .single();
        
      if (generalTenant) {
        await supabase
          .from('memberships')
          .update({ role: 'student' })
          .eq('user_id', profile.id)
          .eq('tenant_id', generalTenant.id);
      }

      // If parent ID is provided, link them in the parent_student table for the general tenant
      if (parentId && generalTenant) {
        // Check if link already exists
        const { data: existingLink } = await supabase
          .from('parent_student')
          .select('id')
          .eq('parent_id', parentId)
          .eq('student_id', profile.id)
          .eq('tenant_id', generalTenant.id)
          .maybeSingle();

        if (!existingLink) {
          await supabase
            .from('parent_student')
            .insert({
              parent_id: parentId,
              student_id: profile.id,
              tenant_id: generalTenant.id
            });
        }
      }
      
      await refreshData();
      onComplete();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden"
      >
        <div className="p-6 bg-indigo-600 text-white text-center">
          <div className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <GraduationCap className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold">مرحباً بك في المنصة!</h2>
          <p className="text-indigo-100 mt-1">دعنا نقوم بإعداد ملفك الشخصي.</p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4" dir="rtl">
          {error && (
            <div className="p-3 bg-red-50 text-red-600 text-sm rounded-xl border border-red-100">
              {error}
            </div>
          )}

          {!profile?.role && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">أنا...</label>
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => setSelectedRole('student')}
                  className={`flex-1 py-2 rounded-xl border font-semibold transition-all ${
                    selectedRole === 'student' 
                      ? "bg-indigo-50 border-indigo-200 text-indigo-700" 
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  طالب
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRole('parent')}
                  className={`flex-1 py-2 rounded-xl border font-semibold transition-all ${
                    selectedRole === 'parent' 
                      ? "bg-indigo-50 border-indigo-200 text-indigo-700" 
                      : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  ولي أمر
                </button>
              </div>
            </div>
          )}

          {selectedRole === 'student' && (
            <>
              <div>
                <GradeSelector
                  value={selectedGrade}
                  onChange={(val: number) => setSelectedGrade(val)}
                  label="الصف الدراسي *"
                  placeholder="اختر صفك الدراسي في اليمن..."
                  country="YE"
                  theme="light"
                  required
                  enableTracks={true}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">* المدينة / المحافظة</label>
                <div className="relative">
                  <MapPin className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
                  <select
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full pr-10 pl-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 appearance-none text-slate-800 text-sm font-medium transition-all cursor-pointer"
                  >
                    <option value="" disabled>اختر المدينة / المحافظة في اليمن</option>
                    {YEMEN_CITIES.map(c => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">اسم المدرسة (اختياري)</label>
                <div className="relative">
                  <School className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="مثال: مدرسة الوحدة"
                    className="w-full pr-10 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 placeholder-slate-500 text-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">معرف ولي الأمر (اختياري)</label>
                <div className="relative">
                  <User className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                  <input
                    type="text"
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    placeholder="اطلب من ولي أمرك معرفه الخاص"
                    className="w-full pr-10 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 placeholder-slate-500 text-slate-800"
                  />
                </div>
                <p className="text-xs text-slate-500 mt-1">هذا يربط حسابك بلوحة تحكم ولي أمرك.</p>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading || !selectedRole || (selectedRole === 'student' && (!city || !selectedGrade))}
            className="w-full py-3 mt-4 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-lg shadow-indigo-200 transition-all flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer"
          >
            {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'إكمال الإعداد'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};
