import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, RotateCw, Clock, Sparkles, CheckCircle2, XCircle, Trophy } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { gameService } from '../../services/gameService';
import { playSound } from '../../utils/soundEngine';
import { haptic } from './ui/feedback';
import { AttemptPips } from './ui/AttemptPips';
import { PracticeModeBanner } from './ui/PracticeModeBanner';
import { firePodiumFireworks, fireWinConfetti } from '../../utils/confetti';

interface PtSpinGameProps {
  onBack: () => void;
  dailyPlaysCount?: number;
  maxDailyPlays?: number;
  onRefreshPlays?: () => void;
}

interface SpinSegment {
  label: string;
  shortLabel: string;
  xp: number;
  category: string;
  color: string;
  accent: string;
}

const SEGMENTS: SpinSegment[] = [
  { label: 'Anatomy +150', shortLabel: '+150', xp: 150, category: 'anatomy', color: '#065f46', accent: '#34d399' },
  { label: 'Clinical +220', shortLabel: '+220', xp: 220, category: 'clinical', color: '#14532d', accent: '#4ade80' },
  { label: 'OSCE +250', shortLabel: '+250', xp: 250, category: 'osce', color: '#0f766e', accent: '#2dd4bf' },
  { label: 'Rehab +200', shortLabel: '+200', xp: 200, category: 'rehab', color: '#166534', accent: '#86efac' },
  { label: 'Neuro +300', shortLabel: '+300', xp: 300, category: 'neuro', color: '#0e7490', accent: '#38bdf8' },
  { label: 'MEGA +500 🏆', shortLabel: '500🏆', xp: 500, category: 'mega', color: '#ca8a04', accent: '#fde047' },
  { label: 'Biomech +180', shortLabel: '+180', xp: 180, category: 'biomech', color: '#15803d', accent: '#bef264' },
  { label: 'Pro +350', shortLabel: '+350', xp: 350, category: 'clinical', color: '#047857', accent: '#6ee7b7' },
];

interface ChallengeQuestion {
  category: string;
  prompt: string;
  options: [string, string, string, string];
  correct: number;
  rationale: string;
}

const CHALLENGES: ChallengeQuestion[] = [
  {
    category: 'anatomy',
    prompt: 'أي عضلة بتبدأ الـ Shoulder Abduction في أول 0° لـ 15° قبل ما تكمل الديلتويد؟',
    options: ['Supraspinatus', 'Infraspinatus', 'Teres Minor', 'Subscapularis'],
    correct: 0,
    rationale: 'عضلة الـ Supraspinatus (المغذاة بـ Suprascapular nerve) هي الـ initiator لـ Abduction.',
  },
  {
    category: 'anatomy',
    prompt: 'العصب المسؤول عن الـ Foot Drop عند إصابته عند رأس الشظية (Fibular Neck) هو؟',
    options: ['Tibial nerve', 'Common Peroneal nerve', 'Femoral nerve', 'Obturator nerve'],
    correct: 1,
    rationale: 'الـ Common Peroneal nerve بيلف حول الـ Fibular neck وإصابته بتوقف الـ Dorsiflexors.',
  },
  {
    category: 'clinical',
    prompt: 'مريض جاي بألم أسفل الظهر مع فقدان تحكم مفاجئ في المثانة وتنميل Saddle area — أول قرار؟',
    options: ['تمارين McKenzie فوراً', 'تحويل طارئ جراحي (Cauda Equina)', 'مساج عميق للعضلات', 'كمادات دافئة وراحة'],
    correct: 1,
    rationale: 'Saddle anesthesia + Bladder dysfunction من أخطر الـ Red Flags (Cauda Equina Syndrome).',
  },
  {
    category: 'clinical',
    prompt: 'مريض بيعاني من التواء في الكاحل وعدم قدرة على تحمل الوزن 4 خطوات مع ألم عند Lateral Malleolus — بنطبق إيه؟',
    options: ['Ottawa Ankle Rules', 'Wells Score', 'Canadian C-Spine Rules', 'PHQ-9 Scale'],
    correct: 0,
    rationale: 'قواعد Ottawa تحدد الحاجة لأشعة X-ray لاستبعاد الكسر بدقة عالية.',
  },
  {
    category: 'osce',
    prompt: 'اختبار Hawkins-Kennedy بيكشف بشكل أساسي عن إيه؟',
    options: ['ACL Tear', 'Subacromial Impingement', 'Carpal Tunnel', 'Meniscal Tear'],
    correct: 1,
    rationale: 'ثني الكتف والمرفق 90° مع Internal Rotation بيضغط وتر الـ Supraspinatus تحت الـ Coracoacromial arch.',
  },
  {
    category: 'osce',
    prompt: 'ما هو الاختبار الأدق إكلينيكياً لتشخيص قطع الرباط الصليبي الأمامي (ACL) في المرحلة الحادة؟',
    options: ['McMurray Test', 'Lachman Test', 'Thomas Test', 'Phalen Test'],
    correct: 1,
    rationale: 'Lachman Test عند ثني 20°-30° بيحقق أعلى حساسية ونوعية حتى مع وجود تورم.',
  },
  {
    category: 'rehab',
    prompt: 'ما هو أأمن مدى حركة في تمرين الـ Open Kinetic Chain للـ Quadriceps بعد جراحة ACL مبكراً؟',
    options: ['0° إلى 30°', '90° إلى 45° فقط', '0° إلى 120° كامل', 'ضغط أوزان ثقيلة عند 0°'],
    correct: 1,
    rationale: 'المدى بين 90° و 45° بيقلل الـ Anterior Shear Force على جرافت الـ ACL لأقل مستوى.',
  },
  {
    category: 'rehab',
    prompt: 'أفضل نوع انقباض لتحفيز التئام أوتار الركبة/الكوع المزمنة (Tendinopathy) هو؟',
    options: ['Isometric سريع', 'Eccentric Controlled Loading', 'Ballistic Stretching', 'راحة تامة شهر'],
    correct: 1,
    rationale: 'الـ Eccentric loading بيحفز إعادة ترتيب ألياف الكولاجين (Mechanotransduction).',
  },
  {
    category: 'neuro',
    prompt: 'مريض عنده Bell Palsy (شلل العصب السابع LMN) بيتميز عن الجلطة المركزية UMN بإيه؟',
    options: ['فقدان حركة النص السفلي بس', 'تأثر النص العلوي والسفلي من نفس جانب الوجه', 'إصابة العصب العاشر', 'زيادة الانعكاسات في القدم'],
    correct: 1,
    rationale: 'الـ LMN Facial Nerve Palsy بيشمل الجبهة والعين والفم على نفس الجهة بسبب عدم وجود تعويض ثنائي.',
  },
  {
    category: 'neuro',
    prompt: 'أي جزء في النخاع الشوكي مسؤول عن الإحساس بوضع المفصل (Proprioception) والاهتزاز؟',
    options: ['Spinothalamic Tract', 'Dorsal Column–Medial Lemniscus', 'Corticospinal Tract', 'Rubrospinal Tract'],
    correct: 1,
    rationale: 'الـ Dorsal Column (Gracile & Cuneate) بتنقل الـ Fine touch و Vibration و Proprioception.',
  },
  {
    category: 'biomech',
    prompt: 'أثناء الوقوف على قدم واحدة (Single Leg Stance)، أي عضلة بتمنع سقوط الحوض للناحية التانية؟',
    options: ['Gluteus Medius للرجل الواقفة', 'Iliopsoas للرجل المرفوعة', 'Rectus Femoris', 'Soleus'],
    correct: 0,
    rationale: 'ضعف Gluteus Medius بيسبب Trendelenburg Sign (سقوط الحوض للجهة المقابلة).',
  },
  {
    category: 'biomech',
    prompt: 'زيادة الـ Q-Angle فوق 20° بترفع خطر أي مشكلة حول مفصل الركبة؟',
    options: ['Patellofemoral Pain / Lateral Tracking', 'PCL Rupture', 'Achilles Tendinitis', 'Pes Planus فقط'],
    correct: 0,
    rationale: 'الزاوية العالية بتسحب الصابونة وحشياً (Lateral Patellar Tracking).',
  },
  {
    category: 'mega',
    prompt: '🏆 سؤال الجاكبوت (+500 XP): مريض عنده Winged Scapula بعد عملية في الإبط — العصب المصاب والعضلة هما؟',
    options: [
      'Long Thoracic nerve — Serratus Anterior',
      'Spinal Accessory nerve — Upper Trapezius',
      'Dorsal Scapular nerve — Rhomboids',
      'Thoracodorsal nerve — Latissimus Dorsi',
    ],
    correct: 0,
    rationale: 'إصابة الـ Long Thoracic nerve بتضعف الـ Serratus Anterior وتظهر Medial Winging عند الدفع أمام حائط.',
  },
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function buildSectorPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 0 0 ${end.x} ${end.y} Z`;
}

export const PtSpinGame: React.FC<PtSpinGameProps> = ({
  onBack,
  dailyPlaysCount = 0,
  maxDailyPlays = 5,
  onRefreshPlays,
}) => {
  const { token, showToast, fetchUserProfile, triggerXpPopup } = useAuth();
  const [spinning, setSpinning] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [activeChallenge, setActiveChallenge] = useState<{
    question: ChallengeQuestion;
    xpDisplay: number;
    challengeToken: string;
    practice: boolean;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const [outcome, setOutcome] = useState<{ won: boolean; xpEarned: number; rationale: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const timerRef = useRef<number | null>(null);

  const isPractice = dailyPlaysCount >= maxDailyPlays;
  const sliceDeg = 360 / SEGMENTS.length;

  useEffect(() => {
    if (!activeChallenge || outcome) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      return undefined;
    }
    setTimeLeft(30);
    timerRef.current = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) window.clearInterval(timerRef.current);
          playSound('wrong');
          setOutcome({
            won: false,
            xpEarned: 0,
            rationale: `انتهى الوقت! الإجابة الصح: ${activeChallenge.question.options[activeChallenge.question.correct]} — ${activeChallenge.question.rationale}`,
          });
          return 0;
        }
        if (prev <= 6) playSound('countdown');
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [activeChallenge, outcome]);

  const handleSpin = async () => {
    if (spinning || activeChallenge) return;
    if (!token) {
      showToast('سجّل دخول عشان تلف PT Spin! 🔐');
      return;
    }

    setSpinning(true);
    setOutcome(null);
    playSound('round_start');
    haptic('tap');

    try {
      const res = await gameService.ptSpinStart(token);
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'تعذر تشغيل عجلة التحديات.');
        setSpinning(false);
        return;
      }

      const idx = Number(data.prizeIndex) || 0;
      const segCenter = idx * sliceDeg + sliceDeg / 2;
      const currentMod = ((rotation % 360) + 360) % 360;
      const needed = (360 - segCenter - currentMod + 360) % 360;
      const targetRot = rotation + 5 * 360 + needed;
      setRotation(targetRot);

      const duration = 3600;
      const t0 = performance.now();
      let lastTickIdx = -1;
      const tickAnim = (now: number) => {
        const el = now - t0;
        const p = Math.min(1, el / duration);
        const eased = 1 - Math.pow(1 - p, 4);
        const curDeg = rotation + (targetRot - rotation) * eased;
        const curIdx = Math.floor(((curDeg % 360) + 360) % 360 / sliceDeg);
        if (curIdx !== lastTickIdx) {
          playSound('wheel_tick');
          lastTickIdx = curIdx;
        }
        if (el < duration) requestAnimationFrame(tickAnim);
      };
      requestAnimationFrame(tickAnim);

      window.setTimeout(() => {
        setSpinning(false);
        const seg = SEGMENTS[idx] || SEGMENTS[0];
        const pool = CHALLENGES.filter((q) => q.category === data.category || q.category === seg.category);
        const picked = (pool.length > 0 ? pool : CHALLENGES)[Math.floor(Math.random() * (pool.length || CHALLENGES.length))];

        playSound('clinic_clue');
        setActiveChallenge({
          question: picked,
          xpDisplay: Number(data.displayXp) || seg.xp,
          challengeToken: data.challengeToken,
          practice: !!data.practice,
        });
      }, duration);
    } catch {
      setSpinning(false);
      showToast('مشكلة في الاتصال.');
    }
  };

  const handleAnswer = async (optIdx: number) => {
    if (!activeChallenge || outcome || submitting) return;
    const isCorrect = optIdx === activeChallenge.question.correct;

    if (!isCorrect) {
      playSound('wrong');
      haptic('error');
      setOutcome({
        won: false,
        xpEarned: 0,
        rationale: `إجابة غير صحيحة! الصح: ${activeChallenge.question.options[activeChallenge.question.correct]} — ${activeChallenge.question.rationale}`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await gameService.ptSpinComplete(activeChallenge.challengeToken, token);
      const data = await res.json();
      const earned = res.ok ? Number(data.xp_earned || 0) : 0;

      if (earned > 0) {
        playSound(earned >= 350 ? 'jackpot' : 'game_win');
        if (earned >= 350) firePodiumFireworks();
        else fireWinConfetti();
        triggerXpPopup(earned);
      } else {
        playSound('correct');
      }
      haptic('success');
      fetchUserProfile();
      onRefreshPlays?.();

      setOutcome({
        won: true,
        xpEarned: earned,
        rationale: activeChallenge.question.rationale,
      });
    } catch {
      showToast('مشكلة في حفظ النتيجة.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div data-accent="green" className="lp-rise rounded-3xl border border-emerald-500/25 bg-[#111113] p-4 sm:p-6 space-y-5 text-start">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            playSound('tap');
            onBack();
          }}
          className="lp-press min-h-[40px] px-3 py-1.5 rounded-xl bg-[#17171a] border border-white/10 text-zinc-200 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowRight className="w-4 h-4 rtl:rotate-0 ltr:rotate-180" />
          <span>رجوع</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-black tabular-nums">
            150–500 XP / تحدي
          </span>
          <AttemptPips used={dailyPlaysCount} max={maxDailyPlays} />
        </div>
      </div>

      {isPractice && <PracticeModeBanner />}

      <div className="text-center space-y-1">
        <span className="inline-flex items-center gap-1 text-[11px] font-black px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
          🎡 PT Spin 💚 · {maxDailyPlays} محاولات يومية
        </span>
        <h2 className="text-xl sm:text-2xl font-black text-white">عجلة التحديات الطبية</h2>
        <p className="text-xs font-semibold text-zinc-400">
          لف العجلة، التحدي اللي يقف عنده المؤشر حُل سؤاله في 30 ثانية وخُد قيمة الجايزة كاملة!
        </p>
      </div>

      {/* Interactive Wheel */}
      <div className="relative mx-auto w-[275px] h-[275px] sm:w-[310px] sm:h-[310px] flex items-center justify-center select-none">
        {/* Top pointer */}
        <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 drop-shadow-[0_4px_10px_rgba(16,185,129,0.75)]">
          <svg width="28" height="32" viewBox="0 0 28 32">
            <polygon points="14,30 2,4 26,4" fill="#34d399" stroke="#ffffff" strokeWidth="2.5" />
          </svg>
        </div>

        <svg
          viewBox="0 0 300 300"
          className="w-full h-full drop-shadow-[0_0_28px_rgba(16,185,129,0.3)]"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning ? 'transform 3.6s cubic-bezier(0.14, 0.85, 0.22, 1)' : 'none',
          }}
        >
          <circle cx="150" cy="150" r="144" fill="#064e3b" stroke="#34d399" strokeWidth="4" />
          {SEGMENTS.map((seg, idx) => {
            const startA = idx * sliceDeg;
            const endA = startA + sliceDeg;
            const midA = startA + sliceDeg / 2;
            const pos = polarToCartesian(150, 150, 96, midA);
            return (
              <g key={seg.label}>
                <path d={buildSectorPath(150, 150, 140, startA, endA)} fill={seg.color} stroke="#09090b" strokeWidth="2" />
                <text
                  x={pos.x}
                  y={pos.y}
                  fill={seg.accent}
                  fontSize="11.5"
                  fontWeight="900"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  transform={`rotate(${midA} ${pos.x} ${pos.y})`}
                >
                  {seg.shortLabel}
                </text>
              </g>
            );
          })}
          <circle cx="150" cy="150" r="24" fill="#09090b" stroke="#34d399" strokeWidth="3.5" />
          <text x="150" y="154" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="900">SPIN</text>
        </svg>
      </div>

      {/* Spin Action */}
      {!activeChallenge && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="lp-press w-full max-w-xs min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-500 to-green-400 text-black font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg"
          >
            <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
            <span>{spinning ? 'العجلة بتلف...' : 'لف عجلة التحديات 🎡'}</span>
          </button>
        </div>
      )}

      {/* Challenge Modal Card */}
      {activeChallenge && (
        <div className="rounded-2xl border border-emerald-400/45 bg-gradient-to-br from-emerald-500/12 via-zinc-900/95 to-green-500/5 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
              <Sparkles className="w-3.5 h-3.5" />
              <span>رهان التحدي: +{activeChallenge.xpDisplay} XP</span>
            </span>

            {!outcome && (
              <span
                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black border tabular-nums ${
                  timeLeft <= 8
                    ? 'bg-red-500/20 border-red-500/45 text-red-300 animate-pulse'
                    : 'bg-white/5 border-white/10 text-zinc-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{timeLeft}ث</span>
              </span>
            )}
          </div>

          <h3 dir="auto" className="text-sm sm:text-base font-black text-white leading-relaxed">
            {activeChallenge.question.prompt}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {activeChallenge.question.options.map((opt, oi) => {
              const isPickedCorrect = outcome && oi === activeChallenge.question.correct;
              return (
                <button
                  key={oi}
                  type="button"
                  disabled={Boolean(outcome) || submitting}
                  onClick={() => handleAnswer(oi)}
                  dir="auto"
                  className={`p-3 rounded-xl border text-xs sm:text-sm font-bold text-start transition-all cursor-pointer disabled:cursor-default ${
                    isPickedCorrect
                      ? 'bg-emerald-500/25 border-emerald-400 text-white'
                      : 'bg-[#17171a] border-white/10 hover:border-emerald-400/50 text-zinc-200'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {outcome && (
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                outcome.won
                  ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-200'
                  : 'border-red-500/40 bg-red-500/15 text-red-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-black flex items-center gap-1.5">
                  {outcome.won ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  <span>
                    {outcome.won
                      ? outcome.xpEarned > 0
                        ? `كسبت +${outcome.xpEarned} XP! 🎉`
                        : 'إجابة صح! (وضع تدريب)'
                      : 'حاول في اللفة الجاية!'}
                  </span>
                </span>
                {outcome.xpEarned > 0 && <Trophy className="w-4 h-4 text-amber-300" />}
              </div>
              <p dir="auto" className="text-xs font-semibold leading-relaxed opacity-95">
                {outcome.rationale}
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveChallenge(null);
                  setOutcome(null);
                }}
                className="w-full py-2.5 rounded-xl bg-white text-black font-black text-xs cursor-pointer active:scale-95 transition-transform"
              >
                لف تحدي تاني 🎡
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PtSpinGame;
