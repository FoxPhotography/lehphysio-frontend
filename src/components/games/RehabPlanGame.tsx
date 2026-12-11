import React, { useState, useEffect, useCallback } from 'react';
import { m, AnimatePresence } from 'framer-motion';
import { ArrowRight, ArrowUp, ArrowDown, CheckCircle2, Clock, Flame, Stethoscope, RotateCcw, Sparkles } from 'lucide-react';
import { playSound } from '../../utils/soundEngine';
import { haptic } from './ui/feedback';
import { AttemptPips } from './ui/AttemptPips';
import { PracticeModeBanner } from './ui/PracticeModeBanner';
import { GameIntroScreen } from './ui/GameIntroScreen';
import { GameResultScreen } from './ui/GameResultScreen';
import { RehabArt } from './ui/GameArt';

interface RehabPlanGameProps {
  onBack: () => void;
  onWin: () => void;
  dailyPlaysCount?: number;
  maxDailyPlays?: number;
  xpReward?: number;
}

interface RehabCase {
  id: string;
  diagnosis: string;
  subtitle: string;
  phases: [string, string, string, string]; // Phase 1 -> Phase 4 exact clinical sequence
  pearl: string;
}

const REHAB_CASES: RehabCase[] = [
  {
    id: 'acl',
    diagnosis: 'إعادة تأهيل الرباط الصليبي الأمامي (ACL Reconstruction)',
    subtitle: 'رتّب خطة التأهيل من يوم العملية لحد العودة للملاعب:',
    phases: [
      'المرحلة 1 (الأولى): تقليل التورم (RICE) + استعادة فرد الركبة الكامل (Full Extension) وتنشيط Quad Sets',
      'المرحلة 2: المشي الكامل دون عكازات + تمارين السلسلة المغلقة الخفيفة (Mini Squats / Heel Raises)',
      'المرحلة 3: تقوية مكثفة للعضلات الأمامية والخلفية + تمارين التوازن والـ Proprioception على قدم واحدة',
      'المرحلة 4 (الأخيرة): الجري، القفز، تمارين الـ Plyometrics وتغيير الاتجاه قبل العودة للرياضة',
    ],
    pearl: 'استعادة الـ Full Knee Extension في أول أسبوعين هو أهم هدف لمنع العرج وتيبس المفصل.',
  },
  {
    id: 'frozen-shoulder',
    diagnosis: 'تيبس الكتف (Adhesive Capsulitis / Frozen Shoulder)',
    subtitle: 'رتّب خطوات العلاج حسب المرحلة الإكلينيكية (Freezing → Thawing):',
    phases: [
      'المرحلة 1 (الأولى): تسكين الألم (Modalities) + تمارين البندول اللطيفة (Codman Pendulum) في حدود عدم الألم',
      'المرحلة 2: تحريك المفصل التدريجي (Joint Mobilization Grade II-III) وإطالة الكبسولة دون إثارة التهاب',
      'المرحلة 3: إطالات نهاية المدى (End-Range Stretching) وتقوية عضلات لوح الكتف والـ Rotator Cuff',
      'المرحلة 4 (الأخيرة): تمارين الأداء الوظيفي للوصول فوق الرأس والأنشطة اليومية دون قيود',
    ],
    pearl: 'الإطالة العنيفة في مرحلة الـ Freezing الحادة بتزود الألم والتليف — دايماً بنحترم حاجز الألم.',
  },
  {
    id: 'lbp-disc',
    diagnosis: 'انزلاق غضروفي قطني (Lumbar Disc Herniation L4-L5)',
    subtitle: 'رتّب بروتوكول تأهيل المريض من النوبة الحادة للوقاية:',
    phases: [
      'المرحلة 1 (الأولى): تقليل الألم والأعراض العصبية عبر وضعيات الـ Centralization (McKenzie Extension)',
      'المرحلة 2: تمارين ثبات الجذع الخفيفة (Core Bracing) مع تجنب الانثناء الأمامي المتكرر',
      'المرحلة 3: تقوية عضلات الظهر والألوية (Glutes & Erector Spinae) وتحسين مرونة الفخذ',
      'المرحلة 4 (الأخيرة): تدريب ميكانيكا الجسم الصحيحة (Body Mechanics) ورفع الأوزان بأمان في العمل',
    ],
    pearl: 'انتقال الألم من الرجل للظهر (Centralization) دليل إكلينيكي ممتاز على تحسن الضغط على الجذر العصبي.',
  },
  {
    id: 'ankle-sprain',
    diagnosis: 'التواء الكاحل الوحشي (Lateral Ankle Sprain)',
    subtitle: 'رتّب مراحل التأهيل من لحظة الإصابة لمنع تكرار الالتواء:',
    phases: [
      'المرحلة 1 (الأولى): حماية المفصل والتحكم في التورم والألم (PEACE & LOVE Protocol)',
      'المرحلة 2: استعادة المدى الحركي للـ Dorsiflexion (Alphabet & Towel Stretch) دون ألم',
      'المرحلة 3: تقوية عضلات الـ Peroneals باستك المقاومة وتمارين التوازن على Balance Board',
      'المرحلة 4 (الأخيرة): الجري المتعرج (Agility / Figure-8) والقفز الجانبي للعودة للنشاط الرياضي',
    ],
    pearl: 'ضعف الـ Proprioception والـ Peroneals هو السبب الأول لتحول الالتواء لـ Chronic Ankle Instability.',
  },
  {
    id: 'rotator-cuff',
    diagnosis: 'ما بعد جراحة تمزق أوتار الكتف (Rotator Cuff Repair)',
    subtitle: 'رتّب الخطوات لحماية الوتر المرمم:',
    phases: [
      'المرحلة 1 (الأولى): تثبيت الذراع بالـ Sling وحركة سلبية فقط (PROM) لحماية الوتر الملتئم',
      'المرحلة 2: البدء بحركة بمساعدة (AAROM) وتنشيط خفيف متوازن لعضلات الكتف',
      'المرحلة 3: حركة نشطة كاملة ضد الجاذبية (AROM) ثم مقاومة تدريجية للـ External & Internal Rotators',
      'المرحلة 4 (الأخيرة): تمارين القوة والانفجار العضلي للرياضات فوق الرأس (Overhead Return)',
    ],
    pearl: 'الأسبوع 0–6 ممنوع المقاومة أو الرفع النشط لمنع فشل الخياطة الجراحية للوتر.',
  },
  {
    id: 'tka',
    diagnosis: 'استبدال مفصل الركبة الكلي (Total Knee Arthroplasty)',
    subtitle: 'رتّب تسلسل التأهيل بعد العملية:',
    phases: [
      'المرحلة 1 (الأولى): حركة فورية من يوم العملية (Ankle Pumps) + فرد الركبة والمشي بمشّاية (Walker)',
      'المرحلة 2: زيادة ثني الركبة تدريجياً (Heel Slides حتى 90°-110°) والتدريب على صعود السلم',
      'المرحلة 3: المشي المتزن بدون مساعدات + تقوية الفخذ والمؤخرة وتمارين الدراجة الثابتة',
      'المرحلة 4 (الأخيرة): العودة للمشي لمسافات طويلة والأنشطة اليومية بتوازن كامل',
    ],
    pearl: 'الوصول لثني 110° ضروري عشان المريض يقدر يقعد ويقوم من الكرسي والسلم براحة.',
  },
  {
    id: 'stroke',
    diagnosis: 'تأهيل مريض شلل نصفي بعد الجلطة (Post-Stroke Hemiplegia)',
    subtitle: 'رتّب التدرج العصبي الحركي للتأهيل:',
    phases: [
      'المرحلة 1 (الأولى): الأوضاع الصحيحة في السرير (Anti-spasticity Positioning) وحركة المفاصل السلبية',
      'المرحلة 2: استعادة التحكم في الجذع (Trunk Control) والجلوس المتوازن على حافة السرير',
      'المرحلة 3: الوقوف وتحميل الوزن بالتساوي على الطرف المصاب + الانتقال الآمن (Transfer Training)',
      'المرحلة 4 (الأخيرة): تدريب المشي المتخصص (Task-Specific Gait Training) وتفادي أنماط التعويض',
    ],
    pearl: 'التحكم في الـ Trunk والتوازن أثناء الجلوس أساس كل مراحل الوقوف والمشي اللاحقة.',
  },
  {
    id: 'tennis-elbow',
    diagnosis: 'التهاب الأوتار الوحشي للمرفق (Lateral Epicondylitis)',
    subtitle: 'رتّب خطة العلاج التحفظي من التهدئة للقوة:',
    phases: [
      'المرحلة 1 (الأولى): تخفيف الحمل على الوتر (Activity Modification) وعلاج الألم الموضعي',
      'المرحلة 2: تمارين إطالة خفيفة لعضلات باسطات الرسغ (Wrist Extensors Stretch)',
      'المرحلة 3: التمرين اللامركزي (Tyler Twist / Eccentric Loading) لتحفيز إعادة بناء الكولاجين',
      'المرحلة 4 (الأخيرة): استعادة قوة القبضة والعودة للمضرب أو العمل المكتبي بتعديلات إرجونوميكس',
    ],
    pearl: 'الـ Eccentric loading على عضلة الـ ECRB هو المعيار الذهبي لتحفيز شفاء أوتار المرفق.',
  },
];

interface StageCard {
  correctIndex: number;
  text: string;
}

function shuffleStages(phases: [string, string, string, string]): StageCard[] {
  const arr = phases.map((text, idx) => ({ correctIndex: idx, text }));
  for (let attempt = 0; attempt < 10; attempt++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.some((c, i) => c.correctIndex !== i)) return arr;
  }
  return arr;
}

const TOTAL_ROUNDS = 3;
const TOTAL_TIME_SEC = 90;

export const RehabPlanGame: React.FC<RehabPlanGameProps> = ({
  onBack,
  onWin,
  dailyPlaysCount = 0,
  maxDailyPlays = 3,
  xpReward = 180,
}) => {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'won' | 'lost'>('intro');
  const [deck, setDeck] = useState<RehabCase[]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [cards, setCards] = useState<StageCard[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME_SEC);
  const [mistakes, setMistakes] = useState(0);
  const [wrongFlash, setWrongFlash] = useState(false);
  const [caseFeedback, setCaseFeedback] = useState<string | null>(null);
  const [claimed, setClaimed] = useState(false);

  const isPractice = dailyPlaysCount >= maxDailyPlays;

  const startSession = useCallback(() => {
    const picked = [...REHAB_CASES].sort(() => Math.random() - 0.5).slice(0, TOTAL_ROUNDS);
    setDeck(picked);
    setRoundIdx(0);
    setCards(shuffleStages(picked[0].phases));
    setSelectedSlot(null);
    setTimeLeft(TOTAL_TIME_SEC);
    setMistakes(0);
    setWrongFlash(false);
    setCaseFeedback(null);
    setClaimed(false);
    setPhase('playing');
    playSound('game_start');
    haptic('tap');
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setPhase('lost');
          playSound('wrong');
          return 0;
        }
        if (prev <= 11) playSound('countdown');
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  const swapIndices = (a: number, b: number) => {
    if (a === b || caseFeedback) return;
    setCards((prev) => {
      const next = [...prev];
      [next[a], next[b]] = [next[b], next[a]];
      return next;
    });
    setSelectedSlot(null);
    haptic('tap');
    playSound('select');
  };

  const handleCardTap = (idx: number) => {
    if (caseFeedback) return;
    if (selectedSlot === null) {
      setSelectedSlot(idx);
      haptic('tap');
      playSound('tap');
    } else if (selectedSlot === idx) {
      setSelectedSlot(null);
    } else {
      swapIndices(selectedSlot, idx);
    }
  };

  const handleConfirmOrder = () => {
    if (caseFeedback || deck.length === 0) return;
    const currentCase = deck[roundIdx];
    const isCorrect = cards.every((c, idx) => c.correctIndex === idx);

    if (!isCorrect) {
      setMistakes((m) => m + 1);
      setWrongFlash(true);
      haptic('error');
      playSound('wrong');
      window.setTimeout(() => setWrongFlash(false), 550);
      return;
    }

    playSound('correct');
    haptic('success');
    setCaseFeedback(currentCase.pearl);

    window.setTimeout(() => {
      setCaseFeedback(null);
      if (roundIdx + 1 >= deck.length) {
        setPhase('won');
        if (!claimed) {
          setClaimed(true);
          onWin();
        }
      } else {
        const nextIdx = roundIdx + 1;
        setRoundIdx(nextIdx);
        setCards(shuffleStages(deck[nextIdx].phases));
        setSelectedSlot(null);
      }
    }, 1350);
  };

  if (phase === 'intro') {
    return (
      <GameIntroScreen
        accent="teal"
        character="doctor"
        art={<RehabArt />}
        title="خطة التأهيل"
        titleEn="REHAB PROTOCOL SPRINT"
        subtitle="رتّب مراحل العلاج الطبيعي لكل إصابة من المرحلة الأولى لحد العودة الكاملة قبل ما الوقت يخلص!"
        rules={[
          `قدامك ${TOTAL_ROUNDS} حالات إكلينيكية حقيقية في سباق ${TOTAL_TIME_SEC} ثانية.`,
          'اضغط على كارتين عشان تبدلهم أو استخدم أسهم الترتيب لفوق وتحت.',
          'أول ما ترتب الأربع مراحل صح اضغط تأكيد وشوف الـ Clinical Pearl.',
        ]}
        xpLabel={`+${xpReward} XP`}
        dailyPlaysCount={dailyPlaysCount}
        maxDailyPlays={maxDailyPlays}
        onStart={startSession}
        onBack={onBack}
        startLabel="ابدأ خطة التأهيل"
      />
    );
  }

  if (phase === 'won' || phase === 'lost') {
    return (
      <GameResultScreen
        status={phase}
        accent="teal"
        character="doctor"
        tier={mistakes === 0 ? 'legendary' : 'major'}
        isPractice={isPractice}
        title={phase === 'won' ? 'دكتور تأهيل محترف! 💪' : 'الوقت خلص يا دكتور! ⏱️'}
        subtitle={
          phase === 'won'
            ? 'رتبت كل بروتوكولات التأهيل بترتيبها العلمي السليم!'
            : `خلّصت ${roundIdx} من ${TOTAL_ROUNDS} حالات — جرب تاني وأسرع!`
        }
        xp={phase === 'won' && !isPractice ? xpReward : 0}
        stats={[
          { label: 'الحالات', value: `${phase === 'won' ? TOTAL_ROUNDS : roundIdx}/${TOTAL_ROUNDS}` },
          { label: 'الوقت المتبقي', value: `${timeLeft}ث` },
          { label: 'الأخطاء', value: String(mistakes) },
        ]}
        onReplay={startSession}
        replayLabel="حالات جديدة"
        onBack={onBack}
        backLabel="رجوع للألعاب"
      />
    );
  }

  const currentCase = deck[roundIdx];

  return (
    <div data-accent="teal" className="lp-rise rounded-3xl border border-white/[0.08] bg-[#111113] p-4 sm:p-6 space-y-4 text-start">
      {/* Header */}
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
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-black tabular-nums ${
              timeLeft <= 15
                ? 'bg-red-500/20 border-red-500/45 text-red-300 animate-pulse'
                : 'bg-teal-500/15 border-teal-500/35 text-teal-300'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span dir="ltr">{timeLeft}s</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-black text-white tabular-nums">
            حالة {roundIdx + 1}/{TOTAL_ROUNDS}
          </span>
          <AttemptPips used={dailyPlaysCount} max={maxDailyPlays} />
        </div>
      </div>

      {isPractice && <PracticeModeBanner />}

      {/* Case Card */}
      <div className="rounded-2xl border border-teal-500/30 bg-gradient-to-br from-teal-500/12 via-zinc-900/80 to-emerald-500/10 p-4">
        <div className="flex items-center gap-2 text-teal-300 text-xs font-black mb-1">
          <Stethoscope className="w-4 h-4" />
          <span>حالة إكلينيكية</span>
        </div>
        <h2 dir="auto" className="text-base sm:text-lg font-black text-white leading-snug">
          {currentCase?.diagnosis}
        </h2>
        <p className="text-xs font-semibold text-zinc-400 mt-1">{currentCase?.subtitle}</p>
      </div>

      {/* Sortable 4 Phase Cards */}
      <m.div
        animate={wrongFlash ? { x: [0, -8, 8, -6, 6, 0] } : {}}
        transition={{ duration: 0.35 }}
        className="space-y-2.5"
      >
        {cards.map((card, idx) => {
          const isSelected = selectedSlot === idx;
          const isLockedGood = Boolean(caseFeedback) || (wrongFlash && card.correctIndex === idx);
          return (
            <div
              key={`${card.correctIndex}-${currentCase?.id}`}
              onClick={() => handleCardTap(idx)}
              className={`rounded-2xl border p-3.5 flex items-center gap-3 transition-all cursor-pointer select-none ${
                caseFeedback
                  ? 'border-emerald-400/60 bg-emerald-500/15'
                  : isSelected
                    ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/50 scale-[1.01]'
                    : isLockedGood
                      ? 'border-teal-400/60 bg-teal-500/15'
                      : wrongFlash
                        ? 'border-red-500/50 bg-red-500/10'
                        : 'border-white/10 bg-[#17171a] hover:border-teal-400/40'
              }`}
            >
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                  caseFeedback
                    ? 'bg-emerald-400 text-black'
                    : isSelected
                      ? 'bg-amber-400 text-black'
                      : 'bg-teal-500/20 text-teal-300 border border-teal-500/35'
                }`}
              >
                {idx + 1}
              </div>

              <p dir="auto" className="flex-1 text-xs sm:text-sm font-bold text-zinc-100 leading-relaxed">
                {card.text}
              </p>

              <div className="flex flex-col gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  disabled={idx === 0 || Boolean(caseFeedback)}
                  onClick={() => swapIndices(idx, idx - 1)}
                  aria-label="انقل لفوق"
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-teal-500/25 disabled:opacity-25 flex items-center justify-center text-zinc-300 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === cards.length - 1 || Boolean(caseFeedback)}
                  onClick={() => swapIndices(idx, idx + 1)}
                  aria-label="انقل لتحت"
                  className="w-7 h-7 rounded-lg bg-white/5 hover:bg-teal-500/25 disabled:opacity-25 flex items-center justify-center text-zinc-300 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </m.div>

      <AnimatePresence>
        {caseFeedback && (
          <m.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-2xl border border-emerald-500/40 bg-emerald-500/15 p-3.5 flex items-start gap-2.5 text-xs font-bold text-emerald-200"
          >
            <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
            <span>ترتيب سليم! {caseFeedback}</span>
          </m.div>
        )}
      </AnimatePresence>

      {/* Actions */}
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={Boolean(caseFeedback)}
          onClick={handleConfirmOrder}
          className="lp-press flex-1 min-h-[46px] rounded-2xl bg-gradient-to-r from-teal-500 to-emerald-400 text-black font-black text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4" />
          <span>تأكيد خطة التأهيل</span>
        </button>
        <button
          type="button"
          disabled={Boolean(caseFeedback)}
          onClick={startSession}
          aria-label="ابدأ من جديد"
          className="min-h-[46px] px-3.5 rounded-2xl bg-[#17171a] border border-white/10 hover:border-white/25 text-zinc-300 flex items-center justify-center cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default RehabPlanGame;
