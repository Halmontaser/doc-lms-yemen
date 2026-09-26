import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Layers } from 'lucide-react';
import { EmptyState } from './EmptyState';

export function FlashcardDeck({ flashcards }: { flashcards: any[] }) {
  const [idx, setIdx] = useState(0);
  const [flip, setFlip] = useState(false);

  if (!flashcards || !flashcards.length) return <EmptyState icon={Layers} message="لا توجد بطاقات تعليمية متاحة" color="text-slate-400" />;

  const card = flashcards[idx];

  return (
    <div className="p-4 sm:p-8 flex flex-col items-center justify-center min-h-[450px]" dir="rtl">
      <motion.div
        animate={{ rotateY: flip ? 180 : 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-md aspect-[3/2] rounded-3xl bg-gradient-to-br from-slate-800/90 via-slate-800 to-slate-900 border border-emerald-500/30 p-8 flex items-center justify-center text-center cursor-pointer shadow-2xl relative overflow-hidden"
        onClick={() => setFlip(!flip)}
      >
        {card.is_custom && (
          <span className="absolute top-3 right-4 text-[10px] font-black text-amber-300 bg-amber-950/80 border border-amber-500/40 px-2.5 py-0.5 rounded-full shadow-sm z-20">
            ⭐ مضافة بواسطة {card.added_by_name || 'المعلم'}
          </span>
        )}
        <p className={"text-white text-lg sm:text-xl font-bold leading-relaxed " + (flip ? "[transform:rotateY(180deg)] text-emerald-300" : "")}>
          {flip ? card.back : card.front}
        </p>
        <span className="absolute bottom-3 right-4 text-[10px] text-slate-500 font-bold">
          {flip ? 'الوجه الخلفي (الإجابة)' : 'انقر لقلب البطاقة ↺'}
        </span>
      </motion.div>

      <div className="flex items-center gap-4 mt-6">
        <button onClick={(e) => { e.stopPropagation(); setFlip(false); setIdx((idx - 1 + flashcards.length) % flashcards.length); }} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-2xl text-white text-xs font-bold border border-white/10 shadow-md">السابق</button>
        <span className="text-slate-400 text-xs font-bold px-3 py-1 bg-slate-900 rounded-xl border border-white/5">{idx + 1} / {flashcards.length}</span>
        <button onClick={(e) => { e.stopPropagation(); setFlip(false); setIdx((idx + 1) % flashcards.length); }} className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 rounded-2xl text-white text-xs font-bold border border-white/10 shadow-md">التالي</button>
      </div>
    </div>
  );
}
