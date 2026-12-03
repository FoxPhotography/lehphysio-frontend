import React, { useMemo, useState } from 'react';
import { Thumb } from '../components/common/Thumb';
import { m } from 'framer-motion';
import { Tv, Heart, MessageCircle, Send, Key } from 'lucide-react';
import { groupEpisodes, episodeNumber, episodeShortPrefix } from '../utils/episode';
import { Mascot } from '../components/games/ui/Mascot';

interface EpisodesProps {
  episodes: any[];
  navigateToEpisode: (id: number) => void;
  handleLikeEpisode: (id: number) => void;
  handleShareEpisode: (id: number) => void;
  user: any;
}

export const Episodes: React.FC<EpisodesProps> = ({
  episodes,
  navigateToEpisode,
  handleLikeEpisode,
  handleShareEpisode,
  user
}) => {
  const groups = useMemo(() => groupEpisodes(episodes || []), [episodes]);
  const [picked, setPicked] = useState<string | null>(null);
  const activeTab = picked && groups.some(g => g.key === picked) ? picked : 'all';
  const current = activeTab === 'all' ? null : groups.find(g => g.key === activeTab) || null;
  const allSorted = useMemo(
    () => [...(episodes || [])].sort((a: any, b: any) => (Number(b.id ?? b._id) || 0) - (Number(a.id ?? a._id) || 0)),
    [episodes]
  );
  const list = current ? current.episodes : allSorted;

  return (
    <div className="space-y-6 xl:pt-6 max-w-4xl mx-auto px-4 text-start">
      <div className="flex items-center gap-2.5">
        <Tv className="w-6 h-6 text-brand-orange" />
        <h2 className="text-xl md:text-2xl font-black text-white">الحلقات والبرامج</h2>
      </div>
      <p className="text-zinc-400 text-sm font-medium leading-relaxed max-w-2xl">
        اتفرج على الحلقة، دوّر على الكود السري وحل الكويز، واكسب لحد +250 XP في كل حلقة!
      </p>

      {/* Program / Season switcher */}
      {groups.length > 0 && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 pb-1" role="tablist" aria-label="البرامج والمواسم">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'all'}
            onClick={() => setPicked('all')}
            className={`shrink-0 flex items-center gap-2 ps-3.5 pe-2 py-2 rounded-xl border text-xs font-black cursor-pointer transition-colors ${
              activeTab === 'all' ? 'bg-brand-orange text-black border-brand-orange' : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/20'
            }`}
          >
            <span>الكل</span>
            <span className={`min-w-[22px] h-[22px] px-1.5 rounded-lg flex items-center justify-center text-2xs tabular-nums ${activeTab === 'all' ? 'bg-black/15' : 'bg-white/8 text-zinc-400'}`}>
              {allSorted.length}
            </span>
          </button>
          {groups.map(g => {
            const on = g.key === activeTab;
            return (
              <button
                key={g.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setPicked(g.key)}
                className={`shrink-0 flex items-center gap-2 ps-3.5 pe-2 py-2 rounded-xl border text-xs font-black cursor-pointer transition-colors ${
                  on ? 'bg-brand-orange text-black border-brand-orange' : 'bg-white/[0.03] text-zinc-300 border-white/10 hover:border-white/20'
                }`}
              >
                <span>{g.label}</span>
                <span className={`min-w-[22px] h-[22px] px-1.5 rounded-lg flex items-center justify-center text-2xs tabular-nums ${on ? 'bg-black/15' : 'bg-white/8 text-zinc-400'}`}>
                  {g.episodes.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {current && (
        <div className="flex items-end justify-between gap-3 border-b border-white/[0.06] pb-3">
          <div>
            <h3 className="text-lg font-black text-white">{current.label}</h3>
            <p className="text-2xs text-zinc-500 font-bold mt-0.5">
              {current.episodes.length} {current.episodes.length === 1 ? 'حلقة' : current.episodes.length <= 10 ? 'حلقات' : 'حلقة'}
            </p>
          </div>
        </div>
      )}
      
      <m.div 
        key={activeTab}
        initial="hidden"
        animate="show"
        variants={{
          hidden: { opacity: 0 },
          show: {
            opacity: 1,
            transition: { staggerChildren: 0.1 }
          }
        }}
        className="grid grid-cols-1 md:grid-cols-2 gap-6"
      >
        {list.map((ep: any, index: number) => (
          <m.div 
            key={ep.id}
            variants={{
              hidden: { opacity: 0, y: 20 },
              show: { opacity: 1, y: 0 }
            }}
            whileHover={{ y: -4 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => navigateToEpisode(ep.id)} 
            className="glass-card p-4 hover:border-brand-orange/40 hover:shadow-orange-glow/20 flex flex-col gap-3.5 cursor-pointer group transition-shadow"
          >
            <div className="w-full aspect-[16/9] rounded-xl bg-zinc-900 relative overflow-hidden border border-zinc-800/40">
              <Thumb src={ep.thumbnail_url} width={420} eager={index === 0} />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent opacity-80" />
              <span className="absolute top-3 end-3 flex items-center rounded-lg overflow-hidden text-2xs font-black border border-white/10 bg-black/55">
                <span className="px-2 py-1 text-zinc-300">{episodeShortPrefix(ep)}</span>
                <span className="px-2.5 py-1 bg-brand-orange text-black">الحلقة {episodeNumber(ep)}</span>
              </span>
              <span className="absolute bottom-3 start-3 inline-flex items-center gap-1.5 rounded-full bg-black/65 border border-white/10 px-2.5 py-1 text-2xs font-black text-brand-amber backdrop-blur-sm">
                <Key className="w-3 h-3 fill-current" />
                <span>كود + كويز</span>
              </span>
            </div>
            
            <div className="flex-1 space-y-2">
              <h3 dir="auto" className="text-base font-black text-white leading-snug group-hover:text-brand-orange transition-colors duration-200">
                {ep.title_ar}
              </h3>
              <p className="text-zinc-400 text-xs font-semibold leading-relaxed line-clamp-2">
                {ep.description}
              </p>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-zinc-900/60 text-2xs">
              <span className="flex items-center gap-1.5 font-extrabold text-brand-amber">
                <Key className="w-3.5 h-3.5 fill-current" />
                <span>كود سري + كويز</span>
              </span>
              <span className="text-zinc-500 font-semibold">
                {new Date(ep.created_at).toLocaleString('ar-EG-u-nu-latn', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
              </span>
            </div>

            {/* Actions row — matches PostCard on Home */}
            <div className="flex items-center gap-5 pt-3 border-t border-zinc-900/60">
              <button
                type="button"
                dir="ltr"
                aria-label={ep.isLiked ? 'إلغاء اللايك' : 'لايك'}
                aria-pressed={!!ep.isLiked}
                className={`h-10 -my-1 flex items-center gap-1.5 transition-colors select-none cursor-pointer ${ep.isLiked ? 'text-[#ff3b5c]' : 'text-zinc-200 hover:text-white'}`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleLikeEpisode(ep.id);
                }}
              >
                <m.span key={ep.isLiked ? 'on' : 'off'} initial={{ scale: ep.isLiked ? 0.6 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 14 }} className="flex">
                  <Heart className={`w-[24px] h-[24px] ${ep.isLiked ? 'fill-current' : ''}`} strokeWidth={1.9} />
                </m.span>
                <span className="text-sm font-bold tabular-nums leading-none">{ep.likes_count || 0}</span>
              </button>

              <button
                type="button"
                dir="ltr"
                aria-label="التعليقات"
                className="h-10 -my-1 flex items-center gap-1.5 text-zinc-200 hover:text-white transition-colors cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  navigateToEpisode(ep.id);
                  setTimeout(() => {
                    const inp = document.getElementById('episode-comment-input');
                    if (inp) inp.focus();
                  }, 150);
                }}
              >
                <MessageCircle className="w-[24px] h-[24px] -scale-x-100" strokeWidth={1.9} />
                <span className="text-sm font-bold tabular-nums leading-none">{ep.comments_count || 0}</span>
              </button>

              <button
                type="button"
                dir="ltr"
                aria-label="مشاركة"
                className="h-10 -my-1 flex items-center gap-1.5 text-zinc-200 hover:text-white transition-colors cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  handleShareEpisode(ep.id);
                }}
              >
                <Send className="w-[22px] h-[22px]" strokeWidth={1.9} />
                {(ep.shares_count || 0) > 0 && <span className="text-sm font-bold tabular-nums leading-none">{ep.shares_count}</span>}
              </button>
            </div>
          </m.div>
        ))}
      </m.div>

      {list.length === 0 && (
        <div className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/40 py-14 px-4 text-center flex flex-col items-center gap-3">
          <Mascot character="doctor" mood="sleeping" size={64} />
          <p className="text-sm font-black text-white">مفيش حلقات في الموسم ده لسه</p>
          <p className="text-xs text-zinc-500 font-semibold">تابعنا قريباً هينزل حلقات جديدة!</p>
        </div>
      )}
    </div>
  );
};
