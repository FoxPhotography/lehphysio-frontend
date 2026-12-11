import React, { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import { ArrowRight, Check, Sparkles, RotateCcw } from 'lucide-react';
import { playSound } from '../../utils/soundEngine';
import { haptic } from './ui/feedback';
import { AttemptPips } from './ui/AttemptPips';
import { PracticeModeBanner } from './ui/PracticeModeBanner';
import { GameIntroScreen } from './ui/GameIntroScreen';
import { GameResultScreen } from './ui/GameResultScreen';
import { WordSearchArt } from './ui/GameArt';

interface MuscleSearchGameProps {
  onBack: () => void;
  onWin: () => void;
  dailyPlaysCount?: number;
  maxDailyPlays?: number;
  xpReward?: number;
}

interface MuscleTarget {
  word: string;
  nerve: string;
  action: string;
  color: string;
}

interface SearchLevel {
  id: string;
  title: string;
  targets: MuscleTarget[];
}

const LEVELS: SearchLevel[] = [
  {
    id: 'upper',
    title: 'عضلات الطرف العلوي والظهر',
    targets: [
      { word: 'BICEPS', nerve: 'Musculocutaneous nerve', action: 'Elbow flexion & Forearm supination', color: '#34d399' },
      { word: 'TRICEPS', nerve: 'Radial nerve', action: 'Elbow extension', color: '#a78bfa' },
      { word: 'DELTOID', nerve: 'Axillary nerve', action: 'Shoulder abduction (15°-90°)', color: '#38bdf8' },
      { word: 'LATS', nerve: 'Thoracodorsal nerve', action: 'Shoulder adduction & extension', color: '#fb7185' },
      { word: 'TERES', nerve: 'Axillary / Lower subscapular', action: 'External or internal shoulder rotation', color: '#fbbf24' },
      { word: 'PECMAJ', nerve: 'Medial & Lateral pectoral nerves', action: 'Horizontal adduction & flexion', color: '#22d3ee' },
    ],
  },
  {
    id: 'lower',
    title: 'عضلات الطرف السفلي والحوض',
    targets: [
      { word: 'GLUTEUS', nerve: 'Inferior & Superior gluteal nerves', action: 'Hip extension & pelvic stability', color: '#34d399' },
      { word: 'SOLEUS', nerve: 'Tibial nerve', action: 'Plantarflexion with flexed knee', color: '#fbbf24' },
      { word: 'SARTORIUS', nerve: 'Femoral nerve', action: 'FABER position of hip + knee flexion', color: '#a78bfa' },
      { word: 'QUADS', nerve: 'Femoral nerve', action: 'Primary knee extensors', color: '#38bdf8' },
      { word: 'PSOAS', nerve: 'L1-L3 ventral rami', action: 'Strongest hip flexor', color: '#fb7185' },
      { word: 'TIBIALIS', nerve: 'Deep peroneal / Tibial', action: 'Ankle dorsiflexion & inversion', color: '#22d3ee' },
    ],
  },
];

const GRID_SIZE = 10;
const DIRS: Array<[number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
  [0, -1],
  [-1, 0],
];

interface PlacedWord {
  word: string;
  cells: Array<[number, number]>;
}

function buildPuzzleGrid(targets: MuscleTarget[]): {
  grid: string[][];
  placed: PlacedWord[];
} {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const grid: string[][] = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(''));
  const placed: PlacedWord[] = [];

  const sorted = [...targets].sort((a, b) => b.word.length - a.word.length);

  for (const t of sorted) {
    let ok = false;
    for (let tries = 0; tries < 180; tries++) {
      const [dr, dc] = DIRS[Math.floor(Math.random() * DIRS.length)];
      const r0 = Math.floor(Math.random() * GRID_SIZE);
      const c0 = Math.floor(Math.random() * GRID_SIZE);
      const endR = r0 + dr * (t.word.length - 1);
      const endC = c0 + dc * (t.word.length - 1);
      if (endR < 0 || endR >= GRID_SIZE || endC < 0 || endC >= GRID_SIZE) continue;

      const coords: Array<[number, number]> = [];
      let conflict = false;
      for (let i = 0; i < t.word.length; i++) {
        const r = r0 + dr * i;
        const c = c0 + dc * i;
        if (grid[r][c] && grid[r][c] !== t.word[i]) {
          conflict = true;
          break;
        }
        coords.push([r, c]);
      }
      if (!conflict) {
        coords.forEach(([r, c], idx) => {
          grid[r][c] = t.word[idx];
        });
        placed.push({ word: t.word, cells: coords });
        ok = true;
        break;
      }
    }
    // Fallback deterministic horizontal placement if random retries missed
    if (!ok) {
      for (let r = 0; r < GRID_SIZE && !ok; r++) {
        for (let c = 0; c <= GRID_SIZE - t.word.length && !ok; c++) {
          let free = true;
          for (let i = 0; i < t.word.length; i++) {
            if (grid[r][c + i] && grid[r][c + i] !== t.word[i]) {
              free = false;
              break;
            }
          }
          if (free) {
            const coords: Array<[number, number]> = [];
            for (let i = 0; i < t.word.length; i++) {
              grid[r][c + i] = t.word[i];
              coords.push([r, c + i]);
            }
            placed.push({ word: t.word, cells: coords });
            ok = true;
          }
        }
      }
    }
  }

  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      if (!grid[r][c]) {
        grid[r][c] = letters[Math.floor(Math.random() * letters.length)];
      }
    }
  }

  return { grid, placed };
}

function getLineCells(start: [number, number], end: [number, number]): Array<[number, number]> {
  const dr = end[0] - start[0];
  const dc = end[1] - start[1];
  const absR = Math.abs(dr);
  const absC = Math.abs(dc);
  if (dr !== 0 && dc !== 0 && absR !== absC) return [];
  const steps = Math.max(absR, absC);
  const stepR = dr === 0 ? 0 : dr / absR;
  const stepC = dc === 0 ? 0 : dc / absC;
  return Array.from({ length: steps + 1 }, (_, i) => [start[0] + stepR * i, start[1] + stepC * i]);
}

export const MuscleSearchGame: React.FC<MuscleSearchGameProps> = ({
  onBack,
  onWin,
  dailyPlaysCount = 0,
  maxDailyPlays = 3,
  xpReward = 150,
}) => {
  const [phase, setPhase] = useState<'intro' | 'playing' | 'won'>('intro');
  const [levelIdx, setLevelIdx] = useState(0);
  const [board, setBoard] = useState(() => buildPuzzleGrid(LEVELS[0].targets));
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [dragStart, setDragStart] = useState<[number, number] | null>(null);
  const [dragEnd, setDragEnd] = useState<[number, number] | null>(null);
  const [tapAnchor, setTapAnchor] = useState<[number, number] | null>(null);
  const [activeInfo, setActiveInfo] = useState<MuscleTarget | null>(null);
  const [claimed, setClaimed] = useState(false);
  const isDraggingRef = useRef(false);

  const level = LEVELS[levelIdx];
  const isPractice = dailyPlaysCount >= maxDailyPlays;

  const startLevel = useCallback((idx: number) => {
    const nextIdx = idx % LEVELS.length;
    setLevelIdx(nextIdx);
    setBoard(buildPuzzleGrid(LEVELS[nextIdx].targets));
    setFoundWords([]);
    setDragStart(null);
    setDragEnd(null);
    setTapAnchor(null);
    setActiveInfo(null);
    setPhase('playing');
    playSound('game_start');
    haptic('tap');
  }, []);

  const previewKeys = useMemo(() => {
    const set = new Set<string>();
    if (!dragStart || !dragEnd) return set;
    for (const [r, c] of getLineCells(dragStart, dragEnd)) {
      set.add(`${r},${c}`);
    }
    return set;
  }, [dragStart, dragEnd]);

  const foundCellColor = useMemo(() => {
    const map: Record<string, string> = {};
    for (const word of foundWords) {
      const target = level.targets.find((t) => t.word === word);
      const pw = board.placed.find((p) => p.word === word);
      if (target && pw) {
        pw.cells.forEach(([r, c]) => {
          map[`${r},${c}`] = target.color;
        });
      }
    }
    return map;
  }, [foundWords, level.targets, board.placed]);

  const evaluateSelection = useCallback(
    (start: [number, number], end: [number, number]) => {
      const cells = getLineCells(start, end);
      if (cells.length < 2) return false;
      const str = cells.map(([r, c]) => board.grid[r][c]).join('');
      const rev = str.split('').reverse().join('');
      const match = level.targets.find((t) => !foundWords.includes(t.word) && (t.word === str || t.word === rev));
      if (!match) return false;

      const updated = [...foundWords, match.word];
      setFoundWords(updated);
      setActiveInfo(match);
      playSound('correct');
      haptic('success');

      if (updated.length === level.targets.length) {
        setPhase('won');
        if (!claimed) {
          setClaimed(true);
          onWin();
        }
      }
      return true;
    },
    [board.grid, level.targets, foundWords, claimed, onWin]
  );

  const cellFromPoint = (clientX: number, clientY: number): [number, number] | null => {
    const el = document.elementFromPoint(clientX, clientY);
    const cellEl = el?.closest('[data-ws-cell]') as HTMLElement | null;
    if (!cellEl) return null;
    const r = Number(cellEl.dataset.r);
    const c = Number(cellEl.dataset.c);
    if (Number.isNaN(r) || Number.isNaN(c)) return null;
    return [r, c];
  };

  useEffect(() => {
    const handlePointerMove = (ev: PointerEvent) => {
      if (!isDraggingRef.current || !dragStart) return;
      const cell = cellFromPoint(ev.clientX, ev.clientY);
      if (cell) setDragEnd(cell);
    };
    const handlePointerUp = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      if (dragStart && dragEnd) {
        if (dragStart[0] === dragEnd[0] && dragStart[1] === dragEnd[1]) {
          // Single tap: support 2-tap start -> end selection for accessibility
          if (tapAnchor) {
            evaluateSelection(tapAnchor, dragEnd);
            setTapAnchor(null);
          } else {
            setTapAnchor(dragEnd);
            playSound('tap');
          }
        } else {
          evaluateSelection(dragStart, dragEnd);
          setTapAnchor(null);
        }
      }
      setDragStart(null);
      setDragEnd(null);
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [dragStart, dragEnd, tapAnchor, evaluateSelection]);

  if (phase === 'intro') {
    return (
      <GameIntroScreen
        accent="green"
        character="muscle"
        art={<WordSearchArt />}
        title="بحث العضلات (Muscle Search)"
        titleEn="ANATOMY WORD SEARCH"
        subtitle="اسحب على شبكة الحروف بالطول أو العرض أو بالورب عشان تجمّع أسامي العضلات وتكتشف وظيفتها وعصبها!"
        rules={[
          'اضغط واسحب صباعك/الماوس على حروف العضلة (أو اضغط أول حرف وبعده آخر حرف).',
          'الكلمات ممكن تكون أفقية، رأسية، أو مائلة Diagonal.',
          'كل عضلة تلاقيها هتفتحلك بطاقة العصب المغذي والأداء الحركي بتاعها.',
        ]}
        xpLabel={`+${xpReward} XP`}
        dailyPlaysCount={dailyPlaysCount}
        maxDailyPlays={maxDailyPlays}
        onStart={() => startLevel(0)}
        onBack={onBack}
        startLabel="ابدأ البحث"
      />
    );
  }

  if (phase === 'won') {
    return (
      <GameResultScreen
        status="won"
        accent="green"
        character="muscle"
        tier="major"
        isPractice={isPractice}
        title="جمعت كل العضلات! 💪"
        subtitle={`أنهيت تحدي ${level.title} بنجاح!`}
        xp={isPractice ? 0 : xpReward}
        stats={[{ label: 'العضلات المكتشفة', value: `${level.targets.length}/${level.targets.length}` }]}
        onReplay={() => startLevel(levelIdx + 1)}
        replayLabel="المستوى اللي بعده"
        onBack={onBack}
        backLabel="رجوع للألعاب"
      />
    );
  }

  return (
    <div data-accent="green" className="lp-rise rounded-3xl border border-white/[0.08] bg-[#111113] p-4 sm:p-6 space-y-4 text-start">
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
            {foundWords.length}/{level.targets.length} عضلات
          </span>
          <AttemptPips used={dailyPlaysCount} max={maxDailyPlays} />
        </div>
      </div>

      {isPractice && <PracticeModeBanner />}

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-black text-white">{level.title}</h3>
        <button
          type="button"
          onClick={() => startLevel(levelIdx)}
          className="text-[11px] font-black text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3 h-3" />
          <span>تغيير الشبكة</span>
        </button>
      </div>

      {/* Swipeable Letter Grid */}
      <div className="flex justify-center touch-none select-none" dir="ltr">
        <div
          className="grid grid-cols-10 gap-1 p-2.5 rounded-2xl bg-[#09090b] border border-emerald-500/25 shadow-[0_0_25px_rgba(16,185,129,0.08)]"
        >
          {board.grid.map((row, r) =>
            row.map((ch, c) => {
              const k = `${r},${c}`;
              const color = foundCellColor[k];
              const isPrev = previewKeys.has(k);
              const isTapStart = tapAnchor && tapAnchor[0] === r && tapAnchor[1] === c;
              return (
                <div
                  key={k}
                  data-ws-cell="1"
                  data-r={r}
                  data-c={c}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    isDraggingRef.current = true;
                    setDragStart([r, c]);
                    setDragEnd([r, c]);
                  }}
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center font-black text-xs sm:text-sm transition-all cursor-pointer select-none ${
                    isPrev || isTapStart
                      ? 'bg-emerald-400 text-black border-white scale-105'
                      : color
                        ? 'text-white border-white/50 shadow-sm'
                        : 'bg-[#17171a] border-white/[0.07] text-zinc-200 hover:border-white/25'
                  }`}
                  style={
                    !isPrev && !isTapStart && color
                      ? { backgroundColor: `${color}3d`, borderColor: color }
                      : undefined
                  }
                >
                  {ch}
                </div>
              );
            })
          )}
        </div>
      </div>

      {activeInfo && (
        <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-3 flex items-start gap-2.5 text-xs">
          <Sparkles className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="font-black text-emerald-200" dir="ltr">
              {activeInfo.word} · <span className="text-zinc-300">{activeInfo.nerve}</span>
            </p>
            <p className="text-[11px] font-bold text-zinc-300 mt-0.5" dir="ltr">
              {activeInfo.action}
            </p>
          </div>
        </div>
      )}

      {/* Checklist */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" dir="ltr">
        {level.targets.map((t) => {
          const found = foundWords.includes(t.word);
          return (
            <button
              key={t.word}
              type="button"
              onClick={() => found && setActiveInfo(t)}
              className={`px-3 py-2 rounded-xl border text-xs font-black flex items-center justify-between gap-2 transition-all ${
                found
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 cursor-pointer'
                  : 'bg-[#17171a] border-white/10 text-zinc-300 cursor-default'
              }`}
            >
              <span>{t.word}</span>
              {found ? (
                <Check className="w-3.5 h-3.5 text-emerald-300" />
              ) : (
                <span className="w-2.5 h-2.5 rounded-full border border-zinc-600" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default MuscleSearchGame;
