import React, { useState, useEffect, useRef } from 'react';
import { ArrowRight, RotateCw, Clock, CheckCircle2, XCircle, Trophy, Zap } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { gameService } from '../../services/gameService';
import { playSound } from '../../utils/soundEngine';
import { haptic } from './ui/feedback';
import { AttemptPips } from './ui/AttemptPips';
import { PracticeModeBanner } from './ui/PracticeModeBanner';
import { Mascot } from './ui/Mascot';
import { firePodiumFireworks, fireWinConfetti } from '../../utils/confetti';

interface PtSpinGameProps {
  onBack: () => void;
  dailyPlaysCount?: number;
  maxDailyPlays?: number;
  onRefreshPlays?: () => void;
}

interface SpinSegment {
  label: string;
  catTag: string;
  xpText: string;
  xp: number;
  category: string;
  fill: string;
  textColor: string;
  subColor: string;
}

// Keep indices 0..7 aligned 1:1 with backend PT_SPIN_SEGMENTS
const SEGMENTS: SpinSegment[] = [
  {
    label: 'Anatomy +150',
    catTag: 'Anatomy',
    xpText: '+150',
    xp: 150,
    category: 'anatomy',
    fill: '#131917',
    textColor: '#6ee7b7',
    subColor: '#d4d4d8',
  },
  {
    label: 'Clinical +220',
    catTag: 'Clinical',
    xpText: '+220',
    xp: 220,
    category: 'clinical',
    fill: 'url(#ptspin-grad-emerald)',
    textColor: '#ffffff',
    subColor: '#d1fae5',
  },
  {
    label: 'OSCE +250',
    catTag: 'OSCE',
    xpText: '+250',
    xp: 250,
    category: 'osce',
    fill: '#131917',
    textColor: '#2dd4bf',
    subColor: '#d4d4d8',
  },
  {
    label: 'Rehab +200',
    catTag: 'Rehab',
    xpText: '+200',
    xp: 200,
    category: 'rehab',
    fill: 'url(#ptspin-grad-teal)',
    textColor: '#ffffff',
    subColor: '#ccfbf1',
  },
  {
    label: 'Neuro +300',
    catTag: 'Neuro',
    xpText: '+300',
    xp: 300,
    category: 'neuro',
    fill: '#131917',
    textColor: '#38bdf8',
    subColor: '#d4d4d8',
  },
  {
    label: 'MEGA +500 🏆',
    catTag: 'MEGA 🏆',
    xpText: '+500',
    xp: 500,
    category: 'mega',
    fill: 'url(#ptspin-grad-mega)',
    textColor: '#18181b',
    subColor: '#451a03',
  },
  {
    label: 'Biomech +180',
    catTag: 'Biomech',
    xpText: '+180',
    xp: 180,
    category: 'biomech',
    fill: '#131917',
    textColor: '#a3e635',
    subColor: '#d4d4d8',
  },
  {
    label: 'Pro +350',
    catTag: 'Pro Max',
    xpText: '+350',
    xp: 350,
    category: 'clinical',
    fill: 'url(#ptspin-grad-cyan)',
    textColor: '#ffffff',
    subColor: '#cffafe',
  },
];

const LED_COUNT = 24;
const SLICE_DEG = 360 / SEGMENTS.length; // 45deg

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

export const PtSpinGame: React.FC<PtSpinGameProps> = ({
  onBack,
  dailyPlaysCount = 0,
  maxDailyPlays = 5,
  onRefreshPlays,
}) => {
  const { token, showToast, fetchUserProfile, triggerXpPopup } = useAuth();
  const [spinning, setSpinning] = useState(false);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [flapperAngle, setFlapperAngle] = useState(0);
  const [landedIdx, setLandedIdx] = useState<number | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<{
    question: ChallengeQuestion;
    xpDisplay: number;
    segmentLabel: string;
    challengeToken: string;
    practice: boolean;
  } | null>(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const [pickedOption, setPickedOption] = useState<number | null>(null);
  const [outcome, setOutcome] = useState<{ won: boolean; xpEarned: number; rationale: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const flapperTimerRef = useRef<number | null>(null);
  const revealTimerRef = useRef<number | null>(null);
  const wheelRotationRef = useRef(0);
  const lastPegZoneRef = useRef(Math.floor((0 - 22.5) / SLICE_DEG));

  const isPractice = dailyPlaysCount >= maxDailyPlays;

  // Cleanup animations & timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (flapperTimerRef.current) window.clearTimeout(flapperTimerRef.current);
      if (revealTimerRef.current) window.clearTimeout(revealTimerRef.current);
    };
  }, []);

  // Peg-crossing physics: deflect spring flapper + tick audio in real time as boundaries pass 12 o'clock
  useEffect(() => {
    if (!spinning) {
      lastPegZoneRef.current = Math.floor((wheelRotation - 22.5) / SLICE_DEG);
      return;
    }

    const currentPegZone = Math.floor((wheelRotation - 22.5) / SLICE_DEG);
    if (currentPegZone !== lastPegZoneRef.current) {
      const direction = currentPegZone > lastPegZoneRef.current ? -28 : 22;
      lastPegZoneRef.current = currentPegZone;
      playSound('wheel_tick');
      setFlapperAngle(direction);
      if (flapperTimerRef.current) window.clearTimeout(flapperTimerRef.current);
      flapperTimerRef.current = window.setTimeout(() => {
        setFlapperAngle(0);
      }, 68);
    }
  }, [wheelRotation, spinning]);

  // 30-second countdown timer when challenge is open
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
      showToast('سجّل دخول عشان تلف عجلة التحديات! 🔐');
      return;
    }

    setSpinning(true);
    setLandedIdx(null);
    setPickedOption(null);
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

      const idx = Math.max(0, Math.min(SEGMENTS.length - 1, Number(data.prizeIndex) || 0));
      const startRot = wheelRotationRef.current;

      // Slice idx center is at +idx*45deg clockwise when wheelRotation=0;
      // rotating SVG clockwise by targetMod=(360 - idx*45)%360 brings slice idx to 12 o'clock.
      const desiredMod = (360 - ((idx * SLICE_DEG) % 360) + 360) % 360;
      const safeJitter = Math.random() * 20 - 10; // ±10deg natural landing inside [-22.5, +22.5] wedge
      const currentMod = ((startRot % 360) + 360) % 360;
      let delta = (desiredMod + safeJitter - currentMod) % 360;
      if (delta < 0) delta += 360;
      const targetRot = startRot + 6 * 360 + delta;

      const duration = 4100;
      const t0 = performance.now();

      const step = (now: number) => {
        const elapsed = now - t0;
        const p = Math.min(1, elapsed / duration);
        // Smooth physical deceleration (easeOutQuart)
        const eased = 1 - Math.pow(1 - p, 4);
        const curRot = startRot + (targetRot - startRot) * eased;
        wheelRotationRef.current = curRot;
        setWheelRotation(curRot);

        if (p < 1) {
          rafRef.current = requestAnimationFrame(step);
        } else {
          wheelRotationRef.current = targetRot;
          setWheelRotation(targetRot);
          setSpinning(false);
          setFlapperAngle(0);
          setLandedIdx(idx);

          const seg = SEGMENTS[idx] || SEGMENTS[0];
          playSound(seg.xp >= 500 ? 'jackpot' : 'clinic_clue');
          haptic('success');

          revealTimerRef.current = window.setTimeout(() => {
            const pool = CHALLENGES.filter((q) => q.category === data.category || q.category === seg.category);
            const source = pool.length > 0 ? pool : CHALLENGES;
            const picked = source[Math.floor(Math.random() * source.length)];

            setActiveChallenge({
              question: picked,
              xpDisplay: Number(data.displayXp) || seg.xp,
              segmentLabel: seg.label,
              challengeToken: data.challengeToken,
              practice: !!data.practice,
            });
          }, 520);
        }
      };

      rafRef.current = requestAnimationFrame(step);
    } catch {
      setSpinning(false);
      showToast('مشكلة في الاتصال.');
    }
  };

  const handleAnswer = async (optIdx: number) => {
    if (!activeChallenge || outcome || submitting) return;
    setPickedOption(optIdx);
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
        fireWinConfetti();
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

  const mascotMood = spinning
    ? 'thinking'
    : outcome?.won
    ? 'celebrating'
    : outcome && !outcome.won
    ? 'sad'
    : activeChallenge
    ? 'excited'
    : 'encouraging';

  const landedSeg = landedIdx !== null ? SEGMENTS[landedIdx] : null;

  return (
    <div
      data-accent="green"
      className="lp-rise rounded-3xl border border-emerald-500/25 bg-[#111113] p-4 sm:p-6 space-y-5 text-start shadow-2xl"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => {
            playSound('tap');
            onBack();
          }}
          className="lp-press min-h-[40px] px-3 py-1.5 rounded-xl bg-[#17171a] border border-white/10 hover:border-emerald-400/40 text-zinc-200 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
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

      {/* Mascot Header */}
      <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-l from-emerald-500/12 via-[#151518] to-teal-500/5 p-3.5 sm:p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Mascot character="doctor" mood={mascotMood} size={52} className="shrink-0" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-white">عجلة التحديات الطبية</h2>
              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300">
                {maxDailyPlays} محاولات يومية
              </span>
            </div>
            <p className="text-xs font-semibold text-zinc-400 mt-0.5 leading-relaxed">
              لف العجلة، وخُض تحدي التخصص في 30 ثانية عشان تقبض الجايزة كاملة!
            </p>
          </div>
        </div>
      </div>

      {/* Physical Wheel Container */}
      <div className="relative flex flex-col items-center py-2">
        {/* Ambient radial emerald/gold aura behind wheel */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[320px] h-[320px] sm:w-[390px] sm:h-[390px] rounded-full transition-all duration-700 ${
            spinning
              ? 'opacity-100 scale-105 bg-[radial-gradient(circle,rgba(16,185,129,0.28)_0%,rgba(250,204,21,0.12)_48%,transparent_72%)]'
              : 'opacity-75 scale-100 bg-[radial-gradient(circle,rgba(16,185,129,0.18)_0%,transparent_70%)]'
          }`}
        />

        <div className="relative w-[290px] h-[290px] sm:w-[338px] sm:h-[338px] md:w-[366px] md:h-[366px] select-none">
          {/* Spring-loaded top flapper pointer */}
          <div
            className="absolute -top-4 left-1/2 z-30 pointer-events-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]"
            style={{
              transform: `translateX(-50%) rotate(${flapperAngle}deg)`,
              transformOrigin: '50% 10px',
              transition:
                flapperAngle !== 0
                  ? 'transform 45ms cubic-bezier(0.22, 1, 0.36, 1)'
                  : 'transform 160ms cubic-bezier(0.34, 1.56, 0.64, 1)',
            }}
          >
            <svg width="36" height="44" viewBox="0 0 36 44">
              <defs>
                <linearGradient id="ptspin-grad-pointer" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#a7f3d0" />
                  <stop offset="45%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#047857" />
                </linearGradient>
              </defs>
              <path
                d="M18 42 C18 42 5 22 5 13 C5 5.8 10.8 1 18 1 C25.2 1 31 5.8 31 13 C31 22 18 42 18 42 Z"
                fill="url(#ptspin-grad-pointer)"
                stroke="#09090b"
                strokeWidth="2.4"
              />
              <circle cx="18" cy="13" r="4.5" fill="#18181b" stroke="#6ee7b7" strokeWidth="1.5" />
            </svg>
          </div>

          {/* Outer metallic bezel with 24 perimeter LEDs */}
          <div className="relative w-full h-full rounded-full p-3.5 sm:p-4 bg-gradient-to-b from-zinc-800 via-zinc-900 to-black border-2 border-emerald-400/50 shadow-[0_0_50px_rgba(16,185,129,0.28),inset_0_2px_10px_rgba(255,255,255,0.1)] flex items-center justify-center">
            {Array.from({ length: LED_COUNT }).map((_, i) => {
              const deg = (i * 360) / LED_COUNT;
              const rad = ((deg - 90) * Math.PI) / 180;
              const isGold = i % 2 === 1;
              return (
                <div
                  key={i}
                  aria-hidden="true"
                  className={`absolute w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full transition-opacity duration-300 ${
                    isGold
                      ? 'bg-amber-300 shadow-[0_0_8px_#fde047]'
                      : 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                  } ${spinning ? 'animate-pulse' : 'opacity-90'}`}
                  style={{
                    left: `${50 + 47.6 * Math.cos(rad)}%`,
                    top: `${50 + 47.6 * Math.sin(rad)}%`,
                    transform: 'translate(-50%, -50%)',
                    animationDelay: spinning ? `${(i % 6) * 90}ms` : undefined,
                  }}
                />
              );
            })}

            {/* Responsive radius LED ring override for sm/md sizes via inline SVG ring */}
            <div className="relative w-full h-full rounded-full overflow-hidden shadow-[inset_0_0_28px_rgba(0,0,0,0.92)] bg-zinc-950 border border-white/10">
              <svg
                viewBox="0 0 100 100"
                className="w-full h-full will-change-transform"
                style={{ transform: `rotate(${wheelRotation}deg)` }}
              >
                <defs>
                  <radialGradient id="ptspin-inner-shadow" cx="50%" cy="50%" r="50%">
                    <stop offset="70%" stopColor="transparent" />
                    <stop offset="93%" stopColor="rgba(0,0,0,0.45)" />
                    <stop offset="100%" stopColor="rgba(0,0,0,0.78)" />
                  </radialGradient>
                  <linearGradient id="ptspin-grad-emerald" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#10b981" />
                    <stop offset="100%" stopColor="#065f46" />
                  </linearGradient>
                  <linearGradient id="ptspin-grad-teal" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#14b8a6" />
                    <stop offset="100%" stopColor="#115e59" />
                  </linearGradient>
                  <linearGradient id="ptspin-grad-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#06b6d4" />
                    <stop offset="100%" stopColor="#155e75" />
                  </linearGradient>
                  <linearGradient id="ptspin-grad-mega" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fde047" />
                    <stop offset="50%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                </defs>

                {/* 8 Wedges — segment 0 centered at 12 o'clock (270deg) */}
                {SEGMENTS.map((seg, i) => {
                  const startDeg = 247.5 + i * SLICE_DEG;
                  const endDeg = startDeg + SLICE_DEG;
                  const rStart = (startDeg * Math.PI) / 180;
                  const rEnd = (endDeg * Math.PI) / 180;
                  const x1 = 50 + 50 * Math.cos(rStart);
                  const y1 = 50 + 50 * Math.sin(rStart);
                  const x2 = 50 + 50 * Math.cos(rEnd);
                  const y2 = 50 + 50 * Math.sin(rEnd);
                  const isHighlighted = !spinning && landedIdx === i;

                  return (
                    <g key={seg.label}>
                      <path
                        d={`M 50 50 L ${x1} ${y1} A 50 50 0 0 1 ${x2} ${y2} Z`}
                        fill={seg.fill}
                        stroke={isHighlighted ? '#fde047' : 'rgba(255,255,255,0.16)'}
                        strokeWidth={isHighlighted ? '1.1' : '0.45'}
                      />
                    </g>
                  );
                })}

                {/* Outer decorative bezel ring inside drum */}
                <circle
                  cx="50"
                  cy="50"
                  r="49.2"
                  fill="none"
                  stroke="rgba(52,211,153,0.28)"
                  strokeWidth="0.6"
                />

                {/* 3D Inner Depth Vignette */}
                <circle cx="50" cy="50" r="50" fill="url(#ptspin-inner-shadow)" pointerEvents="none" />

                {/* Wedge Labels */}
                {SEGMENTS.map((seg, idx) => (
                  <g key={`lbl-${seg.label}`} transform={`rotate(${idx * SLICE_DEG} 50 50)`}>
                    <text
                      x="50"
                      y="15.2"
                      fill={seg.textColor}
                      fontSize="3.75"
                      fontWeight="900"
                      textAnchor="middle"
                      className="tracking-tight"
                      style={{ textShadow: seg.category === 'mega' ? 'none' : '0 1px 2px rgba(0,0,0,0.85)' }}
                    >
                      {seg.catTag}
                    </text>
                    <text
                      x="50"
                      y="21.5"
                      fill={seg.subColor}
                      fontSize="5.2"
                      fontWeight="900"
                      textAnchor="middle"
                      style={{ textShadow: seg.category === 'mega' ? 'none' : '0 1px 2px rgba(0,0,0,0.9)' }}
                    >
                      {seg.xpText}
                    </text>
                    <text
                      x="50"
                      y="25.6"
                      fill={seg.subColor}
                      fillOpacity={0.78}
                      fontSize="2.5"
                      fontWeight="800"
                      textAnchor="middle"
                    >
                      XP
                    </text>
                  </g>
                ))}

                {/* 8 Metallic Boundary Pegs at slice borders */}
                {SEGMENTS.map((_, i) => {
                  const pegRad = ((247.5 + i * SLICE_DEG) * Math.PI) / 180;
                  const px = 50 + 47.2 * Math.cos(pegRad);
                  const py = 50 + 47.2 * Math.sin(pegRad);
                  const nearMega = i === 5 || i === 6;
                  return (
                    <g key={`peg-${i}`}>
                      <circle cx={px} cy={py} r="1.65" fill="#09090b" />
                      <circle cx={px} cy={py} r="1.05" fill={nearMega ? '#fde047' : '#e4e4e7'} />
                      <circle cx={px - 0.25} cy={py - 0.25} r="0.32" fill="#ffffff" />
                    </g>
                  );
                })}
              </svg>

              {/* Center Interactive Hub Cap Button */}
              <button
                type="button"
                disabled={spinning || Boolean(activeChallenge)}
                onClick={handleSpin}
                aria-label="لف عجلة التحديات"
                className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-16 h-16 sm:w-[74px] sm:h-[74px] rounded-full border-4 border-zinc-900 shadow-[0_0_24px_rgba(16,185,129,0.55)] flex flex-col items-center justify-center transition-all cursor-pointer disabled:cursor-default ${
                  spinning
                    ? 'bg-zinc-800 text-emerald-300 scale-95'
                    : activeChallenge
                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40'
                    : 'bg-gradient-to-b from-emerald-300 via-emerald-500 to-teal-700 text-zinc-950 hover:scale-105 active:scale-95'
                }`}
              >
                <RotateCw className={`w-5 h-5 ${spinning ? 'animate-spin' : ''}`} />
                <span className="text-[11px] font-black leading-none mt-1">
                  {spinning ? 'بتلف' : activeChallenge ? `+${activeChallenge.xpDisplay}` : 'لف!'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Landed Segment Preview Strip before challenge reveals */}
        {landedSeg && !activeChallenge && (
          <div className="mt-3 px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-200 text-xs font-black flex items-center gap-1.5 animate-bounce">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            <span>وقف المؤشر عند: {landedSeg.label} — جاري فتح التحدي!</span>
          </div>
        )}
      </div>

      {/* Primary Spin Action */}
      {!activeChallenge && (
        <div className="flex justify-center">
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="lp-press w-full max-w-xs min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-500 text-zinc-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-[0_8px_24px_rgba(16,185,129,0.3)]"
          >
            <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
            <span>{spinning ? 'العجلة بتلف...' : 'لف عجلة التحديات 🎡'}</span>
          </button>
        </div>
      )}

      {/* Challenge Modal Card */}
      {activeChallenge && (
        <div className="lp-rise rounded-2xl border border-emerald-400/45 bg-gradient-to-br from-emerald-500/12 via-zinc-900/95 to-teal-500/5 p-4 sm:p-5 space-y-4 shadow-xl">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/35">
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>رهان التحدي: +{activeChallenge.xpDisplay} XP</span>
              </span>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-zinc-300">
                {activeChallenge.segmentLabel}
              </span>
            </div>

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
              const isPickedCorrect = Boolean(outcome && oi === activeChallenge.question.correct);
              const isPickedWrong = Boolean(
                outcome && pickedOption === oi && oi !== activeChallenge.question.correct,
              );
              return (
                <button
                  key={oi}
                  type="button"
                  disabled={Boolean(outcome) || submitting}
                  onClick={() => handleAnswer(oi)}
                  dir="auto"
                  className={`lp-press p-3 rounded-xl border text-xs sm:text-sm font-bold text-start transition-all cursor-pointer disabled:cursor-default ${
                    isPickedCorrect
                      ? 'bg-emerald-500/25 border-emerald-400 text-white shadow-[0_0_16px_rgba(16,185,129,0.25)]'
                      : isPickedWrong
                      ? 'bg-red-500/20 border-red-400 text-red-100 shadow-[0_0_14px_rgba(248,113,113,0.22)]'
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
                  setPickedOption(null);
                  setOutcome(null);
                  setLandedIdx(null);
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
