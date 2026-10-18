import React, { useState, useEffect } from 'react';
import { 
  Users, 
  Search, 
  Filter, 
  Shield, 
  GraduationCap, 
  Phone, 
  Mail, 
  CheckCircle2, 
  Edit3, 
  Building2, 
  Sparkles,
  MessageCircle,
  Loader2
} from 'lucide-react';
import { WhatsAppIcon } from '../ui';
import { superAdminService, NationalUserItem } from '../../services/superAdminService';

export const NationalUsersTab: React.FC = () => {
  const [users, setUsers] = useState<NationalUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [selectedRole, setSelectedRole] = useState<any>('student');

  useEffect(() => {
    loadUsers();
  }, [roleFilter]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await superAdminService.getNationalUsers(search, roleFilter);
      setUsers(res.users);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadUsers();
  };

  const handleSaveRole = async (userId: string) => {
    try {
      await superAdminService.updateUserRole(userId, selectedRole);
      setEditingUserId(null);
      loadUsers();
    } catch (err) {
      console.error('Failed to update role', err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900/80 border border-slate-800 p-5 rounded-3xl">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-sky-400" />
            <span>الدليل الوطني الشامل للمستخدمين وإدارة الصلاحيات</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            البحث في كافة حسابات المنصة بالاسم، البريد، كود الطالب، أو رقم هاتف ولي الأمر (Phone ID)
          </p>
        </div>

        <div className="bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-bold px-3.5 py-1.5 rounded-full flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" />
          <span>إجمالي السجلات: {total} مستخدم</span>
        </div>
      </div>

      {/* Search and Filters */}
      <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="ابحث بالاسم، هاتف ولي الأمر (77XXXXXXX)، كود الطالب، أو البريد..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-900 border border-slate-800 rounded-2xl pr-10 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="flex-1 bg-slate-900 border border-slate-800 rounded-2xl px-4 py-2.5 text-xs text-slate-200 focus:outline-none focus:border-sky-500"
          >
            <option value="all">كل الأدوار والصلاحيات</option>
            <option value="student">طلاب (Students)</option>
            <option value="parent">أولياء أمور (Parents)</option>
            <option value="teacher">معلمون (Teachers)</option>
            <option value="school_admin">مدراء مدارس (School Admins)</option>
            <option value="super_admin">مشرفون عموم (Super Admins)</option>
          </select>

          <button
            type="submit"
            className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white rounded-2xl text-xs font-bold transition-all cursor-pointer"
          >
            بحث
          </button>
        </div>
      </form>

      {/* Users Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="p-12 text-center text-slate-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-sky-500" />
            <span className="text-xs font-bold">جارٍ تحميل دليل المستخدمين الوطني...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-950/70 text-slate-400 font-bold border-b border-slate-800">
                <tr>
                  <th className="p-4">المستخدم</th>
                  <th className="p-4">الدور والصلاحية</th>
                  <th className="p-4">المعرف / الهاتف / البريد</th>
                  <th className="p-4">المدرسة والارتباط</th>
                  <th className="p-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-8 text-center text-slate-500 font-bold">
                      لا يوجد مستخدمون مطابقون لمعايير البحث.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isEditing = editingUserId === u.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-800/30 transition-colors">
                        {/* Name */}
                        <td className="p-4 space-y-0.5">
                          <div className="font-black text-white text-sm flex items-center gap-1.5">
                            <span>{u.full_name}</span>
                            {u.role === 'super_admin' && (
                              <span className="text-[10px] bg-amber-500/20 text-amber-300 px-1.5 py-0.2 rounded font-black border border-amber-500/30">
                                رعاية وطنية 👑
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            ID: {u.id}
                          </div>
                        </td>

                        {/* Role Badge */}
                        <td className="p-4">
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <select
                                value={selectedRole}
                                onChange={(e) => setSelectedRole(e.target.value)}
                                className="bg-slate-950 border border-slate-700 text-white rounded-lg px-2 py-1 text-xs"
                              >
                                <option value="student">طالب</option>
                                <option value="parent">ولي أمر</option>
                                <option value="teacher">معلم</option>
                                <option value="school_admin">مدير مدرسة</option>
                                <option value="super_admin">مشرف عام</option>
                              </select>
                              <button
                                onClick={() => handleSaveRole(u.id)}
                                className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold"
                              >
                                حفظ
                              </button>
                              <button
                                onClick={() => setEditingUserId(null)}
                                className="px-2 py-1 bg-slate-800 text-slate-400 rounded text-[10px]"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              {u.role === 'student' && (
                                <span className="bg-sky-500/10 text-sky-400 border border-sky-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  🎓 طالب {u.grade ? `(الصف ${u.grade})` : ''}
                                </span>
                              )}
                              {u.role === 'parent' && (
                                <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  👨‍👩‍👦 ولي أمر {u.children_count ? `(${u.children_count} أبناء)` : ''}
                                </span>
                              )}
                              {u.role === 'teacher' && (
                                <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  👨‍🏫 كادر تعليمي معتمد
                                </span>
                              )}
                              {u.role === 'school_admin' && (
                                <span className="bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
                                  🏛️ مدير فرع مدرسي
                                </span>
                              )}
                              {u.role === 'super_admin' && (
                                <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-black px-2.5 py-0.5 rounded-full">
                                  👑 مشرف عام وطني
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Identifiers */}
                        <td className="p-4 space-y-1">
                          {u.phone && (
                            <div className="text-slate-300 flex items-center gap-1 font-mono text-[11px]">
                              <Phone className="w-3 h-3 text-emerald-400" />
                              <span>{u.phone}</span>
                            </div>
                          )}
                          {u.email && (
                            <div className="text-slate-400 flex items-center gap-1 text-[11px]">
                              <Mail className="w-3 h-3 text-slate-500" />
                              <span className="truncate max-w-[200px]" title={u.email}>{u.email}</span>
                            </div>
                          )}
                        </td>

                        {/* School */}
                        <td className="p-4">
                          {u.school_name ? (
                            <div className="space-y-0.5">
                              <div className="text-slate-200 font-bold flex items-center gap-1">
                                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                                <span>{u.school_name}</span>
                              </div>
                              {u.school_slug && (
                                <a 
                                  href={`/school/${u.school_slug}`} 
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="text-[10px] text-sky-400 hover:underline font-mono"
                                >
                                  صفحة المدرسة ↗
                                </a>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-500 text-[11px]">تسجيل مستقل</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {u.phone && (
                              <a
                                href={`https://wa.me/967${u.phone.replace(/[^\d]/g, '').slice(-9)}`}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-lg transition-all"
                                title="محادثة واتساب"
                              >
                                <WhatsAppIcon className="w-4 h-4 shrink-0" />
                              </a>
                            )}
                            <button
                              onClick={() => {
                                setEditingUserId(u.id);
                                setSelectedRole(u.role);
                              }}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition-all"
                              title="تعديل صلاحية المستخدم"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
