import React, { useEffect, useState } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { RotateCcw } from 'lucide-react';
import { getStreakTheme } from '../../utils/streakTheme';
import { daysLabel } from '../../utils/format';
import { StreakFlame } from './Streak';

export type StreakRestorePhase = 'charging' | 'burst' | 'revealed';

interface StreakRestoreModalProps {
  open: boolean;
  phase: StreakRestorePhase;
  days: number;
  mode: 'gifted' | 'restored';
  remaining?: number;
  limit?: number;
  onClose: () => void;
}

const PARTICLES = Array.from({ length: 28 }, (_, i) => {
  const angle = (i / 28) * Math.PI * 2 + (i % 3) * 0.14;
  const distance = 115 + ((i * 41) % 140);
  return {
    id: i,
    x: Math.cos(angle) * distance,
    y: Math.sin(angle) * distance,
    size: 5 + (i % 4) * 3,
    rotate: (i % 2 === 0 ? 1 : -1) * (100 + ((i * 47) % 240)),
    delay: (i % 5) * 0.022,
    isRound: i % 2 === 0,
  };
});

const RISING_EMBERS = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  left: `${(i * 39 + 7) % 94}%`,
  size: 12 + (i % 3) * 5,
  dur: 2.2 + (i % 4) * 0.65,
  delay: (i % 5) * 0.35,
  drift: ((i % 2 === 0 ? 1 : -1) * (28 + (i % 4) * 18)),
}));

/**
 * Full-screen atmospheric celebration (no card box/frame) matching the native
 * streak arrival overlay, enhanced with the chest-style charging shake & burst.
 */
export const StreakRestoreModal: React.FC<StreakRestoreModalProps> = ({
  open,
  phase,
  days,
  mode,
  remaining,
  limit,
  onClose,
}) => {
  const [displayDays, setDisplayDays] = useState(0);
  const theme = getStreakTheme(days);

  useEffect(() => {
    if (!open || phase === 'charging') {
      setDisplayDays(0);
      return undefined;
    }
    if (days <= 0) return undefined;

    const duration = 680;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayDays(Math.max(1, Math.round(eased * days)));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, phase, days]);

  useEffect(() => {
    if (!open || phase !== 'revealed') return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, phase, onClose]);

  const isBurstOrRevealed = phase === 'burst' || phase === 'revealed';
  const badgeText = mode === 'gifted' ? `${theme.name} · إحياء الستريك` : `تم استرجاع الستريك · ${theme.name}`;
  const isLightCta = theme.key === 'gold' || theme.key === 'spark';

  return (
    <AnimatePresence>
      {open && (
        <m.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={phase === 'revealed' ? onClose : undefined}
          className="fixed inset-0 z-[10500] flex flex-col items-center justify-center bg-black/92 overflow-hidden px-6 select-none"
        >
          {/* Floating embers rising across the screen */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {RISING_EMBERS.map((e) => (
              <m.div
                key={e.id}
                initial={{ y: '105vh', opacity: 0, scale: 0.6 }}
                animate={{
                  y: '-12vh',
                  x: [0, e.drift, -e.drift * 0.5],
                  opacity: [0, 0.75, 0],
                  scale: [0.6, 1, 0.3],
                }}
                transition={{
                  duration: e.dur,
                  repeat: Infinity,
                  delay: e.delay,
                  ease: 'easeOut',
                }}
                style={{
                  left: e.left,
                  width: e.size,
                  height: e.size,
                  background: `radial-gradient(circle, ${theme.c3} 0%, ${theme.c2} 55%, transparent 100%)`,
                }}
                className="absolute rounded-full blur-[2px]"
              />
            ))}
          </div>

          {/* Ambient tier radial glow */}
          <m.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{
              scale: isBurstOrRevealed ? 1.25 : [0.9, 1.15, 0.95],
              opacity: isBurstOrRevealed ? 0.52 : 0.36,
            }}
            transition={{
              duration: isBurstOrRevealed ? 0.5 : 1.0,
              repeat: isBurstOrRevealed ? 0 : Infinity,
              repeatType: 'reverse',
            }}
            className="w-96 h-96 rounded-full blur-[110px] absolute z-0 pointer-events-none"
            style={{ background: theme.c2 }}
          />

          {/* Conic flare rays on burst & revealed */}
          {isBurstOrRevealed && (
            <m.div
              initial={{ opacity: 0, scale: 0.4, rotate: 0 }}
              animate={{ opacity: 0.4, scale: 1.2, rotate: 360 }}
              transition={{
                opacity: { duration: 0.35 },
                scale: { duration: 0.45, ease: 'easeOut' },
                rotate: { duration: 18, repeat: Infinity, ease: 'linear' },
              }}
              className="absolute w-[560px] h-[560px] rounded-full pointer-events-none"
              style={{
                background: `repeating-conic-gradient(from 0deg, ${theme.c2}35 0deg 10deg, transparent 10deg 28deg)`,
                maskImage: 'radial-gradient(circle, black 22%, transparent 68%)',
                WebkitMaskImage: 'radial-gradient(circle, black 22%, transparent 68%)',
              }}
            />
          )}

          {/* Screen flash on burst */}
          {isBurstOrRevealed && (
            <m.div
              initial={{ opacity: 0.8 }}
              animate={{ opacity: 0 }}
              transition={{ duration: 0.42, ease: 'easeOut' }}
              className="fixed inset-0 pointer-events-none z-50"
              style={{
                background: `radial-gradient(circle, #ffffff 0%, ${theme.c3}cc 45%, ${theme.c2}66 100%)`,
              }}
            />
          )}

          {/* Expanding shockwave rings */}
          {isBurstOrRevealed && (
            <>
              <m.div
                initial={{ scale: 0.35, opacity: 0.95 }}
                animate={{ scale: 3.8, opacity: 0 }}
                transition={{ duration: 0.65, ease: 'easeOut' }}
                className="absolute w-40 h-40 rounded-full border-4 pointer-events-none"
                style={{
                  borderColor: theme.c3,
                  boxShadow: `0 0 42px ${theme.c2}`,
                }}
              />
              <m.div
                initial={{ scale: 0.25, opacity: 0.8 }}
                animate={{ scale: 2.8, opacity: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: 'easeOut' }}
                className="absolute w-36 h-36 rounded-full border-2 pointer-events-none"
                style={{ borderColor: theme.c2 }}
              />
            </>
          )}

          {/* Radial spark burst particles */}
          {isBurstOrRevealed && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              {PARTICLES.map((p) => (
                <m.span
                  key={p.id}
                  initial={{ x: 0, y: 0, scale: 0, rotate: 0, opacity: 1 }}
                  animate={{
                    x: p.x,
                    y: p.y,
                    scale: [0, 1.35, 0.8],
                    rotate: p.rotate,
                    opacity: [1, 1, 0],
                  }}
                  transition={{
                    duration: 0.9,
                    delay: p.delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  style={{
                    width: p.size,
                    height: p.size,
                    background: p.id % 3 === 0 ? '#ffffff' : p.id % 2 === 0 ? theme.c3 : theme.c2,
                    boxShadow: `0 0 10px ${theme.c2}`,
                  }}
                  className={`absolute ${p.isRound ? 'rounded-full' : 'rounded-sm'}`}
                />
              ))}
            </div>
          )}

          {/* Stage 1: Charging Shake (pure flame & energy waves — zero box/frame) */}
          {phase === 'charging' && (
            <div className="relative z-10 flex flex-col items-center gap-6">
              <div className="relative flex items-center justify-center">
                <m.div
                  animate={{ scale: [0.8, 1.55, 0.8], opacity: [0.65, 0, 0.65] }}
                  transition={{ duration: 0.68, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute w-44 h-44 rounded-full border-2 pointer-events-none"
                  style={{ borderColor: theme.c2 }}
                />
                <m.div
                  animate={{ scale: [1, 1.9, 1], opacity: [0.45, 0, 0.45] }}
                  transition={{ duration: 0.68, delay: 0.18, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute w-44 h-44 rounded-full border pointer-events-none"
                  style={{ borderColor: theme.c3 }}
                />

                <m.div
                  animate={{
                    rotate: [0, -6, 6, -10, 10, -14, 14, -16, 16, 0],
                    scale: [1, 1.06, 1.03, 1.1, 1.07, 1.15, 1.12, 1.22, 1.28],
                    y: [0, -4, 3, -7, 4, -8, 0],
                  }}
                  transition={{ duration: 1.08, ease: 'easeIn' }}
                  className="relative flex items-center justify-center"
                  style={{ filter: `drop-shadow(0 0 42px ${theme.c2})` }}
                >
                  <StreakFlame days={days || 23} size={145} />
                </m.div>
              </div>

              <m.p
                animate={{ opacity: [0.55, 1, 0.55] }}
                transition={{ duration: 0.75, repeat: Infinity }}
                className="text-base font-black text-white tracking-wide flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4 animate-spin" style={{ color: theme.text, animationDirection: 'reverse' }} />
                <span>جاري إحياء الشعلة...</span>
              </m.p>
            </div>
          )}

          {/* Stage 2 & 3: Open-air Frameless Celebration (identical spirit to new streak) */}
          {isBurstOrRevealed && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative z-10 text-center flex flex-col items-center gap-6 max-w-sm w-full"
            >
              <span
                className="text-2xs font-black tracking-widest px-3.5 py-1.5 rounded-full uppercase border"
                style={{
                  backgroundColor: `${theme.c2}26`,
                  borderColor: `${theme.c2}4d`,
                  color: theme.text,
                }}
              >
                {badgeText}
              </span>

              <m.div
                initial={{ scale: 0.25, y: 120, opacity: 0 }}
                animate={{ scale: 1, y: 0, opacity: 1 }}
                transition={{ type: 'spring', damping: 12, stiffness: 110 }}
                className="w-48 h-48 flex items-center justify-center relative select-none"
                style={{ filter: `drop-shadow(0 0 55px ${theme.c2})` }}
              >
                <StreakFlame days={days} size={172} />
              </m.div>

              <m.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.25, type: 'spring' }}
                className="space-y-1.5"
              >
                <h1
                  className="text-4xl font-black tracking-tighter leading-none select-none tabular-nums"
                  style={{
                    color: theme.text,
                    textShadow: `0 0 20px ${theme.c2}99`,
                  }}
                >
                  {displayDays} يوم ورا بعض! 🔥
                </h1>
                <p className="text-sm font-bold text-zinc-400 select-none tracking-wide">
                  شعلتك رجعت ولعت من تاني!
                </p>
              </m.div>

              <m.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-2xl border shadow-lg text-white"
                style={{
                  background: `linear-gradient(90deg, ${theme.c1}35, ${theme.c2}22)`,
                  borderColor: `${theme.c2}40`,
                }}
              >
                <div
                  className="w-5 h-5 rounded-full text-black flex items-center justify-center font-black text-2xs shrink-0"
                  style={{ backgroundColor: theme.c3 }}
                >
                  ✓
                </div>
                <span className="text-xs font-black select-none">
                  {mode === 'gifted'
                    ? theme.next
                      ? `كمّل لـ ${theme.next.at} يوم وتفتح ${theme.next.name} 👑`
                      : 'وصلت لأعلى مستوى ستريك 👑'
                    : typeof remaining === 'number' && typeof limit === 'number'
                      ? `اترجّع بنجاح! متبقي ${remaining}/${limit} استرجاع الشهر ده`
                      : 'تم استرجاع الستريك بنجاح!'}
                </span>
              </m.div>

              {phase === 'revealed' && (
                <m.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.55 }}
                  onClick={onClose}
                  className={`w-full font-black text-sm py-4 rounded-2xl cursor-pointer active:scale-97 transition-all mt-1 text-center flex items-center justify-center gap-2 ${
                    isLightCta ? 'text-black' : 'text-white'
                  }`}
                  style={{
                    background: `linear-gradient(90deg, ${theme.c1}, ${theme.c2})`,
                    boxShadow: `0 0 32px ${theme.c2}66`,
                  }}
                >
                  <span>كمّل كده! 🔥</span>
                </m.button>
              )}
            </div>
          )}
        </m.div>
      )}
    </AnimatePresence>
  );
};
