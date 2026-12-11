import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flower2,
  KeyRound,
  Lightbulb,
  Lock,
  RotateCcw,
  Sparkles,
  Star,
  Undo2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  findTileCoords,
  getPortalTwin,
  isAdjacent,
  sameCoord,
  solveOptimalPath,
} from '../game/levels';
import { soundEngine } from '../game/audio';
import { Coord, LevelDef } from '../game/types';

interface MinigameBoardProps {
  level: LevelDef;
  muted: boolean;
  hasNextStage: boolean;
  onToggleMute: () => void;
  onBackToHub: () => void;
  onCompleteStage: (result: {
    levelId: string;
    steps: number;
    stars: number;
    shardsEarned: number;
    wispsCollected: number;
    totalWisps: number;
  }) => void;
  onNextStage: () => void;
}

export const MinigameBoard: React.FC<MinigameBoardProps> = ({
  level,
  muted,
  hasNextStage,
  onToggleMute,
  onBackToHub,
  onCompleteStage,
  onNextStage,
}) => {
  const startCoord = useMemo(
    () => findTileCoords(level.grid, 'start')[0] ?? { r: 0, c: 0 },
    [level]
  );

  const totalLotuses = useMemo(
    () => findTileCoords(level.grid, 'lotus').length,
    [level]
  );
  const totalWisps = useMemo(
    () => findTileCoords(level.grid, 'wisp').length,
    [level]
  );

  const [path, setPath] = useState<Coord[]>([startCoord]);
  const [hintCoords, setHintCoords] = useState<Coord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>(level.subtitle);
  const [victoryInfo, setVictoryInfo] = useState<{
    steps: number;
    stars: number;
    shardsEarned: number;
    wispsCollected: number;
  } | null>(null);

  const isDraggingRef = useRef(false);
  const completedEmittedRef = useRef(false);

  // Reset board when level changes
  useEffect(() => {
    setPath([startCoord]);
    setHintCoords([]);
    setStatusMessage(level.subtitle);
    setVictoryInfo(null);
    completedEmittedRef.current = false;
  }, [level, startCoord]);

  // Derived board state from current path
  const {
    visitedKeys,
    lotusesLit,
    wispsCollected,
    switchActive,
    effectiveSteps,
  } = useMemo(() => {
    const keys = new Set<string>();
    let lotuses = 0;
    let wisps = 0;
    let sw = false;
    let steps = 0;

    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      keys.add(`${p.r},${p.c}`);
      const tile = level.grid[p.r][p.c];
      if (tile === 'lotus') lotuses++;
      if (tile === 'wisp') wisps++;
      if (tile === 'switch') sw = true;
      if (i > 0) {
        // Count portal warp as part of the step that entered the portal
        const prev = path[i - 1];
        if (isAdjacent(prev, p)) {
          steps++;
        }
      }
    }

    return {
      visitedKeys: keys,
      lotusesLit: lotuses,
      wispsCollected: wisps,
      switchActive: sw,
      effectiveSteps: steps,
    };
  }, [path, level]);

  const head = path[path.length - 1];
  const pavilionUnlocked = lotusesLit >= totalLotuses;

  const triggerVictory = useCallback(
    (finalPath: Coord[], finalSteps: number, finalWisps: number) => {
      if (completedEmittedRef.current) return;
      completedEmittedRef.current = true;
      soundEngine.playVictory();

      let stars = 1;
      if (finalWisps >= totalWisps) stars++;
      if (finalWisps >= totalWisps && finalSteps <= level.parSteps + 1) stars++;
      if (totalWisps === 0 && finalSteps <= level.parSteps + 1) stars = 3;

      const shardsEarned = 40 + stars * 20 + finalWisps * 15;
      setVictoryInfo({
        steps: finalSteps,
        stars,
        shardsEarned,
        wispsCollected: finalWisps,
      });

      onCompleteStage({
        levelId: level.id,
        steps: finalSteps,
        stars,
        shardsEarned,
        wispsCollected: finalWisps,
        totalWisps,
      });
    },
    [level.id, level.parSteps, onCompleteStage, totalWisps]
  );

  const stepToCoord = useCallback(
    (target: Coord) => {
      if (victoryInfo) return;

      const targetKey = `${target.r},${target.c}`;
      const currentHead = path[path.length - 1];

      // Check if user clicked an earlier point on the path -> backtrack cleanly
      const existingIdx = path.findIndex((p) => sameCoord(p, target));
      if (existingIdx !== -1 && existingIdx < path.length - 1) {
        // If backtracking onto a portal exit, pop past its entry too
        let cutIdx = existingIdx;
        const cutTile = level.grid[path[cutIdx].r][path[cutIdx].c];
        if (
          (cutTile === 'portalA' || cutTile === 'portalB') &&
          cutIdx > 0 &&
          !isAdjacent(path[cutIdx - 1], path[cutIdx])
        ) {
          cutIdx = cutIdx - 1;
        }
        setPath(path.slice(0, cutIdx + 1));
        setHintCoords([]);
        soundEngine.playBacktrack();
        return;
      }

      if (!isAdjacent(currentHead, target)) return;
      if (visitedKeys.has(targetKey)) return;

      const tile = level.grid[target.r][target.c];

      if (tile === 'obstacle') {
        soundEngine.playBlocked();
        setStatusMessage('Shadow Briars block this stepping stone.');
        return;
      }

      if (tile === 'gate' && !switchActive) {
        soundEngine.playBlocked();
        setStatusMessage('Crystal Gate is sealed — awaken the Sun-Dial Switch first.');
        return;
      }

      if (tile === 'goal' && !pavilionUnlocked) {
        soundEngine.playBlocked();
        setStatusMessage(
          `Bloom all ${totalLotuses} Lotus stones (${lotusesLit}/${totalLotuses}) to open the Pavilion.`
        );
        return;
      }

      // Check portal warp
      const twin = getPortalTwin(level.grid, target);
      if (twin) {
        const twinKey = `${twin.r},${twin.c}`;
        if (visitedKeys.has(twinKey)) {
          soundEngine.playBlocked();
          setStatusMessage('The twin Moonwell is already part of your light path.');
          return;
        }
        const nextPath = [...path, target, twin];
        setPath(nextPath);
        setHintCoords([]);
        soundEngine.playPortal();
        setStatusMessage('Warped across the twin Moonwell.');
        return;
      }

      const nextPath = [...path, target];
      setPath(nextPath);
      setHintCoords([]);

      if (tile === 'wisp') {
        soundEngine.playWisp();
        setStatusMessage('Starlight Wisp gathered.');
      } else if (tile === 'lotus') {
        soundEngine.playLotus();
        const newLit = lotusesLit + 1;
        setStatusMessage(
          newLit >= totalLotuses
            ? 'All Lotuses bloomed — the Crystal Pavilion awaits.'
            : `Lotus bloomed (${newLit}/${totalLotuses}).`
        );
      } else if (tile === 'switch') {
        soundEngine.playSwitch();
        setStatusMessage('Sun-Dial awakened — Crystal Gates are now open.');
      } else if (tile === 'goal') {
        const nextSteps = effectiveSteps + 1;
        const nextWisps = wispsCollected;
        triggerVictory(nextPath, nextSteps, nextWisps);
      } else {
        soundEngine.playStep(nextPath.length);
      }
    },
    [
      victoryInfo,
      path,
      level.grid,
      visitedKeys,
      switchActive,
      pavilionUnlocked,
      totalLotuses,
      lotusesLit,
      effectiveSteps,
      wispsCollected,
      triggerVictory,
    ]
  );

  const handleUndo = useCallback(() => {
    if (victoryInfo || path.length <= 1) return;
    const last = path[path.length - 1];
    const prev = path[path.length - 2];
    const popCount = !isAdjacent(prev, last) && path.length >= 3 ? 2 : 1;
    setPath(path.slice(0, path.length - popCount));
    setHintCoords([]);
    soundEngine.playBacktrack();
  }, [path, victoryInfo]);

  const handleReset = useCallback(() => {
    setPath([startCoord]);
    setHintCoords([]);
    setVictoryInfo(null);
    completedEmittedRef.current = false;
    setStatusMessage(level.subtitle);
    soundEngine.playBacktrack();
  }, [startCoord, level.subtitle]);

  const handleHint = useCallback(() => {
    if (victoryInfo) return;
    const sol = solveOptimalPath(level, path);
    if (sol && sol.length > path.length) {
      const nextPreview = sol.slice(path.length, path.length + 3);
      setHintCoords(nextPreview);
      soundEngine.playWisp();
      setStatusMessage('Follow the golden starlight rings.');
    } else {
      soundEngine.playBlocked();
      setStatusMessage('Dead end — use Undo or Reset to gather all Lotuses and Wisps.');
    }
  }, [level, path, victoryInfo]);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (victoryInfo) return;
      const key = e.key.toLowerCase();
      if (key === 'arrowup' || key === 'w') {
        e.preventDefault();
        if (head.r > 0) stepToCoord({ r: head.r - 1, c: head.c });
      } else if (key === 'arrowdown' || key === 's') {
        e.preventDefault();
        if (head.r < level.rows - 1) stepToCoord({ r: head.r + 1, c: head.c });
      } else if (key === 'arrowleft' || key === 'a') {
        e.preventDefault();
        if (head.c > 0) stepToCoord({ r: head.r, c: head.c - 1 });
      } else if (key === 'arrowright' || key === 'd') {
        e.preventDefault();
        if (head.c < level.cols - 1) stepToCoord({ r: head.r, c: head.c + 1 });
      } else if (key === 'z' || key === 'backspace') {
        e.preventDefault();
        handleUndo();
      } else if (key === 'r') {
        e.preventDefault();
        handleReset();
      } else if (key === 'h') {
        e.preventDefault();
        handleHint();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [head, level.rows, level.cols, stepToCoord, handleUndo, handleReset, handleHint, victoryInfo]);

  // Stop pointer drag globally on pointerup
  useEffect(() => {
    const stopDrag = () => {
      isDraggingRef.current = false;
    };
    window.addEventListener('pointerup', stopDrag);
    window.addEventListener('pointercancel', stopDrag);
    return () => {
      window.removeEventListener('pointerup', stopDrag);
      window.removeEventListener('pointercancel', stopDrag);
    };
  }, []);

  // Touch drag support across cells via elementFromPoint
  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || victoryInfo) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const tileEl = el?.closest('[data-tile-coord]') as HTMLElement | null;
    if (!tileEl) return;
    const raw = tileEl.dataset.tileCoord;
    if (!raw) return;
    const [rStr, cStr] = raw.split(',');
    const r = Number(rStr);
    const c = Number(cStr);
    if (!Number.isNaN(r) && !Number.isNaN(c)) {
      stepToCoord({ r, c });
    }
  };

  // Build SVG path segments for light ribbon
  const svgSegments = useMemo(() => {
    const segs: Array<{
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      isPortalJump: boolean;
    }> = [];
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1];
      const b = path[i];
      segs.push({
        x1: ((a.c + 0.5) / level.cols) * 100,
        y1: ((a.r + 0.5) / level.rows) * 100,
        x2: ((b.c + 0.5) / level.cols) * 100,
        y2: ((b.r + 0.5) / level.rows) * 100,
        isPortalJump: !isAdjacent(a, b),
      });
    }
    return segs;
  }, [path, level.cols, level.rows]);

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#05111b] text-slate-100">
      {/* Responsive lightboundpath-bg backdrop:
          - Phone (< sm): centered, full height, trims sides slightly (object-cover object-center)
          - Tablet (sm .. < lg): full size (object-cover object-center)
          - PC (lg+): blurred full-size underlayer + crisp centered lightboundpath-bg */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden bg-[#061527] select-none"
      >
        <img
          src="/assets/images/lightboundpath-bg.webp"
          alt=""
          referrerPolicy="no-referrer"
          className="hidden lg:block absolute inset-0 h-full w-full scale-110 object-cover object-center opacity-65 blur-xl brightness-75"
        />
        <img
          src="/assets/images/lightboundpath-bg.webp"
          alt="Lightbound Path sanctuary"
          referrerPolicy="no-referrer"
          className="relative h-full w-full object-cover object-center lg:w-auto lg:max-w-full lg:object-contain lg:shadow-[0_0_60px_rgba(4,16,32,0.75)]"
        />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#04101a]/45 via-[#04101a]/15 to-[#030b12]/45"
      />

      {/* Top HUD Bar */}
      <header className="relative z-10 flex shrink-0 items-center justify-between gap-4 border-b border-teal-200/15 bg-[#071622]/65 px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={onBackToHub}
            className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-teal-200/15 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-teal-300/40 hover:bg-slate-800/80 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-teal-300"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>

          <div className="min-w-0">
            <h1 className="truncate font-[family-name:var(--font-display)] text-sm font-semibold tracking-wide text-teal-50 sm:text-lg">
              {level.isEndless ? level.name : `Stage ${level.number} · ${level.name}`}
            </h1>
            <p className="hidden truncate text-xs text-slate-400 sm:block">
              {statusMessage}
            </p>
          </div>
        </div>

        {/* Unboxed tabular stats & utility actions */}
        <div className="flex shrink-0 items-center gap-4 sm:gap-6">
          <div className="hidden items-center gap-3 text-xs text-slate-300 md:flex font-[family-name:var(--font-mono)] tabular-nums">
            <span>
              Steps <strong className="text-teal-200">{effectiveSteps}</strong>/{level.parSteps}
            </span>
            {totalLotuses > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>
                  Lotuses <strong className="text-emerald-300">{lotusesLit}</strong>/{totalLotuses}
                </span>
              </>
            )}
            {totalWisps > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <span>
                  Wisps <strong className="text-amber-300">{wispsCollected}</strong>/{totalWisps}
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-teal-200/15 bg-slate-900/70 text-slate-200 transition-colors hover:border-teal-300/40 hover:text-teal-200 focus-visible:outline-2 focus-visible:outline-teal-300"
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Mobile / Portrait Compact Stats Line */}
      <div className="relative z-10 flex shrink-0 items-center justify-between border-b border-teal-200/10 bg-[#06131d]/70 px-4 py-2 text-xs text-slate-300 md:hidden">
        <span className="truncate pr-3 text-slate-300">{statusMessage}</span>
        <span className="shrink-0 font-[family-name:var(--font-mono)] tabular-nums text-teal-200">
          {effectiveSteps}/{level.parSteps}
          {totalLotuses > 0 ? ` · L ${lotusesLit}/${totalLotuses}` : ''}
          {totalWisps > 0 ? ` · W ${wispsCollected}/${totalWisps}` : ''}
        </span>
      </div>

      {/* Main Board Area */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-4 px-4 py-4 sm:gap-5 sm:px-6">
        {/* Lagoon Grid Container */}
        <div
          className="relative aspect-square w-full max-w-[min(86vw,56dvh)] sm:max-w-[min(78vw,58dvh)] lg:max-w-[min(56vw,60dvh)] rounded-2xl border border-teal-300/20 bg-[#081c2c]/85 p-3 shadow-2xl shadow-black/60 backdrop-blur-md sm:p-4"
          onPointerMove={handleGridPointerMove}
          style={{ touchAction: 'none' }}
        >
          {/* Inner relative canvas for SVG path + CSS Grid */}
          <div className="relative h-full w-full">
            {/* SVG Luminous Light Ribbon */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 z-10 h-full w-full"
              aria-hidden="true"
            >
              <defs>
                <filter id="light-glow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="1.4" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
              {svgSegments.map((seg, idx) => (
                <line
                  key={idx}
                  x1={seg.x1}
                  y1={seg.y1}
                  x2={seg.x2}
                  y2={seg.y2}
                  stroke={seg.isPortalJump ? '#c084fc' : '#5eead4'}
                  strokeWidth={seg.isPortalJump ? '1.3' : '2.2'}
                  strokeLinecap="round"
                  strokeDasharray={seg.isPortalJump ? '2.2 2.2' : undefined}
                  opacity={seg.isPortalJump ? 0.78 : 0.92}
                  filter="url(#light-glow)"
                />
              ))}
            </svg>

            {/* Stepping Stones Grid */}
            <div
              className="relative z-20 grid h-full w-full gap-1.5 sm:gap-2"
              style={{
                gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${level.rows}, minmax(0, 1fr))`,
              }}
            >
              {level.grid.map((row, r) =>
                row.map((tile, c) => {
                  const key = `${r},${c}`;
                  const coord = { r, c };
                  const isVisited = visitedKeys.has(key);
                  const isHead = sameCoord(head, coord);
                  const isHint = hintCoords.some((h) => sameCoord(h, coord));
                  const canStep =
                    !victoryInfo &&
                    isAdjacent(head, coord) &&
                    !isVisited &&
                    tile !== 'obstacle' &&
                    !(tile === 'gate' && !switchActive) &&
                    !(tile === 'goal' && !pavilionUnlocked);

                  const isBacktrackTarget =
                    !victoryInfo && isVisited && !isHead;

                  // Base visual styling per tile state
                  let cellClass =
                    'relative flex items-center justify-center rounded-xl border transition-transform duration-150 select-none focus-visible:outline-2 focus-visible:outline-amber-300 ';

                  if (tile === 'obstacle') {
                    cellClass +=
                      'border-slate-800/80 bg-[#040c14]/90 text-slate-700 cursor-not-allowed';
                  } else if (isHead) {
                    cellClass +=
                      'border-teal-200 bg-teal-400/30 text-white shadow-[0_0_18px_rgba(94,234,212,0.55)] scale-[1.03] cursor-pointer';
                  } else if (isVisited) {
                    cellClass +=
                      'border-teal-300/60 bg-teal-500/20 text-teal-100 cursor-pointer hover:bg-teal-500/30';
                  } else if (canStep) {
                    cellClass +=
                      'border-teal-300/45 bg-[#102d44]/90 text-slate-100 cursor-pointer hover:border-teal-200 hover:bg-[#153c59] hover:scale-[1.03]';
                  } else {
                    cellClass +=
                      'border-slate-600/30 bg-[#0b2134]/85 text-slate-300 cursor-default';
                  }

                  return (
                    <button
                      key={key}
                      type="button"
                      data-tile-coord={key}
                      aria-label={`Row ${r + 1} Column ${c + 1}: ${tile}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        if (victoryInfo) return;
                        if (canStep || isBacktrackTarget) {
                          isDraggingRef.current = true;
                          stepToCoord(coord);
                        } else if (!sameCoord(head, coord)) {
                          stepToCoord(coord);
                        }
                      }}
                      className={cellClass}
                    >
                      {/* Hint Golden Guiding Ring */}
                      {isHint && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-1 rounded-lg border-2 border-amber-300/90 shadow-[0_0_12px_rgba(252,211,77,0.6)]"
                        />
                      )}

                      {/* Tile Glyphs */}
                      {tile === 'obstacle' && (
                        <span className="text-xs font-semibold tracking-tight text-slate-700" aria-hidden="true">
                          ✕
                        </span>
                      )}

                      {tile === 'start' && (
                        <div className="flex flex-col items-center">
                          <Sparkles className="h-5 w-5 text-teal-200 sm:h-6 sm:w-6" />
                          <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-teal-200/90">
                            Start
                          </span>
                        </div>
                      )}

                      {tile === 'goal' && (
                        <div className="flex flex-col items-center">
                          <svg
                            viewBox="0 0 24 24"
                            className={`h-6 w-6 sm:h-7 sm:w-7 ${
                              pavilionUnlocked ? 'text-amber-300' : 'text-slate-400'
                            }`}
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                          >
                            <path d="M4 10c0-4 3.5-7 8-7s8 3 8 7" />
                            <path d="M12 1v2" />
                            <path d="M3 10h18" />
                            <path d="M6 10v9M10 10v9M14 10v9M18 10v9" />
                            <path d="M2 19h20" />
                          </svg>
                          <span
                            className={`mt-0.5 text-[9px] font-semibold uppercase tracking-wider ${
                              pavilionUnlocked ? 'text-amber-200' : 'text-slate-400'
                            }`}
                          >
                            {pavilionUnlocked ? 'Goal' : 'Locked'}
                          </span>
                        </div>
                      )}

                      {tile === 'wisp' && (
                        <div className="flex flex-col items-center">
                          <Star
                            className={`h-5 w-5 sm:h-6 sm:w-6 ${
                              isVisited
                                ? 'fill-amber-300 text-amber-200'
                                : 'fill-amber-300/30 text-amber-300'
                            }`}
                          />
                        </div>
                      )}

                      {tile === 'lotus' && (
                        <div className="flex flex-col items-center">
                          <Flower2
                            className={`h-5 w-5 sm:h-6 sm:w-6 ${
                              isVisited ? 'text-emerald-300' : 'text-teal-300'
                            }`}
                          />
                          <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-emerald-200/80">
                            Lotus
                          </span>
                        </div>
                      )}

                      {(tile === 'portalA' || tile === 'portalB') && (
                        <div className="flex flex-col items-center">
                          <div
                            className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-xs font-bold sm:h-7 sm:w-7 ${
                              tile === 'portalA'
                                ? 'border-purple-300 bg-purple-500/20 text-purple-200'
                                : 'border-sky-300 bg-sky-500/20 text-sky-200'
                            }`}
                          >
                            {tile === 'portalA' ? 'I' : 'II'}
                          </div>
                        </div>
                      )}

                      {tile === 'switch' && (
                        <div className="flex flex-col items-center">
                          <KeyRound
                            className={`h-5 w-5 sm:h-6 sm:w-6 ${
                              switchActive ? 'text-amber-300' : 'text-amber-200/80'
                            }`}
                          />
                          <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-amber-200/80">
                            Switch
                          </span>
                        </div>
                      )}

                      {tile === 'gate' && (
                        <div className="flex flex-col items-center">
                          {switchActive ? (
                            <Unlock className="h-5 w-5 text-teal-200 sm:h-6 sm:w-6" />
                          ) : (
                            <Lock className="h-5 w-5 text-rose-300/90 sm:h-6 sm:w-6" />
                          )}
                          <span
                            className={`mt-0.5 text-[8px] font-semibold uppercase tracking-wider ${
                              switchActive ? 'text-teal-200' : 'text-rose-200/90'
                            }`}
                          >
                            {switchActive ? 'Open' : 'Gate'}
                          </span>
                        </div>
                      )}

                      {/* Active Path Head Dot */}
                      {isHead && tile === 'empty' && (
                        <span
                          aria-hidden="true"
                          className="h-3.5 w-3.5 rounded-full bg-teal-200 shadow-[0_0_10px_#99f6e4]"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Action Controls Bar */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleUndo}
            disabled={path.length <= 1 || Boolean(victoryInfo)}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-teal-200/15 bg-slate-900/80 px-4 text-xs font-medium text-slate-200 transition-colors hover:border-teal-300/40 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-300"
          >
            <Undo2 className="h-4 w-4" />
            <span>Undo</span>
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-teal-200/15 bg-slate-900/80 px-4 text-xs font-medium text-slate-200 transition-colors hover:border-teal-300/40 hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-teal-300"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={handleHint}
            disabled={Boolean(victoryInfo)}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-amber-300/35 bg-amber-500/15 px-4 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Lightbulb className="h-4 w-4 text-amber-300" />
            <span>Hint</span>
          </button>
        </div>

        <p className="hidden text-center text-xs text-slate-400 sm:block">
          Click or drag adjacent stones to weave light · Click any lit stone to backtrack · Arrow keys or Z / R supported
        </p>
      </main>

      {/* Victory Overlay Modal */}
      {victoryInfo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="victory-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-2xl border border-teal-300/30 bg-[#081b2a] p-6 text-center shadow-2xl sm:p-8">
            <div className="mx-auto mb-3 flex items-center justify-center gap-2">
              {[1, 2, 3].map((n) => (
                <Star
                  key={n}
                  className={`h-8 w-8 ${
                    n <= victoryInfo.stars
                      ? 'fill-amber-300 text-amber-200 drop-shadow-[0_0_8px_rgba(252,211,77,0.6)]'
                      : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            <h2
              id="victory-title"
              className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-wide text-teal-50"
            >
              Path Illuminated
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              {level.isEndless ? level.name : `Stage ${level.number} · ${level.name}`}
            </p>

            <div className="my-6 flex items-center justify-center gap-4 border-y border-teal-200/10 py-4 text-sm font-[family-name:var(--font-mono)] tabular-nums">
              <div>
                <div className="text-xs text-slate-400">Steps</div>
                <div className="mt-0.5 text-base font-semibold text-teal-200">
                  {victoryInfo.steps} / {level.parSteps}
                </div>
              </div>
              <span aria-hidden="true" className="text-slate-700">
                |
              </span>
              <div>
                <div className="text-xs text-slate-400">Wisps</div>
                <div className="mt-0.5 text-base font-semibold text-amber-200">
                  {victoryInfo.wispsCollected} / {totalWisps}
                </div>
              </div>
              <span aria-hidden="true" className="text-slate-700">
                |
              </span>
              <div>
                <div className="text-xs text-slate-400">Shards</div>
                <div className="mt-0.5 text-base font-semibold text-emerald-300">
                  +{victoryInfo.shardsEarned}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex h-11 items-center justify-center rounded-lg border border-teal-200/20 bg-slate-900 px-5 text-sm font-medium text-slate-200 transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                Play Again
              </button>

              {hasNextStage || level.isEndless ? (
                <button
                  type="button"
                  onClick={onNextStage}
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-teal-400 px-6 text-sm font-semibold text-slate-950 transition-colors hover:bg-teal-300 whitespace-nowrap shrink-0"
                >
                  {level.isEndless ? 'New Sanctuary' : 'Next Path'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBackToHub}
                  className="inline-flex h-11 items-center justify-center rounded-lg bg-teal-400 px-6 text-sm font-semibold text-slate-950 transition-colors hover:bg-teal-300 whitespace-nowrap shrink-0"
                >
                  Return to Hub
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
