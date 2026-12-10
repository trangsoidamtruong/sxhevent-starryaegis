import { useCallback, useEffect, useMemo, useState } from 'react';
import { EventTaskDef, EventTasksModal } from './components/EventTasksModal';
import { MinigameBoard } from './components/MinigameBoard';
import { WareItem, WorldlyWaresModal } from './components/WorldlyWaresModal';
import { soundEngine } from './game/audio';
import { CAMPAIGN_LEVELS } from './game/levels';
import { AppView, LevelDef, PlayerProgress } from './game/types';

const STORAGE_KEY = 'lightbound_path_progress_v1';

const DEFAULT_PROGRESS: PlayerProgress = {
  shards: 0,
  stages: {},
  endlessCleared: 0,
  unlockedWares: [],
  claimedTasks: [],
  muted: false,
};

function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    return {
      shards: typeof parsed.shards === 'number' ? parsed.shards : 0,
      stages: parsed.stages && typeof parsed.stages === 'object' ? parsed.stages : {},
      endlessCleared: typeof parsed.endlessCleared === 'number' ? parsed.endlessCleared : 0,
      unlockedWares: Array.isArray(parsed.unlockedWares) ? parsed.unlockedWares : [],
      claimedTasks: Array.isArray(parsed.claimedTasks) ? parsed.claimedTasks : [],
      muted: Boolean(parsed.muted),
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export default function App() {
  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);
  const [view, setView] = useState<AppView>('TITLE_MENU');
  const [waresOpen, setWaresOpen] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [activeStageIndex, setActiveStageIndex] = useState<number>(0);
  const [bgError, setBgError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [btnError, setBtnError] = useState(false);
  const [waresError, setWaresError] = useState(false);
  const [tasksError, setTasksError] = useState(false);

  // Sync mute state & persist progress
  useEffect(() => {
    soundEngine.setMuted(progress.muted);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  // Determine next uncompleted stage for quick launch
  const nextUncompletedIndex = useMemo(() => {
    const idx = CAMPAIGN_LEVELS.findIndex((lvl) => !progress.stages[lvl.id]?.completed);
    return idx === -1 ? 0 : idx;
  }, [progress.stages]);

  const currentLevel: LevelDef = CAMPAIGN_LEVELS[activeStageIndex];

  const handleToggleMute = useCallback(() => {
    setProgress((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  const handleEnterLightboundPath = useCallback(() => {
    soundEngine.playLotus();
    setActiveStageIndex(nextUncompletedIndex);
    setView('PLAYING');
  }, [nextUncompletedIndex]);

  const handleRedeemWare = useCallback((item: WareItem) => {
    setProgress((prev) => {
      if (prev.unlockedWares.includes(item.id) || prev.shards < item.cost) {
        return prev;
      }
      soundEngine.playSwitch();
      return {
        ...prev,
        shards: prev.shards - item.cost,
        unlockedWares: [...prev.unlockedWares, item.id],
      };
    });
  }, []);

  const handleClaimTask = useCallback((task: EventTaskDef) => {
    setProgress((prev) => {
      if (prev.claimedTasks.includes(task.id)) return prev;
      const { current, target } = task.getProgress(prev);
      if (current < target) return prev;
      soundEngine.playVictory();
      return {
        ...prev,
        shards: prev.shards + task.reward,
        claimedTasks: [...prev.claimedTasks, task.id],
      };
    });
  }, []);

  const handleCompleteStage = useCallback(
    (result: {
      levelId: string;
      steps: number;
      stars: number;
      shardsEarned: number;
    }) => {
      setProgress((prev) => {
        const existing = prev.stages[result.levelId];
        const prevStars = existing?.stars ?? 0;
        const prevBest = existing?.bestSteps ?? null;

        return {
          ...prev,
          shards: prev.shards + result.shardsEarned,
          stages: {
            ...prev.stages,
            [result.levelId]: {
              completed: true,
              stars: Math.max(prevStars, result.stars),
              bestSteps:
                prevBest === null ? result.steps : Math.min(prevBest, result.steps),
            },
          },
        };
      });
    },
    []
  );

  const handleNextStage = useCallback(() => {
    if (activeStageIndex < CAMPAIGN_LEVELS.length - 1) {
      setActiveStageIndex((i) => i + 1);
    } else {
      setView('TITLE_MENU');
    }
  }, [activeStageIndex]);

  if (view === 'PLAYING') {
    return (
      <MinigameBoard
        level={currentLevel}
        muted={progress.muted}
        hasNextStage={activeStageIndex < CAMPAIGN_LEVELS.length - 1}
        onToggleMute={handleToggleMute}
        onBackToHub={() => {
          setView('TITLE_MENU');
        }}
        onCompleteStage={handleCompleteStage}
        onNextStage={handleNextStage}
      />
    );
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#051019] text-slate-100 select-none">
      {/* Full-bleed Background Artwork (cropped & positioned cleanly on tablet & desktop) */}
      {!bgError ? (
        <img
          src="/assets/images/mainbg1.webp"
          alt="Lightbound Path sanctuary background"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="bg-main-art pointer-events-none absolute inset-0 h-full w-full"
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#081d2c] via-[#0c2d3d] to-[#040d16]"
        />
      )}

      {/* Lightbound Path artwork sits directly over full-clarity background */}

      {/* Top-Left Starry Aegis Logo (phone, tablet, and laptop/PC) */}
      <header className="pointer-events-none absolute left-4 top-4 z-20 sm:left-6 sm:top-6 lg:left-8 lg:top-7">
        {!logoError ? (
          <img
            src="/assets/images/starry-aegis-logo.webp"
            alt="Starry Aegis"
            referrerPolicy="no-referrer"
            onError={() => setLogoError(true)}
            className="h-auto w-[170px] drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)] sm:w-[225px] md:w-[255px] lg:w-[250px] xl:w-[280px]"
          />
        ) : (
          <span className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-wide text-teal-100 drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)] sm:text-3xl">
            Starry Aegis
          </span>
        )}
      </header>

      {/* Bottom Navigation: Worldly Wares (left), Lightbound Path (center), Event Tasks (right) */}
      <nav
        aria-label="Minigame entry"
        className="absolute inset-x-0 bottom-6 z-20 flex flex-col items-center px-3 sm:bottom-8 md:bottom-10 lg:inset-x-auto lg:right-10 lg:bottom-8 lg:items-end lg:px-0"
      >
        <div className="flex items-end justify-center gap-2.5 sm:gap-6 md:gap-8 lg:gap-4">
          {/* Left Button: Worldly Wares */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playStep(2);
              setWaresOpen(true);
            }}
            aria-label="Open Worldly Wares"
            className="mb-2 flex shrink-0 flex-col items-center rounded-2xl transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-teal-300 sm:mb-3 lg:mb-1"
          >
            {!waresError ? (
              <img
                src="/assets/images/worldlywares.webp"
                alt="Worldly Wares"
                referrerPolicy="no-referrer"
                onError={() => setWaresError(true)}
                className="h-auto w-[88px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] sm:w-[116px] md:w-[132px] lg:w-[90px] xl:w-[98px]"
              />
            ) : (
              <div className="flex h-20 w-24 items-center justify-center rounded-xl border border-teal-300/50 bg-[#0d2d42]/90 px-2 text-center font-[family-name:var(--font-display)] text-xs font-semibold text-teal-100 shadow-lg">
                Worldly Wares
              </div>
            )}
          </button>

          {/* Center Main Button: Lightbound Path */}
          <button
            type="button"
            onClick={handleEnterLightboundPath}
            aria-label="Play Lightbound Path minigame"
            className="flex shrink-0 flex-col items-center rounded-2xl transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-teal-300"
          >
            {!btnError ? (
              <img
                src="/assets/images/lightboundpath.webp"
                alt="Lightbound Path"
                referrerPolicy="no-referrer"
                onError={() => setBtnError(true)}
                className="h-auto w-[150px] drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)] sm:w-[190px] md:w-[215px] lg:w-[135px] xl:w-[145px]"
              />
            ) : (
              <div className="flex h-36 w-48 items-center justify-center rounded-2xl border border-teal-300/50 bg-[#0d2d42]/90 px-4 text-center font-[family-name:var(--font-display)] text-xl font-semibold text-teal-100 shadow-lg">
                Lightbound Path
              </div>
            )}
          </button>

          {/* Right Button: Event Tasks */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playStep(4);
              setTasksOpen(true);
            }}
            aria-label="Open Event Tasks"
            className="mb-2 flex shrink-0 flex-col items-center rounded-2xl transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-teal-300 sm:mb-3 lg:mb-1"
          >
            {!tasksError ? (
              <img
                src="/assets/images/eventtasks.webp"
                alt="Event Tasks"
                referrerPolicy="no-referrer"
                onError={() => setTasksError(true)}
                className="h-auto w-[88px] drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)] sm:w-[116px] md:w-[132px] lg:w-[90px] xl:w-[98px]"
              />
            ) : (
              <div className="flex h-20 w-24 items-center justify-center rounded-xl border border-teal-300/50 bg-[#0d2d42]/90 px-2 text-center font-[family-name:var(--font-display)] text-xs font-semibold text-teal-100 shadow-lg">
                Event Tasks
              </div>
            )}
          </button>
        </div>
      </nav>

      {/* Worldly Wares Exchange Modal */}
      <WorldlyWaresModal
        open={waresOpen}
        progress={progress}
        onClose={() => setWaresOpen(false)}
        onRedeem={handleRedeemWare}
      />

      {/* Event Tasks Modal */}
      <EventTasksModal
        open={tasksOpen}
        progress={progress}
        onClose={() => setTasksOpen(false)}
        onClaimTask={handleClaimTask}
      />
    </div>
  );
}
