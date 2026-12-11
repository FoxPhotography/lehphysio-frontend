import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { ArrowRight, HelpCircle, Lightbulb, Check, Delete, RotateCcw } from 'lucide-react';
import { playSound } from '../../utils/soundEngine';
import { haptic } from './ui/feedback';
import { AttemptPips } from './ui/AttemptPips';
import { PracticeModeBanner } from './ui/PracticeModeBanner';
import { GameIntroScreen } from './ui/GameIntroScreen';
import { GameResultScreen } from './ui/GameResultScreen';
import { CrosswordArt } from './ui/GameArt';

interface MedicalCrosswordGameProps {
  onBack: () => void;
  onWin: () => void;
  dailyPlaysCount?: number;
  maxDailyPlays?: number;
  xpReward?: number;
}

interface CrosswordEntry {
  id: string;
  number: number;
  dir: 'across' | 'down';
  row: number;
  col: number;
  answer: string;
  clue: string;
}

interface CrosswordPuzzle {
  id: string;
  title: string;
  rows: number;
  cols: number;
  entries: CrosswordEntry[];
}

const PUZZLES: CrosswordPuzzle[] = [
  {
    id: 'upper-limb',
    title: 'تشريح الطرف العلوي والأعصاب',
    rows: 8,
    cols: 10,
    entries: [
      {
        id: '1a',
        number: 1,
        dir: 'across',
        row: 1,
        col: 1,
        answer: 'DELTOID',
        clue: 'العضلة المسؤولة عن Shoulder Abduction (15°–90°) والمغذاة بـ Axillary nerve؟',
      },
      {
        id: '2d',
        number: 2,
        dir: 'down',
        row: 1,
        col: 5,
        answer: 'ORIGIN',
        clue: 'نقطة بداية العضلة الثابتة القريبة أثناء الانقباض؟',
      },
      {
        id: '3a',
        number: 3,
        dir: 'across',
        row: 3,
        col: 4,
        answer: 'BICEPS',
        clue: 'العضلة الأساسية للـ Supination + Elbow Flexion المغذاة بـ Musculocutaneous؟',
      },
      {
        id: '4d',
        number: 4,
        dir: 'down',
        row: 0,
        col: 2,
        answer: 'NERVE',
        clue: 'التركيب العصبي الناقل للإشارات الحسية والحركية من الجهاز العصبي للعضلة؟',
      },
      {
        id: '5a',
        number: 5,
        dir: 'across',
        row: 6,
        col: 0,
        answer: 'MEDIAN',
        clue: 'العصب المضغوط في متلازمة النفق الرسغي (Carpal Tunnel)؟',
      },
      {
        id: '6d',
        number: 6,
        dir: 'down',
        row: 3,
        col: 9,
        answer: 'SPINE',
        clue: 'العمود الفقري المحوري المسؤول عن حماية الحبل الشوكي؟',
      },
    ],
  },
  {
    id: 'lower-limb',
    title: 'تشريح الطرف السفلي والحركة',
    rows: 10,
    cols: 8,
    entries: [
      {
        id: '1a',
        number: 1,
        dir: 'across',
        row: 1,
        col: 1,
        answer: 'FEMUR',
        clue: 'أطول وأقوى عظمة في جسم الإنسان (عظمة الفخذ)؟',
      },
      {
        id: '2d',
        number: 2,
        dir: 'down',
        row: 0,
        col: 2,
        answer: 'RECTUS',
        clue: 'الجزء الوحيد في الـ Quadriceps اللي بيعمل Hip Flexion + Knee Extension؟ (____ Femoris)',
      },
      {
        id: '3a',
        number: 3,
        dir: 'across',
        row: 5,
        col: 2,
        answer: 'SOLEUS',
        clue: 'العضلة العميقة في السمانة المسؤولة عن Plantarflexion والركبة مثنية؟',
      },
      {
        id: '4d',
        number: 4,
        dir: 'down',
        row: 1,
        col: 5,
        answer: 'RANGE',
        clue: 'مدى حركة المفصل الكامل (____ of Motion)?',
      },
      {
        id: '5d',
        number: 5,
        dir: 'down',
        row: 5,
        col: 7,
        answer: 'SPASM',
        clue: 'انقباض عضلي لا إرادي مؤلم بيظهر بعد الإصابات الحادة؟',
      },
      {
        id: '6a',
        number: 6,
        dir: 'across',
        row: 7,
        col: 3,
        answer: 'TIBIA',
        clue: 'عظمة القصبة الرئيسية الحاملة للوزن في الساق؟',
      },
    ],
  },
  {
    id: 'clinical-osce',
    title: 'اختبارات إكلينيكية وأعصاب',
    rows: 6,
    cols: 10,
    entries: [
      {
        id: '1a',
        number: 1,
        dir: 'across',
        row: 1,
        col: 1,
        answer: 'ATAXIA',
        clue: 'اضطراب التناسق الحركي والتوازن الناتج غالباً عن إصابة المخيخ؟',
      },
      {
        id: '2d',
        number: 2,
        dir: 'down',
        row: 1,
        col: 2,
        answer: 'TINEL',
        clue: 'اختبار النقر فوق مسار العصب المضغوط لإحداث تنميل؟ (____ Sign)',
      },
      {
        id: '3a',
        number: 3,
        dir: 'across',
        row: 3,
        col: 2,
        answer: 'NERVE',
        clue: 'إيه اللي بنفحص جذوره في اختبار الشد العصبي Lasegue / SLUMP؟',
      },
      {
        id: '4d',
        number: 4,
        dir: 'down',
        row: 1,
        col: 6,
        answer: 'ALERT',
        clue: 'مستوى وعي المريض الصاحي والمتنبه (____ & Oriented)?',
      },
      {
        id: '5a',
        number: 5,
        dir: 'across',
        row: 5,
        col: 6,
        answer: 'TONE',
        clue: 'الشد الأساسي للعضلة أثناء الراحة (Muscle ____)?',
      },
      {
        id: '6d',
        number: 6,
        dir: 'down',
        row: 0,
        col: 8,
        answer: 'SPRAIN',
        clue: 'إصابة وتمطيط أو تمزق في الأربطة (Ligaments) عكس الـ Strain؟',
      },
    ],
  },
];

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

const coordKey = (r: number, c: number) => `${r},${c}`;

function entryCells(e: CrosswordEntry): Array<{ row: number; col: number; letter: string }> {
  return Array.from({ length: e.answer.length }, (_, i) => ({
    row: e.dir === 'across' ? e.row : e.row + i,
    col: e.dir === 'across' ? e.col + i : e.col,
    letter: e.answer[i],
  }));
}

export const MedicalCrosswordGame: React.FC<MedicalCrosswordGameProps> = ({
  onBack,
  onWin,
  dailyPlaysCount = 0,
  maxDailyPlays = 3,
  xpReward = 200,
}) => {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'won'>('intro');
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [cells, setCells] = useState<Record<string, string>>({});
  const [activeEntryId, setActiveEntryId] = useState<string>('1a');
  const [activeCell, setActiveCell] = useState<string>('1,1');
  const [hintsUsed, setHintsUsed] = useState(0);
  const [claimed, setClaimed] = useState(false);

  const isPractice = dailyPlaysCount >= maxDailyPlays;
  const puzzle = PUZZLES[puzzleIdx];

  const { solutionMap, cellToEntries, startNumbers } = useMemo(() => {
    const sol: Record<string, string> = {};
    const c2e: Record<string, CrosswordEntry[]> = {};
    const nums: Record<string, number> = {};
    for (const entry of puzzle.entries) {
      nums[coordKey(entry.row, entry.col)] = entry.number;
      for (const cell of entryCells(entry)) {
        const k = coordKey(cell.row, cell.col);
        sol[k] = cell.letter;
        if (!c2e[k]) c2e[k] = [];
        c2e[k].push(entry);
      }
    }
    return { solutionMap: sol, cellToEntries: c2e, startNumbers: nums };
  }, [puzzle]);

  const activeEntry = useMemo(
    () => puzzle.entries.find((e) => e.id === activeEntryId) || puzzle.entries[0],
    [puzzle, activeEntryId]
  );

  const solvedEntryIds = useMemo(() => {
    const set = new Set<string>();
    for (const entry of puzzle.entries) {
      const done = entryCells(entry).every((c) => cells[coordKey(c.row, c.col)] === c.letter);
      if (done) set.add(entry.id);
    }
    return set;
  }, [puzzle, cells]);

  const startGame = useCallback((idx: number) => {
    const p = PUZZLES[idx];
    setPuzzleIdx(idx);
    setCells({});
    setActiveEntryId(p.entries[0].id);
    setActiveCell(coordKey(p.entries[0].row, p.entries[0].col));
    setHintsUsed(0);
    setPhase('playing');
    playSound('game_start');
    haptic('tap');
  }, []);

  useEffect(() => {
    if (phase !== 'playing') return;
    if (solvedEntryIds.size === puzzle.entries.length) {
      setPhase('won');
      if (!claimed) {
        setClaimed(true);
        onWin();
      }
    }
  }, [solvedEntryIds, puzzle.entries.length, phase, claimed, onWin]);

  const selectEntry = (entry: CrosswordEntry) => {
    setActiveEntryId(entry.id);
    const coords = entryCells(entry);
    const firstEmpty = coords.find((c) => !cells[coordKey(c.row, c.col)]) || coords[0];
    setActiveCell(coordKey(firstEmpty.row, firstEmpty.col));
    playSound('select');
    haptic('tap');
  };

  const handleCellClick = (r: number, c: number) => {
    const k = coordKey(r, c);
    const entries = cellToEntries[k];
    if (!entries || entries.length === 0) return;
    // If clicking active cell shared by 2 words, toggle across <-> down
    if (k === activeCell && entries.length > 1) {
      const alt = entries.find((e) => e.id !== activeEntryId) || entries[0];
      setActiveEntryId(alt.id);
    } else if (!entries.some((e) => e.id === activeEntryId)) {
      setActiveEntryId(entries[0].id);
    }
    setActiveCell(k);
    playSound('tap');
  };

  const inputChar = useCallback(
    (ch: string) => {
      if (phase !== 'playing' || !activeEntry) return;
      const upper = ch.toUpperCase();
      if (!/^[A-Z]$/.test(upper)) return;

      const coords = entryCells(activeEntry);
      const currIdx = Math.max(
        0,
        coords.findIndex((c) => coordKey(c.row, c.col) === activeCell)
      );
      const target = coords[currIdx];
      const key = coordKey(target.row, target.col);

      setCells((prev) => {
        const next = { ...prev, [key]: upper };
        const nowSolved = coords.every((c) => next[coordKey(c.row, c.col)] === c.letter);
        if (nowSolved) playSound('correct');
        else playSound('wordle_key');
        return next;
      });

      if (currIdx + 1 < coords.length) {
        const nextEmpty =
          coords.slice(currIdx + 1).find((c) => !cells[coordKey(c.row, c.col)]) || coords[currIdx + 1];
        setActiveCell(coordKey(nextEmpty.row, nextEmpty.col));
      }
      haptic('tap');
    },
    [phase, activeEntry, activeCell, cells]
  );

  const handleBackspace = useCallback(() => {
    if (phase !== 'playing' || !activeEntry) return;
    const coords = entryCells(activeEntry);
    const currIdx = Math.max(
      0,
      coords.findIndex((c) => coordKey(c.row, c.col) === activeCell)
    );
    const key = coordKey(coords[currIdx].row, coords[currIdx].col);
    if (cells[key]) {
      setCells((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } else if (currIdx > 0) {
      const prevCell = coords[currIdx - 1];
      const prevKey = coordKey(prevCell.row, prevCell.col);
      setActiveCell(prevKey);
      setCells((prev) => {
        const next = { ...prev };
        delete next[prevKey];
        return next;
      });
    }
    playSound('tap');
  }, [phase, activeEntry, activeCell, cells]);

  const revealFirstOrNextLetter = () => {
    if (!activeEntry) return;
    const coords = entryCells(activeEntry);
    const target =
      coords.find((c) => cells[coordKey(c.row, c.col)] !== c.letter) || coords[0];
    const key = coordKey(target.row, target.col);
    setCells((prev) => ({ ...prev, [key]: target.letter }));
    setHintsUsed((h) => h + 1);
    playSound('nerve_pulse');
    haptic('tap');
  };

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        inputChar(e.key);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleBackspace, inputChar]);

  if (phase === 'intro') {
    return (
      <GameIntroScreen
        accent="gold"
        character="brain"
        art={<CrosswordArt />}
        title="الكلمات المتقاطعة الطبية"
        titleEn="MEDICAL CROSSWORD"
        subtitle="اضغط على أي مجموعة بالطول أو بالعرض، جاوب السؤال الطبي، والحروف المتقاطعة هتساعدك في باقي الكلمات!"
        rules={[
          'اضغط على أي صف أو عمود عشان يظهرلك السؤال الإكلينيكي بتاعه.',
          'الحروف المتقاطعة بين الكلمات بتساعدك تلقائياً كل ما تحل كلمة.',
          'لو وقفت في كلمة، اضغط زر التلميح عشان يكشفلك أول حرف (أو الحرف الناقص).',
        ]}
        xpLabel={`+${xpReward} XP`}
        dailyPlaysCount={dailyPlaysCount}
        maxDailyPlays={maxDailyPlays}
        onStart={() => startGame(Math.floor(Math.random() * PUZZLES.length))}
        onBack={onBack}
        startLabel="ابدأ المتقاطعة"
      />
    );
  }

  if (phase === 'won') {
    return (
      <GameResultScreen
        status="won"
        accent="gold"
        character="brain"
        tier={hintsUsed === 0 ? 'legendary' : 'major'}
        isPractice={isPractice}
        title="عبقري المتقاطعة الطبية! 🧠"
        subtitle={`كملت شبكة "${puzzle.title}" بالكامل!`}
        xp={isPractice ? 0 : xpReward}
        stats={[
          { label: 'الكلمات', value: `${puzzle.entries.length}/${puzzle.entries.length}` },
          { label: 'التلميحات', value: String(hintsUsed) },
        ]}
        onReplay={() => startGame((puzzleIdx + 1) % PUZZLES.length)}
        replayLabel="شبكة تانية"
        onBack={onBack}
        backLabel="رجوع للألعاب"
      />
    );
  }

  const activeWordKeys = new Set(entryCells(activeEntry).map((c) => coordKey(c.row, c.col)));

  return (
    <div data-accent="gold" className="lp-rise rounded-3xl border border-white/[0.08] bg-[#111113] p-4 sm:p-6 space-y-4 text-start">
      {/* Top Bar */}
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
          <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-xs font-black tabular-nums">
            {solvedEntryIds.size}/{puzzle.entries.length} كلمات
          </span>
          <AttemptPips used={dailyPlaysCount} max={maxDailyPlays} />
        </div>
      </div>

      {isPractice && <PracticeModeBanner />}

      {/* Active Clue Bar */}
      <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-500/12 via-zinc-900/90 to-yellow-500/5 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-300">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>
              سؤال #{activeEntry.number} · {activeEntry.dir === 'across' ? 'أفقي ←' : 'رأسي ↓'} ({activeEntry.answer.length} حروف)
            </span>
          </span>
          <button
            type="button"
            onClick={revealFirstOrNextLetter}
            className="px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer active:scale-95"
          >
            <Lightbulb className="w-3 h-3" />
            <span>تلميح أول/حرف 💡</span>
          </button>
        </div>
        <p dir="auto" className="text-xs sm:text-sm font-black text-white leading-relaxed">
          {activeEntry.clue}
        </p>
      </div>

      {/* Crossword Grid */}
      <div className="flex justify-center overflow-x-auto py-1" dir="ltr">
        <div
          className="grid gap-1 p-2 rounded-2xl bg-[#09090b] border border-white/10"
          style={{ gridTemplateColumns: `repeat(${puzzle.cols}, minmax(26px, 34px))` }}
        >
          {Array.from({ length: puzzle.rows * puzzle.cols }, (_, idx) => {
            const r = Math.floor(idx / puzzle.cols);
            const c = idx % puzzle.cols;
            const k = coordKey(r, c);
            const expected = solutionMap[k];
            if (!expected) {
              return <div key={k} className="aspect-square rounded bg-transparent" />;
            }
            const val = cells[k] || '';
            const isSelected = activeCell === k;
            const isInWord = activeWordKeys.has(k);
            const belongsSolved = cellToEntries[k]?.some((e) => solvedEntryIds.has(e.id));
            const num = startNumbers[k];
            return (
              <button
                key={k}
                type="button"
                onClick={() => handleCellClick(r, c)}
                className={`relative aspect-square rounded-md border flex items-center justify-center font-black text-sm sm:text-base transition-all cursor-pointer select-none ${
                  belongsSolved
                    ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                    : isSelected
                      ? 'bg-amber-400 text-black border-white scale-105 z-10'
                      : isInWord
                        ? 'bg-amber-500/20 border-amber-400/70 text-white'
                        : 'bg-[#18181b] border-white/15 text-zinc-200 hover:border-white/35'
                }`}
              >
                {num && (
                  <span
                    className={`absolute top-0.5 left-0.5 text-[8px] font-black leading-none ${
                      isSelected ? 'text-black/75' : 'text-amber-300/80'
                    }`}
                  >
                    {num}
                  </span>
                )}
                {val}
              </button>
            );
          })}
        </div>
      </div>

      {/* Word Switcher Chips */}
      <div className="flex flex-wrap gap-1.5">
        {puzzle.entries.map((entry) => {
          const isSolved = solvedEntryIds.has(entry.id);
          const isAct = entry.id === activeEntry.id;
          return (
            <button
              key={entry.id}
              type="button"
              onClick={() => selectEntry(entry)}
              className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-black inline-flex items-center gap-1 cursor-pointer transition-all ${
                isSolved
                  ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                  : isAct
                    ? 'bg-amber-400 text-black border-amber-300'
                    : 'bg-[#17171a] border-white/10 text-zinc-300 hover:border-white/25'
              }`}
            >
              {isSolved && <Check className="w-3 h-3" />}
              <span>
                #{entry.number} {entry.dir === 'across' ? 'أفقي' : 'رأسي'} ({entry.answer.length})
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile-First On-screen QWERTY */}
      <div className="space-y-1.5 pt-1" dir="ltr">
        {KEY_ROWS.map((row, ri) => (
          <div key={ri} className="flex justify-center gap-1">
            {row.map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => inputChar(ch)}
                className="flex-1 max-w-[36px] h-10 rounded-lg bg-[#1c1c21] hover:bg-zinc-700 active:scale-95 border border-white/10 text-xs font-black text-white cursor-pointer"
              >
                {ch}
              </button>
            ))}
            {ri === 2 && (
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="مسح"
                className="px-3 h-10 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/35 text-red-300 flex items-center justify-center cursor-pointer active:scale-95"
              >
                <Delete className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={() => startGame((puzzleIdx + 1) % PUZZLES.length)}
            className="text-[11px] font-black text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>بدّل الشبكة</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default MedicalCrosswordGame;
