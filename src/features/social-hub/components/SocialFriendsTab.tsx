import React from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Gift, 
  Sparkles, 
  Users, 
  Search, 
  Loader2, 
  Check, 
  Plus, 
  X, 
  Trash2,
  MessageSquare
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import { FriendshipRecord } from '../types';
import { getAvatarColor, getBadge } from '../constants';

interface SocialFriendsTabProps {
  gemsBalance: number;
  onOpenReferralModal: () => void;
  onOpenGiftModal: () => void;
  userSearch: string;
  onUserSearchChange: (query: string) => void;
  searching: boolean;
  searchResults: any[];
  friends: FriendshipRecord[];
  requests: FriendshipRecord[];
  outgoingRequests: any[];
  onSendFriendRequest: (friendId: string) => void;
  onAcceptRequest: (requestId: string) => void;
  onDeclineRequest: (requestId: string) => void;
  onRemoveFriend: (friendshipId: string) => void;
}

export const SocialFriendsTab: React.FC<SocialFriendsTabProps> = ({
  gemsBalance,
  onOpenReferralModal,
  onOpenGiftModal,
  userSearch,
  onUserSearchChange,
  searching,
  searchResults,
  friends,
  requests,
  outgoingRequests,
  onSendFriendRequest,
  onAcceptRequest,
  onDeclineRequest,
  onRemoveFriend
}) => {
  const navigate = useNavigate();
  return (
    <div className="space-y-6">
      {/* Points & Gifting Economy Banner */}
      <div className="bg-gradient-to-r from-purple-900/95 to-indigo-950 p-5 rounded-3xl border border-purple-500/30 text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-3.5 flex-row-reverse text-right">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-purple-500 to-indigo-500 flex items-center justify-center shadow-lg shadow-purple-500/30 shrink-0">
            <Gift className="w-6 h-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-row-reverse">
              <span className="text-xs font-black text-purple-300">اقتصاد النقاط والهدايا</span>
              <span className="text-[10px] bg-purple-500/20 border border-purple-400/30 text-purple-200 px-2 py-0.5 rounded-full font-bold">P2P</span>
            </div>
            <h4 className="text-sm font-black text-white mt-0.5">
              رصيدك الحالي: <span className="text-cyan-400 font-extrabold">{gemsBalance} نقطة</span> 💎
            </h4>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto shrink-0">
          <button
            onClick={onOpenReferralModal}
            className="w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-black text-xs shadow-lg shadow-amber-500/30 transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>دعوة أصدقاء (+100 نقطة)</span>
          </button>
          <button
            onClick={onOpenGiftModal}
            className="w-full sm:w-auto px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-black text-xs shadow-lg shadow-purple-600/30 transition-all flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
          >
            <Gift className="w-4 h-4" />
            <span>إهداء صديق أو تصدير كود</span>
          </button>
        </div>
      </div>

      {/* Friend Search & Add Box */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <h3 className="font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2 flex-row-reverse">
          <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <span>البحث عن زملاء دراسة وأصدقاء</span>
        </h3>
        <div className="relative">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="ابحث باسم الطالب أو الزميل (مثال: محمد، سارة، أحمد)..."
            value={userSearch}
            onChange={(e) => onUserSearchChange(e.target.value)}
            className="w-full pr-12 pl-4 py-3 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-right font-medium"
            dir="rtl"
          />
          {searching && (
            <div className="absolute left-4 top-1/2 -translate-y-1/2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
            </div>
          )}
        </div>

        {/* Search Results */}
        {searchResults.length > 0 && (
          <div className="mt-4 space-y-2 border-t border-slate-100 dark:border-slate-700 pt-4">
            <h4 className="text-xs font-bold text-slate-400 mb-2">نتائج البحث ({searchResults.length}):</h4>
            {searchResults.map(u => {
              const isAlreadyFriend = friends.some(f => f.user_id === u.id || f.friend_id === u.id);
              const isOutgoing = outgoingRequests.some(o => o.friend_id === u.id);
              const matchingIncoming = requests.find(r => r.user_id === u.id);

              return (
                <div key={u.id} className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-900/60 rounded-2xl border border-slate-100 dark:border-slate-800 flex-row-reverse">
                  <div className="flex items-center gap-3 flex-row-reverse">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shadow-sm overflow-hidden", getAvatarColor(u.full_name))}>
                      {u.avatar_url ? <img src={u.avatar_url} className="w-full h-full object-cover" alt="" /> : u.full_name?.[0] || '?'}
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900 dark:text-white text-sm">{u.full_name}</p>
                      <span className="text-[10px] text-slate-500 uppercase font-black tracking-wider">
                        {u.role === 'student' ? 'طالب' : u.role === 'teacher' ? 'معلم' : 'ولي أمر'}
                      </span>
                    </div>
                  </div>

                  {/* Friend status / action */}
                  {isAlreadyFriend ? (
                    <span className="text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-1.5 rounded-xl text-xs font-black border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      <span>صديقك 🤝</span>
                    </span>
                  ) : matchingIncoming ? (
                    <button
                      onClick={() => onAcceptRequest(matchingIncoming.id)}
                      className="bg-emerald-600 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all flex items-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>قبول الطلب</span>
                    </button>
                  ) : isOutgoing ? (
                    <span className="text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 rounded-xl text-xs font-black border border-amber-200 dark:border-amber-800">
                      طلب معلق ⏳
                    </span>
                  ) : (
                    <button 
                      onClick={() => onSendFriendRequest(u.id)}
                      className="bg-indigo-600 text-white px-4 py-1.5 rounded-xl text-xs font-bold hover:bg-indigo-700 transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>طلب صداقة</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending Friend Requests with Accept and Decline options */}
      {requests.length > 0 && (
        <div className="bg-amber-50/60 dark:bg-amber-950/20 p-6 rounded-3xl border border-amber-200/70 dark:border-amber-800/50">
          <h3 className="font-black text-amber-900 dark:text-amber-300 mb-4 flex items-center gap-2 text-sm flex-row-reverse">
            <span className="bg-amber-200 dark:bg-amber-900 text-amber-900 dark:text-amber-200 px-2.5 py-0.5 rounded-full text-xs font-extrabold">
              {requests.length}
            </span>
            <span>طلبات الصداقة الواردة التي تنتظر موافقتك</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {requests.map(r => (
              <div key={r.id} className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-amber-200 dark:border-amber-800 flex items-center justify-between shadow-sm flex-row-reverse">
                <div className="flex items-center gap-3 flex-row-reverse">
                  <div className={cn("w-11 h-11 rounded-xl flex items-center justify-center font-black text-base shadow-sm", getAvatarColor(r.profiles?.full_name || ''))}>
                    {r.profiles?.avatar_url ? (
                      <img src={r.profiles.avatar_url} className="w-full h-full object-cover rounded-xl" alt="" />
                    ) : (
                      r.profiles?.full_name?.[0] || '?'
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-slate-900 dark:text-white text-sm">{r.profiles?.full_name || 'طالب متميز'}</p>
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">يرغب في الانضمام لفريقك ✨</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button 
                    onClick={() => onAcceptRequest(r.id)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 shadow-sm cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>قبول</span>
                  </button>
                  <button 
                    onClick={() => onDeclineRequest(r.id)}
                    className="bg-slate-100 dark:bg-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950 text-slate-600 dark:text-slate-300 hover:text-rose-600 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 border border-slate-200 dark:border-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>رفض</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Friends List */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <h3 className="font-black text-slate-900 dark:text-white mb-4 flex items-center gap-2 flex-row-reverse">
          <Users className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <span>قائمة أصدقائي وأعضاء فريقي ({friends.length})</span>
        </h3>
        {friends.length === 0 ? (
          <div className="text-center py-10 text-slate-400">
            <Users className="w-12 h-12 mx-auto mb-2 opacity-40" />
            <p className="font-bold text-sm">لا يوجد أصدقاء مضافون بعد في فريقك.</p>
            <p className="text-xs text-slate-400 mt-1">استخدم شريط البحث في الأعلى للبحث عن زملائك وإرسال طلبات صداقة!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {friends.map(f => {
              const friendName = f.profiles?.full_name || 'بطل متميز';
              return (
                <div key={f.id} className="p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-100 dark:border-slate-800 flex flex-col items-center text-center group hover:bg-white dark:hover:bg-slate-800 hover:shadow-md transition-all relative">
                  <button 
                    onClick={() => onRemoveFriend(f.id)}
                    className="absolute top-2.5 left-2.5 p-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-lg opacity-0 group-hover:opacity-100 transition-all hover:bg-rose-100 cursor-pointer"
                    title="إلغاء الصداقة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  
                  <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center font-black text-2xl mb-3 shadow-lg border-2 border-white dark:border-slate-700 transform group-hover:scale-105 transition-all", getAvatarColor(friendName))}>
                    {f.profiles?.avatar_url ? (
                      <img src={f.profiles.avatar_url} alt={friendName} className="w-full h-full object-cover rounded-2xl" />
                    ) : (
                      friendName[0] || '?'
                    )}
                  </div>
                  <h4 className="font-black text-slate-800 dark:text-white truncate w-full">{friendName}</h4>
                  <p className="text-[11px] text-white bg-gradient-to-r from-indigo-500 to-purple-600 px-2.5 py-0.5 rounded-full font-black tracking-wide mt-1 shadow-sm">
                    {getBadge(friendName)}
                  </p>
                  
                  {/* Chat and P2P Points Gifting triggers */}
                  <div className="flex items-center gap-1.5 w-full mt-3.5">
                    <button 
                      onClick={() => navigate(`/chat?user=${f.profiles?.id || f.friend_id || f.user_id}`)}
                      className="flex-1 py-1.5 px-2 rounded-xl bg-teal-50 dark:bg-teal-950/40 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-xs font-bold transition-all flex items-center justify-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                      title="محادثة فورية"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      <span>محادثة</span>
                    </button>
                    <button 
                      onClick={onOpenGiftModal}
                      className="flex-1 py-1.5 px-2 rounded-xl bg-purple-50 dark:bg-purple-950/40 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-xs font-bold transition-all flex items-center justify-center gap-1 shadow-xs active:scale-95 cursor-pointer"
                      title="إهداء نقاط"
                    >
                      <Gift className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                      <span>إهداء 💎</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
