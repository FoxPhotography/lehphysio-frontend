import React, { useState, useCallback, useMemo } from 'react';
import { ArrowRight, Eye, EyeOff, RotateCcw, Sparkles, Check } from 'lucide-react';
import { playSound } from '../../utils/soundEngine';
import { haptic } from './ui/feedback';
import { AttemptPips } from './ui/AttemptPips';
import { PracticeModeBanner } from './ui/PracticeModeBanner';
import { GameIntroScreen } from './ui/GameIntroScreen';
import { GameResultScreen } from './ui/GameResultScreen';
import { JigsawArt } from './ui/GameArt';

interface AnatomyJigsawGameProps {
  onBack: () => void;
  onWin: () => void;
  dailyPlaysCount?: number;
  maxDailyPlays?: number;
  xpReward?: number;
}

interface DiagramSpec {
  id: 'knee' | 'shoulder' | 'spine';
  title: string;
  subtitle: string;
  facts: Array<{ term: string; desc: string }>;
  renderSvg: () => React.ReactNode;
}

const DIAGRAMS: DiagramSpec[] = [
  {
    id: 'knee',
    title: 'تشريح مفصل الركبة (Knee Joint Complex)',
    subtitle: 'جمّع القطع لتكوين صورة المفصل بالبيانات التشريحية الكاملة:',
    facts: [
      { term: 'ACL', desc: 'يمنع انزلاق الـ Tibia للأمام (Anterior translation) ويُفحص بـ Lachman Test' },
      { term: 'Medial Meniscus', desc: 'غضروف هلالي ملتصق بالـ MCL وأكثر عرضة للإصابة مع الدوران' },
      { term: 'Patellar Tendon', desc: 'امتداد الـ Quadriceps لـ Tibial Tuberosity لنقل قوة الفرد' },
    ],
    renderSvg: () => (
      <svg viewBox="0 0 300 300" className="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="knee-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>
        </defs>
        <rect width="300" height="300" fill="url(#knee-bg)" />
        <path d="M0 150 H300 M150 0 V300" stroke="#38bdf8" strokeOpacity="0.1" strokeWidth="1" />
        {/* Femur */}
        <path d="M105 18 L195 18 L188 108 C196 128, 178 142, 160 134 C150 130, 145 130, 136 135 C118 142, 102 126, 112 108 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
        {/* Tibia & Fibula */}
        <path d="M98 164 C118 156, 182 156, 202 164 L188 192 L182 284 L118 284 L112 192 Z" fill="#cbd5e1" stroke="#94a3b8" strokeWidth="2.5" />
        <path d="M204 176 C214 174, 222 182, 220 198 L216 284 L198 284 L200 196 Z" fill="#94a3b8" stroke="#64748b" strokeWidth="2" />
        {/* Menisci */}
        <ellipse cx="122" cy="150" rx="22" ry="7" fill="#06b6d4" fillOpacity="0.7" stroke="#67e8f9" strokeWidth="1.5" />
        <ellipse cx="178" cy="150" rx="22" ry="7" fill="#06b6d4" fillOpacity="0.7" stroke="#67e8f9" strokeWidth="1.5" />
        {/* ACL & PCL */}
        <line x1="138" y1="128" x2="162" y2="164" stroke="#f43f5e" strokeWidth="5.5" strokeLinecap="round" />
        <line x1="162" y1="128" x2="138" y2="164" stroke="#f59e0b" strokeWidth="4.5" strokeLinecap="round" />
        {/* Patella & Patellar Tendon */}
        <ellipse cx="82" cy="136" rx="18" ry="22" fill="#f8fafc" stroke="#38bdf8" strokeWidth="2.5" />
        <path d="M82 158 L112 198" stroke="#fbbf24" strokeWidth="6" strokeLinecap="round" />
        {/* Annotations */}
        <rect x="198" y="42" width="76" height="22" rx="6" fill="#09090b" fillOpacity="0.88" stroke="#38bdf8" />
        <text x="236" y="57" textAnchor="middle" fill="#e0f2fe" fontSize="11" fontWeight="900">FEMUR</text>
        <rect x="14" y="88" width="76" height="22" rx="6" fill="#09090b" fillOpacity="0.88" stroke="#38bdf8" />
        <text x="52" y="103" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontWeight="900">PATELLA</text>
        <rect x="206" y="114" width="66" height="22" rx="6" fill="#09090b" fillOpacity="0.88" stroke="#f43f5e" />
        <text x="239" y="129" textAnchor="middle" fill="#fda4af" fontSize="10" fontWeight="900">ACL</text>
        <line x1="162" y1="132" x2="206" y2="125" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="3 2" />
        <rect x="16" y="190" width="84" height="22" rx="6" fill="#09090b" fillOpacity="0.88" stroke="#06b6d4" />
        <text x="58" y="205" textAnchor="middle" fill="#67e8f9" fontSize="10" fontWeight="900">MENISCUS</text>
        <line x1="110" y1="154" x2="72" y2="190" stroke="#06b6d4" strokeWidth="1.5" strokeDasharray="3 2" />
        <rect x="196" y="236" width="74" height="22" rx="6" fill="#09090b" fillOpacity="0.88" stroke="#94a3b8" />
        <text x="233" y="251" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="900">TIBIA</text>
      </svg>
    ),
  },
  {
    id: 'shoulder',
    title: 'تشريح الكتف وعضلات التدوير (Shoulder & Rotator Cuff)',
    subtitle: 'ركّب أجزاء مفصل الكتف وتعرّف على الـ Subacromial Space:',
    facts: [
      { term: 'Supraspinatus', desc: 'أكثر وتر بيتعرض للـ Impingement أسفل الـ Acromion وبيعمل Initiate Abduction' },
      { term: 'Glenoid Labrum', desc: 'إطار غضروفي يعمق التجويف لزيادة ثبات مفصل الكتف (SLAP Lesion)' },
      { term: 'Long Head Biceps', desc: 'يمر داخل الـ Bicipital Groove ويرتكز عند الـ Supraglenoid Tubercle' },
    ],
    renderSvg: () => (
      <svg viewBox="0 0 300 300" className="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="sh-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#06282a" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
        </defs>
        <rect width="300" height="300" fill="url(#sh-bg)" />
        {/* Clavicle & Acromion */}
        <path d="M18 68 C78 52, 134 54, 178 72 L198 84 L178 96 L146 88 C108 76, 56 76, 18 86 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
        {/* Scapula Glenoid */}
        <path d="M34 114 L126 118 C138 140, 138 176, 122 198 L72 268 L34 198 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="2.5" />
        {/* Labrum */}
        <ellipse cx="132" cy="156" rx="8" ry="38" fill="#14b8a6" fillOpacity="0.8" stroke="#5eead4" strokeWidth="2" />
        {/* Humeral Head & Shaft */}
        <circle cx="176" cy="156" r="42" fill="#f1f5f9" stroke="#94a3b8" strokeWidth="2.5" />
        <path d="M148 186 L158 286 L216 286 L206 184 Z" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
        {/* Supraspinatus Tendon */}
        <path d="M48 112 C94 106, 148 106, 194 122" stroke="#f43f5e" strokeWidth="10" strokeLinecap="round" fill="none" />
        {/* Biceps Long Head */}
        <path d="M132 122 C164 118, 184 142, 182 284" stroke="#fbbf24" strokeWidth="5.5" strokeLinecap="round" fill="none" />
        {/* Labels */}
        <rect x="26" y="24" width="90" height="22" rx="6" fill="#09090b" stroke="#38bdf8" />
        <text x="71" y="39" textAnchor="middle" fill="#bae6fd" fontSize="10" fontWeight="900">CLAVICLE</text>
        <rect x="190" y="38" width="90" height="22" rx="6" fill="#09090b" stroke="#34d399" />
        <text x="235" y="53" textAnchor="middle" fill="#6ee7b7" fontSize="10" fontWeight="900">ACROMION</text>
        <rect x="14" y="138" width="84" height="22" rx="6" fill="#09090b" stroke="#f43f5e" />
        <text x="56" y="153" textAnchor="middle" fill="#fda4af" fontSize="9.5" fontWeight="900">SUPRASPINATUS</text>
        <rect x="196" y="218" width="90" height="22" rx="6" fill="#09090b" stroke="#fbbf24" />
        <text x="241" y="233" textAnchor="middle" fill="#fde68a" fontSize="9.5" fontWeight="900">BICEPS TENDON</text>
      </svg>
    ),
  },
  {
    id: 'spine',
    title: 'تشريح الفقرة والغضروف (Lumbar Segment & Nerve Root)',
    subtitle: 'جمّع مقطع العمود الفقري لتوضيح علاقة الديسك بالعصب:',
    facts: [
      { term: 'Nucleus Pulposus', desc: 'اللب الجيلاتيني المركزي وقد يبرز للخلف والجانب ضاغطاً على جذر العصب' },
      { term: 'Annulus Fibrosus', desc: 'حلقات ليفية تحيط بالـ Nucleus وتقاوم الضغط المحوري والالتواء' },
      { term: 'Nerve Root', desc: 'جذر العصب الخارج من الـ Intervertebral Foramen ويتأثر بالانزلاق' },
    ],
    renderSvg: () => (
      <svg viewBox="0 0 300 300" className="w-full h-full select-none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="sp-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#09090b" />
          </linearGradient>
        </defs>
        <rect width="300" height="300" fill="url(#sp-bg)" />
        {/* Upper & Lower Vertebral Bodies */}
        <rect x="64" y="34" width="114" height="72" rx="14" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
        <rect x="64" y="176" width="114" height="72" rx="14" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2.5" />
        {/* Spinous Processes */}
        <path d="M178 62 L262 76 L262 98 L178 96 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
        <path d="M178 204 L262 218 L262 240 L178 238 Z" fill="#cbd5e1" stroke="#64748b" strokeWidth="2" />
        {/* Intervertebral Disc */}
        <rect x="60" y="114" width="122" height="52" rx="16" fill="#0ea5e9" fillOpacity="0.45" stroke="#38bdf8" strokeWidth="2.5" />
        <ellipse cx="121" cy="140" rx="34" ry="15" fill="#f43f5e" fillOpacity="0.82" stroke="#fda4af" strokeWidth="2" />
        {/* Spinal Cord & Emerging Nerve Root */}
        <rect x="192" y="18" width="18" height="264" rx="9" fill="#facc15" fillOpacity="0.85" stroke="#fef08a" strokeWidth="2" />
        <path d="M206 140 C234 140, 254 158, 282 184" stroke="#facc15" strokeWidth="7" strokeLinecap="round" fill="none" />
        {/* Labels */}
        <rect x="68" y="56" width="106" height="22" rx="6" fill="#09090b" stroke="#94a3b8" />
        <text x="121" y="71" textAnchor="middle" fill="#f8fafc" fontSize="9.5" fontWeight="900">VERTEBRAL BODY</text>
        <rect x="14" y="130" width="94" height="22" rx="6" fill="#09090b" stroke="#f43f5e" />
        <text x="61" y="145" textAnchor="middle" fill="#fda4af" fontSize="9" fontWeight="900">DISC NUCLEUS</text>
        <rect x="190" y="256" width="96" height="22" rx="6" fill="#09090b" stroke="#facc15" />
        <text x="238" y="271" textAnchor="middle" fill="#fef08a" fontSize="9.5" fontWeight="900">SPINAL NERVE</text>
      </svg>
    ),
  },
];

function createShuffledPieces(): number[] {
  const arr = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let pass = 0; pass < 8; pass++) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    const inPlace = arr.filter((v, idx) => v === idx).length;
    if (inPlace <= 2) return arr;
  }
  return arr;
}

export const AnatomyJigsawGame: React.FC<AnatomyJigsawGameProps> = ({
  onBack,
  onWin,
  dailyPlaysCount = 0,
  maxDailyPlays = 3,
  xpReward = 180,
}) => {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'won'>('intro');
  const [diagIdx, setDiagIdx] = useState(0);
  const [tiles, setTiles] = useState<number[]>(() => createShuffledPieces());
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [showGhost, setShowGhost] = useState(false);
  const [claimed, setClaimed] = useState(false);

  const diagram = DIAGRAMS[diagIdx];
  const isPractice = dailyPlaysCount >= maxDailyPlays;

  const startBoard = useCallback((idx: number) => {
    setDiagIdx(idx % DIAGRAMS.length);
    setTiles(createShuffledPieces());
    setSelectedIdx(null);
    setMoves(0);
    setShowGhost(false);
    setPhase('playing');
    playSound('game_start');
    haptic('tap');
  }, []);

  const lockedCount = useMemo(
    () => tiles.filter((piece, idx) => piece === idx).length,
    [tiles]
  );

  const handleTileTap = (slotIdx: number) => {
    // Locked pieces stay fixed for satisfying progress
    if (tiles[slotIdx] === slotIdx) {
      playSound('select');
      return;
    }

    if (selectedIdx === null) {
      setSelectedIdx(slotIdx);
      haptic('tap');
      playSound('tap');
      return;
    }

    if (selectedIdx === slotIdx) {
      setSelectedIdx(null);
      return;
    }

    const next = [...tiles];
    [next[selectedIdx], next[slotIdx]] = [next[slotIdx], next[selectedIdx]];
    setTiles(next);
    setSelectedIdx(null);
    setMoves((m) => m + 1);

    const lockedJustNow = next[slotIdx] === slotIdx || next[selectedIdx] === selectedIdx;
    playSound(lockedJustNow ? 'match_connect' : 'select');
    haptic(lockedJustNow ? 'success' : 'tap');

    if (next.every((p, i) => p === i)) {
      setPhase('won');
      if (!claimed) {
        setClaimed(true);
        onWin();
      }
    }
  };

  if (phase === 'intro') {
    return (
      <GameIntroScreen
        accent="cyan"
        character="skeleton"
        art={<JigsawArt />}
        title="بازل التشريح الإكلينيكي"
        titleEn="ANATOMY DIAGRAM JIGSAW"
        subtitle="ركّب قطع الصورة التشريحية بالبيانات الطبية بتاعتها واكتشف تفاصيل المفاصل والأعصاب!"
        rules={[
          'اضغط على أي قطعتين مش متثبتين عشان تبدل أماكنهم.',
          'أي قطعة توصل لمكانها الصح بتثبت وتنوّر بالأخضر تلقائياً.',
          'تقدر تفعّل الخريطة الشفافة في أي وقت لو محتاج مساعدة بصرية.',
        ]}
        xpLabel={`+${xpReward} XP`}
        dailyPlaysCount={dailyPlaysCount}
        maxDailyPlays={maxDailyPlays}
        onStart={() => startBoard(Math.floor(Math.random() * DIAGRAMS.length))}
        onBack={onBack}
        startLabel="ابدأ البازل"
      />
    );
  }

  if (phase === 'won') {
    return (
      <GameResultScreen
        status="won"
        accent="cyan"
        character="skeleton"
        tier={moves <= 12 ? 'legendary' : 'major'}
        isPractice={isPractice}
        title="ركّبت اللوحة التشريحية كاملة! 🧩"
        subtitle={diagram.title}
        xp={isPractice ? 0 : xpReward}
        stats={[
          { label: 'الحركات', value: String(moves) },
          { label: 'القطع المتثبتة', value: '9/9' },
        ]}
        onReplay={() => startBoard(diagIdx + 1)}
        replayLabel="لوحة تانية"
        onBack={onBack}
        backLabel="رجوع للألعاب"
      />
    );
  }

  return (
    <div data-accent="cyan" className="lp-rise rounded-3xl border border-white/[0.08] bg-[#111113] p-4 sm:p-6 space-y-4 text-start">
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
          <span className="px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 text-xs font-black tabular-nums">
            {lockedCount}/9 متثبت
          </span>
          <AttemptPips used={dailyPlaysCount} max={maxDailyPlays} />
        </div>
      </div>

      {isPractice && <PracticeModeBanner />}

      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm sm:text-base font-black text-white">{diagram.title}</h3>
          <p className="text-[11px] font-semibold text-zinc-400">{diagram.subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowGhost((v) => !v)}
            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer ${
              showGhost
                ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                : 'bg-[#17171a] border-white/10 text-zinc-300'
            }`}
          >
            {showGhost ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showGhost ? 'إخفاء المرجع' : 'معاينة الشكل'}</span>
          </button>
          <button
            type="button"
            onClick={() => startBoard(diagIdx)}
            aria-label="لخبط من جديد"
            className="p-2 rounded-xl bg-[#17171a] border border-white/10 text-zinc-300 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Interactive 3x3 Jigsaw Diagram Board */}
      <div className="relative mx-auto w-full max-w-[324px] aspect-square rounded-2xl p-1.5 bg-[#09090b] border border-cyan-500/30 shadow-[0_0_30px_rgba(34,211,238,0.12)]" dir="ltr">
        {showGhost && (
          <div className="absolute inset-1.5 rounded-xl overflow-hidden opacity-25 pointer-events-none z-20">
            {diagram.renderSvg()}
          </div>
        )}
        <div className="grid grid-cols-3 grid-rows-3 gap-1 w-full h-full">
          {tiles.map((pieceId, slotIdx) => {
            const pRow = Math.floor(pieceId / 3);
            const pCol = pieceId % 3;
            const isLocked = pieceId === slotIdx;
            const isSelected = selectedIdx === slotIdx;

            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => handleTileTap(slotIdx)}
                className={`relative overflow-hidden rounded-lg border-2 transition-all cursor-pointer ${
                  isLocked
                    ? 'border-emerald-400/75 cursor-default'
                    : isSelected
                      ? 'border-amber-400 scale-[0.95] ring-2 ring-amber-400/60 z-10'
                      : 'border-white/15 hover:border-cyan-400/60'
                }`}
              >
                <div
                  className="absolute w-[300%] h-[300%] pointer-events-none"
                  style={{
                    left: `${-pCol * 100}%`,
                    top: `${-pRow * 100}%`,
                  }}
                >
                  {diagram.renderSvg()}
                </div>
                {isLocked && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-400 text-black flex items-center justify-center shadow">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Clinical Diagram Facts */}
      <div className="rounded-2xl border border-white/10 bg-[#17171a] p-3.5 space-y-2">
        <p className="text-[11px] font-black text-cyan-300 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>بيانات التشريح داخل الصورة</span>
        </p>
        <div className="grid gap-1.5">
          {diagram.facts.map((f) => (
            <p key={f.term} className="text-[11px] font-semibold text-zinc-300 leading-relaxed">
              <strong className="text-white" dir="ltr">{f.term}:</strong> {f.desc}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AnatomyJigsawGame;
