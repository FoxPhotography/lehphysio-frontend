import React from 'react';
import { Flame, Lock, RotateCcw } from 'lucide-react';
import { m } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';
import { getStreakTheme } from '../../utils/streakTheme';
import { daysLabel } from '../../utils/format';
import { StreakFlame } from './Streak';

interface StreakRestoreBannerProps {
  compact?: boolean;
  onOpenRanks?: () => void;
  className?: string;
}

/**
 * Prompts a user who missed day(s) to re-ignite their broken streak via their
 * monthly rank allowance (Tier 1 = locked, Tier 2..5 = 1..4 restores/month).
 */
export const StreakRestoreBanner: React.FC<StreakRestoreBannerProps> = ({
  compact = false,
  onOpenRanks,
  className = '',
}) => {
  const { user, restoreBrokenStreak, setCurrentPage } = useAuth();
  const status = user?.streak_restore;

  if (!status || !status.restorable_days || status.restorable_days < 2) {
    return null;
  }

  const theme = getStreakTheme(status.restorable_days);
  const isRookie = status.limit <= 0;
  const outOfQuota = !isRookie && status.remaining <= 0;

  return (
    <m.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative overflow-hidden rounded-2xl border p-4 text-start ${className}`}
      style={{
        borderColor: `${theme.c2}66`,
        background: `linear-gradient(135deg, ${theme.c1}2b 0%, rgba(24,24,27,0.92) 55%, ${theme.c2}1c 100%)`,
        boxShadow: `0 8px 30px -14px ${theme.c2}88`,
      }}
    >
      <div className={`flex ${compact ? 'flex-col sm:flex-row' : 'flex-col sm:flex-row'} sm:items-center justify-between gap-3.5`}>
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border"
            style={{
              backgroundColor: `${theme.c2}1c`,
              borderColor: `${theme.c2}44`,
            }}
          >
            <StreakFlame days={status.restorable_days} size={34} />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs sm:text-sm font-black text-white">
                فوّت يوم؟ ستريك {daysLabel(status.restorable_days)} مستنيك 🔥
              </span>
              {!isRookie && (
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 tabular-nums">
                  متبقي {status.remaining}/{status.limit} الشهر ده
                </span>
              )}
            </div>

            <p className="text-[11px] font-bold text-zinc-300 mt-0.5 leading-relaxed">
              {isRookie ? (
                <span>
                  رتبة <strong className="text-zinc-100">مستجد</strong> مبتفتحش استرجاع الستريك — اجمع 5,000 XP واوصل لـ <strong className="text-amber-300">نازل تدريب</strong> ⚡
                </span>
              ) : outOfQuota ? (
                <span>
                  استخدمت كل محاولات الاسترجاع للشهر ده ({status.limit}/{status.limit}) — بتتجدد أول الشهر الجاي.
                </span>
              ) : (
                <span>
                  رجّع شعلة <strong style={{ color: theme.text }}>{theme.name}</strong> وكمل مكان ما وقفت قبل {status.expires_at || 'انتهاء الصلاحية'}!
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {isRookie ? (
            <button
              type="button"
              onClick={() => (onOpenRanks ? onOpenRanks() : setCurrentPage('profile'))}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-black text-zinc-200 flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-all"
            >
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>سلم الرتب</span>
            </button>
          ) : outOfQuota ? (
            <span className="px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-[11px] font-black text-zinc-400 inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-zinc-500" />
              <span>رصيد الشهر خلص</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void restoreBrokenStreak()}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-black text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition-transform shadow-lg"
              style={{
                background: `linear-gradient(90deg, ${theme.c3}, ${theme.c2})`,
                boxShadow: `0 0 24px ${theme.c2}55`,
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>إحياء الستريك 🔥</span>
            </button>
          )}
        </div>
      </div>
    </m.div>
  );
};
