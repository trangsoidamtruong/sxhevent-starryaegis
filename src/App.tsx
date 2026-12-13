import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EVENT_TASKS } from './components/EventTasksModal';
import { AmbientEffectsCanvas } from './components/AmbientEffectsCanvas';
import { ParticleCanvas } from './components/ParticleCanvas';
import { soundEngine } from './game/audio';
import { AppView, PlayerProgress } from './game/types';

const ThinSplitChevron: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    aria-hidden="true"
    className={className}
  >
    <path d="M15.5 5.2 L9.5 10.4" />
    <path d="M9.5 13.6 L15.5 18.8" />
  </svg>
);

const VolumeToggleButton: React.FC<{
  muted: boolean;
  onToggle: () => void;
}> = ({ muted, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={muted ? 'Unmute background music' : 'Mute background music'}
    aria-pressed={muted}
    title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
    className="fixed top-2 right-2.5 sm:top-3 sm:right-4 lg:top-4 lg:right-5 z-40 inline-flex h-6 w-6 sm:h-7 sm:w-7 cursor-pointer items-center justify-center rounded-none border border-cyan-100/45 bg-transparent text-white/95 drop-shadow-[0_2px_6px_rgba(4,16,36,0.75)] transition-all duration-150 hover:scale-105 hover:border-cyan-200/80 hover:text-cyan-100 active:scale-95 focus-visible:outline-2 focus-visible:outline-cyan-200"
  >
    {muted ? (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-[17px] w-[17px] sm:h-5 sm:w-5"
      >
        <path d="M11 5L6 9H3v6h3l5 4V5z" />
        <line x1="21" y1="9" x2="15" y2="15" />
        <line x1="15" y1="9" x2="21" y2="15" />
      </svg>
    ) : (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="h-[17px] w-[17px] sm:h-5 sm:w-5"
      >
        <path d="M11 5L6 9H3v6h3l5 4V5z" />
        <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
        <path d="M18.5 5.5a9 9 0 0 1 0 13" />
      </svg>
    )}
  </button>
);

/* ============================================================================
   CONFIGURABLE CONSTANTS
   ============================================================================ */
const BACKGROUND_SLIDES: string[] = ['/assets/images/mainbg1.webp'];
const SLIDE_INTERVAL_MS = 5000;
const USE_TEXT_TITLE = false; // Set true to display pure HTML text instead of logo image
const BGM_URL =
  'https://res.cloudinary.com/trangsoidamtruong/video/upload/v1796980548/Immortals-Lullaby.mp3';

/* 4 Lightbound Path area buttons positioned to match ref-tablet (1278x1786) */
const LIGHTBOUND_AREAS = [
  {
    id: 'royal-grounds',
    label: 'Royal Grounds',
    src: '/assets/images/royalgrounds-button.webp',
    bgSrc: '/assets/images/royalgrounds-bg.webp',
    leftPct: 57.0,
    topPct: 29.2,
    widthPct: 34.0,
  },
  {
    id: 'grove-market',
    label: 'Grove Market',
    src: '/assets/images/grovemarket-button.webp',
    bgSrc: '/assets/images/grovemarket-bg.webp',
    leftPct: 39.0,
    topPct: 47.5,
    widthPct: 36.5,
  },
  {
    id: 'cloudnest-haven',
    label: 'Cloudnest Haven',
    src: '/assets/images/cloudnesthaven-button.webp',
    bgSrc: '/assets/images/cloudnesthaven-bg.webp',
    leftPct: 66.0,
    topPct: 60.2,
    widthPct: 37.0,
  },
  {
    id: 'valley-landing',
    label: 'Valley Landing',
    src: '/assets/images/valleylanding-button.webp',
    bgSrc: '/assets/images/valleylanding-bg.webp',
    leftPct: 60.5,
    topPct: 77.6,
    widthPct: 37.0,
  },
] as const;

type LightboundAreaId = (typeof LIGHTBOUND_AREAS)[number]['id'];

const CHIBI_CONFIG = {
  src: '/assets/images/chibi-norm.webp',
  leftPct: 1.5,
  bottomPct: 4.8,
  widthPct: 18.0,
  // Slightly larger & shifted right on PC (lg+)
  pcLeftPct: 4.2,
  pcBottomPct: 2.5,
  pcWidthPct: 21.5,
};

const EVENING_WHISPERS_CONFIG = {
  src: '/assets/images/eveningwhispers.webp',
  label: 'Evening Whispers',
  // Positioned right beside chibi-norm on Tablet & shifted in sync on PC
  leftPct: 16.5,
  bottomPct: 4.5,
  widthPct: 18.5,
  pcLeftPct: 22.5,
  pcBottomPct: 2.2,
  pcWidthPct: 21.0,
};

const LIGHTBOUND_TITLE_CONFIG = {
  src: '/assets/images/lightboundpath-title.webp',
  leftPct: 0.8,
  topPct: 4.2,
  widthPct: 35.5,
};

/* Top-right 01-02-03 buttons positioned to match ref (1278x1786) */
const LIGHTBOUND_CHAPTERS = [
  {
    id: 'chapter-01',
    label: 'Chapter 01',
    src: '/assets/images/01-button.webp',
    leftPct: 88.26,
    topPct: 7.33,
    widthPct: 7.36,
  },
  {
    id: 'chapter-02',
    label: 'Chapter 02',
    src: '/assets/images/02-button.webp',
    leftPct: 88.26,
    topPct: 14.5,
    widthPct: 7.36,
  },
  {
    id: 'chapter-03',
    label: 'Chapter 03',
    src: '/assets/images/03-button.webp',
    leftPct: 88.26,
    topPct: 21.67,
    widthPct: 7.36,
  },
] as const;

const STORAGE_KEY = 'lightbound_path_progress_v1';

const preloadedSrcs = new Set<string>();
function preloadImages(srcs: readonly string[]): void {
  for (const src of srcs) {
    if (!src || preloadedSrcs.has(src)) continue;
    preloadedSrcs.add(src);
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
  }
}

interface SlideSlot {
  src: string;
}

interface SparkleDot {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
}

// Pure CSS + onAnimationIteration random sparkles (zero setInterval)
const RandomSparkles: React.FC<{ count?: number }> = ({ count = 3 }) => {
  const [dots, setDots] = useState<SparkleDot[]>(() =>
    Array.from({ length: count }, (_, idx) => ({
      id: idx + 1,
      x: 10 + Math.random() * 80,
      y: 10 + Math.random() * 76,
      size: 6 + Math.random() * 5,
      duration: 1500 + Math.random() * 900,
      delay: idx * 520,
    }))
  );

  const handleIteration = useCallback((index: number) => {
    setDots((prev) => {
      const next = [...prev];
      const current = next[index];
      if (!current) return prev;
      next[index] = {
        ...current,
        x: 8 + Math.random() * 84,
        y: 8 + Math.random() * 78,
        size: 5.5 + Math.random() * 5.5,
      };
      return next;
    });
  }, []);

  return (
    <>
      {dots.map((d, idx) => (
        <span
          key={d.id}
          aria-hidden="true"
          onAnimationIteration={() => handleIteration(idx)}
          className="sparkle-star"
          style={
            {
              left: `${d.x}%`,
              top: `${d.y}%`,
              width: `${d.size}px`,
              height: `${d.size}px`,
              animationDelay: `${d.delay}ms`,
              '--sparkle-dur': `${d.duration}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </>
  );
};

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
  const [selectedAreaId, setSelectedAreaId] = useState<LightboundAreaId | null>(null);

  // Dual-layer background crossfade state (~5s interval when >1 slide)
  const [activeSlot, setActiveSlot] = useState<0 | 1>(0);
  const [slots, setSlots] = useState<[SlideSlot, SlideSlot]>([
    { src: BACKGROUND_SLIDES[0] },
    { src: BACKGROUND_SLIDES[0] },
  ]);

  const [bgError, setBgError] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const [btnError, setBtnError] = useState(false);
  const [waresError, setWaresError] = useState(false);
  const [tasksError, setTasksError] = useState(false);

  // Sync mute state & persist progress
  useEffect(() => {
    soundEngine.setMuted(progress.muted);
    soundEngine.initBgm(BGM_URL);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors
    }
  }, [progress]);

  // Background crossfade loop via requestAnimationFrame (no setInterval)
  useEffect(() => {
    if (view !== 'TITLE_MENU' || BACKGROUND_SLIDES.length <= 1) return;

    let step = 0;
    let lastSwap = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      if (now - lastSwap >= SLIDE_INTERVAL_MS) {
        lastSwap = now;
        step += 1;
        const nextSrc = BACKGROUND_SLIDES[step % BACKGROUND_SLIDES.length];
        setActiveSlot((prevSlot) => {
          const nextSlot: 0 | 1 = prevSlot === 0 ? 1 : 0;
          setSlots((prev) => {
            const updated: [SlideSlot, SlideSlot] = [prev[0], prev[1]];
            updated[nextSlot] = { src: nextSrc };
            return updated;
          });
          return nextSlot;
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [view]);

  const hasClaimableTask = useMemo(
    () =>
      EVENT_TASKS.some((task) => {
        if (progress.claimedTasks.includes(task.id)) return false;
        const { current, target } = task.getProgress(progress);
        return current >= target;
      }),
    [progress]
  );

  // Sync browser/mobile Back button with app navigation state
  useEffect(() => {
    if (!window.history.state || !window.history.state.starryView) {
      window.history.replaceState({ starryView: 'TITLE_MENU', areaId: null }, '');
    }

    const handlePopState = (e: PopStateEvent) => {
      const nextState = e.state as { starryView?: AppView; areaId?: LightboundAreaId | null } | null;
      if (nextState?.starryView === 'PLAYING') {
        setView('PLAYING');
        setSelectedAreaId(nextState.areaId ?? null);
      } else {
        setView('TITLE_MENU');
        setSelectedAreaId(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Preload Lightbound Path assets gently during idle time, and area BGs once inside Lightbound Path
  useEffect(() => {
    if (view === 'TITLE_MENU') {
      const hubAssets = [
        '/assets/images/lightboundpath-bg.webp',
        '/assets/images/lightboundpath-title.webp',
        '/assets/images/chibi-norm.webp',
        '/assets/images/eveningwhispers.webp',
        ...LIGHTBOUND_AREAS.map((a) => a.src),
        ...LIGHTBOUND_CHAPTERS.map((c) => c.src),
      ];
      const w = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      if (typeof w.requestIdleCallback === 'function') {
        const idleId = w.requestIdleCallback(() => preloadImages(hubAssets), { timeout: 1500 });
        return () => w.cancelIdleCallback?.(idleId);
      }
      const timer = window.setTimeout(() => preloadImages(hubAssets), 600);
      return () => window.clearTimeout(timer);
    }

    if (view === 'PLAYING') {
      preloadImages(LIGHTBOUND_AREAS.map((a) => a.bgSrc));
    }
  }, [view]);

  const handleEnterLightboundPath = useCallback(() => {
    window.history.pushState({ starryView: 'PLAYING', areaId: null }, '');
    setSelectedAreaId(null);
    setView('PLAYING');
  }, []);

  const handleSelectArea = useCallback((areaId: LightboundAreaId) => {
    window.history.pushState({ starryView: 'PLAYING', areaId }, '');
    setSelectedAreaId(areaId);
  }, []);

  const handleBackToLightboundPath = useCallback(() => {
    const st = window.history.state as { starryView?: AppView; areaId?: LightboundAreaId | null } | null;
    if (st?.starryView === 'PLAYING' && st.areaId) {
      window.history.back();
      return;
    }
    setSelectedAreaId(null);
  }, []);

  const handleBackToMain = useCallback(() => {
    const st = window.history.state as { starryView?: AppView; areaId?: LightboundAreaId | null } | null;
    if (st?.starryView === 'PLAYING' && !st.areaId) {
      window.history.back();
      return;
    }
    setSelectedAreaId(null);
    setView('TITLE_MENU');
  }, []);

  const handleToggleMute = useCallback(() => {
    setProgress((prev) => ({ ...prev, muted: !prev.muted }));
  }, []);

  if (view === 'PLAYING') {
    const activeArea = selectedAreaId
      ? LIGHTBOUND_AREAS.find((a) => a.id === selectedAreaId) ?? null
      : null;

    if (activeArea) {
      return (
        <main className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#061527] select-none">
          {/* Blurred full-size underlayer visible on PC when left/right flanks are empty */}
          <div className="bg-zoom-continuous hidden lg:block pointer-events-none absolute inset-0 overflow-hidden">
            <img
              src={activeArea.bgSrc}
              alt=""
              aria-hidden="true"
              decoding="async"
              referrerPolicy="no-referrer"
              className="h-full w-full scale-105 object-cover object-center opacity-80 blur-[8px] brightness-95 saturate-[1.15] contrast-[1.05]"
            />
          </div>

          {/* Aspect-locked 1278:1786 stage matching lightboundpath-bg framing across Phone, Tablet & PC */}
          <div className="relative shrink-0 w-[max(100vw,calc(100dvh*1278/1786))] h-[max(100dvh,calc(100vw*1786/1278))] lg:w-[min(100vw,calc(100dvh*1278/1786))] lg:h-[min(100dvh,calc(100vw*1786/1278))]">
            <img
              src={activeArea.bgSrc}
              alt={activeArea.label}
              decoding="async"
              referrerPolicy="no-referrer"
              className="pointer-events-none block h-full w-full object-cover object-center saturate-[1.15] contrast-[1.05]"
            />

            {/* Top-left Back (<) button (Tablet & PC stage-locked) */}
            <button
              type="button"
              aria-label="Back to Lightbound Path"
              onClick={handleBackToLightboundPath}
              style={{ left: '1.6%', top: '1.2%' }}
              className="hidden sm:inline-flex absolute z-30 h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/95 drop-shadow-[0_2px_6px_rgba(4,16,36,0.75)] transition-transform duration-150 hover:scale-110 hover:text-cyan-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-cyan-200"
            >
              <ThinSplitChevron className="h-6 w-6" />
            </button>
          </div>

          {/* Luminous atmospheric effects (top soft beams & particles — NO dark edge vignette or bottom waves) */}
          <AmbientEffectsCanvas showBottomWaves={false} />
          <ParticleCanvas avoidCenterFace={false} />

          {/* Phone (< sm) top-left Back (<) button */}
          <button
            type="button"
            aria-label="Back to Lightbound Path"
            onClick={handleBackToLightboundPath}
            className="sm:hidden fixed top-1.5 left-2 z-30 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/95 drop-shadow-[0_2px_6px_rgba(4,16,36,0.75)] transition-transform duration-150 hover:scale-110 hover:text-cyan-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-cyan-200"
          >
            <ThinSplitChevron className="h-6 w-6" />
          </button>

          <VolumeToggleButton muted={progress.muted} onToggle={handleToggleMute} />
        </main>
      );
    }

    const areaGlowClasses = [
      'btn-glow-left',
      'btn-glow-center',
      'btn-glow-right',
      'btn-glow-center',
    ] as const;

    return (
      <main className="relative flex h-[100dvh] w-full items-center justify-center overflow-hidden bg-[#061527] select-none">
        {/* Blurred full-size underlayer visible on PC when left/right flanks are empty (with subtle zoom) */}
        <div className="bg-zoom-continuous hidden lg:block pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src="/assets/images/lightboundpath-bg.webp"
            alt=""
            aria-hidden="true"
            decoding="async"
            referrerPolicy="no-referrer"
            className="h-full w-full scale-105 object-cover object-center opacity-80 blur-[8px] brightness-95 saturate-[1.15] contrast-[1.05]"
          />
        </div>

        {/* Aspect-locked 1278:1786 stage (no z-index stacking context so z-10 overlays/blends apply cleanly to bg) */}
        <div className="relative shrink-0 w-[max(100vw,calc(100dvh*1278/1786))] h-[max(100dvh,calc(100vw*1786/1278))] lg:w-[min(100vw,calc(100dvh*1278/1786))] lg:h-[min(100dvh,calc(100vw*1786/1278))]">
          <img
            src="/assets/images/lightboundpath-bg.webp"
            alt="Lightbound Path"
            decoding="async"
            referrerPolicy="no-referrer"
            className="pointer-events-none block h-full w-full object-cover object-center saturate-[1.15] contrast-[1.05]"
          />

          {LIGHTBOUND_AREAS.map((area, idx) => (
            <button
              key={area.id}
              type="button"
              aria-label={area.label}
              onClick={() => handleSelectArea(area.id)}
              style={{
                left: `${area.leftPct}%`,
                top: `${area.topPct}%`,
                width: `${area.widthPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute z-20 cursor-pointer rounded-full transition-transform duration-200 hover:scale-[1.04] hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-teal-200"
            >
              <RandomSparkles count={2} />
              <img
                src={area.src}
                alt={area.label}
                decoding="async"
                referrerPolicy="no-referrer"
                className={`${areaGlowClasses[idx % areaGlowClasses.length]} block h-auto w-full`}
              />
            </button>
          ))}

          {/* Top-left Back (<) button (Tablet & PC stage-locked above title) */}
          <button
            type="button"
            aria-label="Back to Starry Aegis"
            onClick={handleBackToMain}
            style={{ left: '1.6%', top: '1.2%' }}
            className="hidden sm:inline-flex absolute z-30 h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white/95 drop-shadow-[0_2px_6px_rgba(4,16,36,0.75)] transition-transform duration-150 hover:scale-110 hover:text-cyan-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-cyan-200"
          >
            <ThinSplitChevron className="h-6 w-6" />
          </button>

          {/* Top-left Lightbound Path title with glow & shimmer (Tablet & PC stage-locked) */}
          <div
            style={{
              left: `${LIGHTBOUND_TITLE_CONFIG.leftPct}%`,
              top: `${LIGHTBOUND_TITLE_CONFIG.topPct}%`,
              width: `${LIGHTBOUND_TITLE_CONFIG.widthPct}%`,
            }}
            className="title-logo-glow pointer-events-none hidden sm:block absolute z-20"
          >
            <img
              src={LIGHTBOUND_TITLE_CONFIG.src}
              alt="Lightbound Path"
              referrerPolicy="no-referrer"
              className="block h-auto w-full"
            />
            <div
              aria-hidden="true"
              className="lightbound-title-sweep-mask pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="logo-sweep-beam h-full" />
            </div>
          </div>

          {/* Top-right 01-02-03 chapter buttons (Tablet & PC stage-locked to ref) */}
          {LIGHTBOUND_CHAPTERS.map((chapter) => (
            <button
              key={chapter.id}
              type="button"
              aria-label={chapter.label}
              style={{
                left: `${chapter.leftPct}%`,
                top: `${chapter.topPct}%`,
                width: `${chapter.widthPct}%`,
              }}
              className="hidden sm:block absolute z-20 cursor-pointer transition-transform duration-200 hover:scale-[1.06] hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-cyan-200"
            >
              <img
                src={chapter.src}
                alt={chapter.label}
                decoding="async"
                referrerPolicy="no-referrer"
                className="block h-auto w-full drop-shadow-[0_2px_8px_rgba(4,16,36,0.55)]"
              />
            </button>
          ))}

          {/* Chibi character positioned on bottom-left terrace (Tablet & larger/right-shifted on PC) */}
          <img
            src={CHIBI_CONFIG.src}
            alt="Chibi companion"
            referrerPolicy="no-referrer"
            style={
              {
                '--chibi-left': `${CHIBI_CONFIG.leftPct}%`,
                '--chibi-bottom': `${CHIBI_CONFIG.bottomPct}%`,
                '--chibi-width': `${CHIBI_CONFIG.widthPct}%`,
                '--chibi-lg-left': `${CHIBI_CONFIG.pcLeftPct}%`,
                '--chibi-lg-bottom': `${CHIBI_CONFIG.pcBottomPct}%`,
                '--chibi-lg-width': `${CHIBI_CONFIG.pcWidthPct}%`,
              } as React.CSSProperties
            }
            className="pointer-events-none hidden sm:block absolute z-20 h-auto left-[var(--chibi-left)] bottom-[var(--chibi-bottom)] w-[var(--chibi-width)] lg:left-[var(--chibi-lg-left)] lg:bottom-[var(--chibi-lg-bottom)] lg:w-[var(--chibi-lg-width)] drop-shadow-[0_6px_14px_rgba(4,16,32,0.45)]"
          />

          {/* Evening Whispers button right beside chibi-norm (Tablet & PC stage-locked) */}
          <button
            type="button"
            aria-label={EVENING_WHISPERS_CONFIG.label}
            style={
              {
                '--ew-left': `${EVENING_WHISPERS_CONFIG.leftPct}%`,
                '--ew-bottom': `${EVENING_WHISPERS_CONFIG.bottomPct}%`,
                '--ew-width': `${EVENING_WHISPERS_CONFIG.widthPct}%`,
                '--ew-lg-left': `${EVENING_WHISPERS_CONFIG.pcLeftPct}%`,
                '--ew-lg-bottom': `${EVENING_WHISPERS_CONFIG.pcBottomPct}%`,
                '--ew-lg-width': `${EVENING_WHISPERS_CONFIG.pcWidthPct}%`,
              } as React.CSSProperties
            }
            className="hidden sm:block absolute z-20 cursor-pointer rounded-xl left-[var(--ew-left)] bottom-[var(--ew-bottom)] w-[var(--ew-width)] lg:left-[var(--ew-lg-left)] lg:bottom-[var(--ew-lg-bottom)] lg:w-[var(--ew-lg-width)] transition-transform duration-200 hover:scale-[1.04] hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-teal-200"
          >
            <RandomSparkles count={2} />
            <img
              src={EVENING_WHISPERS_CONFIG.src}
              alt={EVENING_WHISPERS_CONFIG.label}
              referrerPolicy="no-referrer"
              className="btn-glow-left block h-auto w-full"
            />
          </button>
        </div>

        {/* Luminous atmospheric effects (top soft beams & particles — NO dark edge vignette or bottom waves) */}
        <AmbientEffectsCanvas showBottomWaves={false} />
        <ParticleCanvas avoidCenterFace={false} />

        {/* Phone (< sm) top-left Back (<) button */}
        <button
          type="button"
          aria-label="Back to Starry Aegis"
          onClick={handleBackToMain}
          className="sm:hidden fixed top-1.5 left-2 z-30 inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-white/95 drop-shadow-[0_2px_6px_rgba(4,16,36,0.75)] transition-transform duration-150 hover:scale-110 hover:text-cyan-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-cyan-200"
        >
          <ThinSplitChevron className="h-6 w-6" />
        </button>

        {/* Phone (< sm) top-left title with glow & shimmer */}
        <div className="title-logo-glow pointer-events-none sm:hidden fixed top-4 left-2 z-20 w-[56vw] max-w-[260px] min-w-[190px]">
          <img
            src={LIGHTBOUND_TITLE_CONFIG.src}
            alt="Lightbound Path"
            referrerPolicy="no-referrer"
            className="block h-auto w-full"
          />
            <div
              aria-hidden="true"
              className="lightbound-title-sweep-mask pointer-events-none absolute inset-0 overflow-hidden"
            >
              <div className="logo-sweep-beam h-full" />
            </div>
          </div>

        {/* Phone (< sm) top-right 01-02-03 chapter column */}
        <div className="sm:hidden fixed top-12 right-2.5 z-20 flex flex-col items-center">
          {LIGHTBOUND_CHAPTERS.map((chapter, idx) => (
            <button
              key={chapter.id}
              type="button"
              aria-label={chapter.label}
              className={`${idx > 0 ? '-mt-[4%]' : ''} w-[11.5vw] max-w-[54px] min-w-[40px] cursor-pointer transition-transform duration-200 hover:scale-[1.06] hover:brightness-110 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-cyan-200`}
            >
              <img
                src={chapter.src}
                alt={chapter.label}
                decoding="async"
                referrerPolicy="no-referrer"
                className="block h-auto w-full drop-shadow-[0_2px_8px_rgba(4,16,36,0.55)]"
              />
            </button>
          ))}
        </div>

        {/* Phone (< sm) bottom-left chibi + Evening Whispers button side-by-side */}
        <div className="sm:hidden fixed bottom-2 left-2 z-20 flex items-end pointer-events-none">
          <img
            src={CHIBI_CONFIG.src}
            alt="Chibi companion"
            referrerPolicy="no-referrer"
            className="relative z-10 h-auto w-[26vw] max-w-[122px] min-w-[92px] drop-shadow-[0_6px_14px_rgba(4,16,32,0.45)]"
          />
          <button
            type="button"
            aria-label={EVENING_WHISPERS_CONFIG.label}
            className="pointer-events-auto relative -ml-3 mb-0.5 w-[29vw] max-w-[136px] min-w-[102px] cursor-pointer rounded-xl transition-transform duration-200 hover:scale-[1.04] hover:brightness-110 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-teal-200"
          >
            <RandomSparkles count={2} />
            <img
              src={EVENING_WHISPERS_CONFIG.src}
              alt={EVENING_WHISPERS_CONFIG.label}
              referrerPolicy="no-referrer"
              className="btn-glow-left block h-auto w-full"
            />
          </button>
        </div>

        <VolumeToggleButton muted={progress.muted} onToggle={handleToggleMute} />
      </main>
    );
  }

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#051019] text-slate-100 select-none">
      {/* Seamless 14s alternate zoom (1.0 -> 1.04) + crossfade background container */}
      <div className="bg-zoom-continuous pointer-events-none absolute inset-0 overflow-hidden">
        {!bgError ? (
          slots.map((slot, idx) => {
            const isActive = activeSlot === idx;
            return (
              <div
                key={idx}
                className="bg-slide-layer"
                style={{
                  opacity: isActive ? 1 : 0,
                  zIndex: isActive ? 2 : 1,
                }}
              >
                <img
                  src={slot.src}
                  alt="Starry Aegis sanctuary background"
                  referrerPolicy="no-referrer"
                  onError={() => setBgError(true)}
                  className="bg-main-art h-full w-full"
                />
              </div>
            );
          })
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-[#081d2c] via-[#0c2d3d] to-[#040d16]"
          />
        )}
      </div>

      {/* Top & Bottom Edge Gradient Overlays + Radial Vignette (below text & buttons) */}
      <div
        aria-hidden="true"
        className="top-gradient-overlay pointer-events-none absolute inset-x-0 top-0 z-10 h-full"
      />
      <div
        aria-hidden="true"
        className="bottom-gradient-overlay pointer-events-none absolute inset-x-0 bottom-0 z-10"
      />
      <div
        aria-hidden="true"
        className="vignette-radial pointer-events-none absolute inset-0 z-10"
      />

      {/* Ambient Top Vertical Streaks + Bottom Teal Waves, Sparks & Occasional Shooting Star */}
      <AmbientEffectsCanvas />

      {/* Main Particle Canvas (~80 tiny 1-4px glowing motes & falling petals avoiding face) */}
      <ParticleCanvas />

      {/* Top-Left Title / Logo (~1.3x scale, #eaf8ff glow, 20-deg 1.2s/6s shimmer, 2 rainbow glints) */}
      <header className="pointer-events-none absolute left-3 top-4 z-20 sm:left-6 sm:top-6 lg:left-8 lg:top-7">
        <div className="relative inline-flex items-center">
          {/* Left subtle rainbow glint */}
          <span
            aria-hidden="true"
            className="rainbow-glint pointer-events-none absolute -left-2 top-1/2 h-5 w-5 -translate-y-1/2 sm:h-6 sm:w-6"
            style={{ animationDelay: '0s' }}
          />
          {/* Right subtle rainbow glint */}
          <span
            aria-hidden="true"
            className="rainbow-glint pointer-events-none absolute -right-2 top-1/3 h-4 w-4 sm:h-5 sm:w-5"
            style={{ animationDelay: '-2.8s' }}
          />

          {!logoError && !USE_TEXT_TITLE ? (
            <div className="title-logo-glow relative inline-block">
              <img
                src="/assets/images/starry-aegis-logo.webp"
                alt="Starry Aegis"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="block h-auto w-[234px] brightness-110 sm:w-[305px] md:w-[344px] lg:w-[325px] xl:w-[364px]"
              />
              {/* 20-deg 30% shimmer masked strictly to logo alpha (1.2s sweep / 6s cycle) */}
              <div
                aria-hidden="true"
                className="logo-sweep-mask pointer-events-none absolute inset-0 overflow-hidden"
              >
                <div className="logo-sweep-beam h-full" />
              </div>
            </div>
          ) : (
            <h1 className="relative font-[family-name:var(--font-display)] text-[32px] font-semibold tracking-wide sm:text-[40px] md:text-[46px] lg:text-[44px]">
              <span className="title-text-glow">Starry Aegis</span>
              <span
                aria-hidden="true"
                className="title-text-shimmer pointer-events-none absolute inset-0"
              >
                Starry Aegis
              </span>
            </h1>
          )}
        </div>
      </header>

      {/* Bottom 3-Button Action Dock (centered on phone/tablet, bottom-right on PC) */}
      <nav
        aria-label="Minigame actions"
        className="absolute inset-x-0 bottom-6 z-20 flex flex-col items-center px-3 sm:bottom-8 md:bottom-10 lg:inset-x-auto lg:right-10 lg:bottom-8 lg:items-end lg:px-0"
      >
        <div className="flex items-end justify-center gap-2 sm:gap-7 md:gap-9 lg:gap-4">
          {/* Left Item: Worldly Wares (non-clickable, phase-shifted glow pulse + sparkles) */}
          <div
            aria-disabled="true"
            className="pointer-events-none relative mb-2 flex shrink-0 flex-col items-center rounded-2xl select-none sm:mb-3 lg:mb-1"
          >
            <RandomSparkles count={3} />

            {!waresError ? (
              <img
                src="/assets/images/worldlywares.webp"
                alt="Worldly Wares"
                referrerPolicy="no-referrer"
                onError={() => setWaresError(true)}
                className="btn-glow-left h-auto w-[96px] sm:w-[126px] md:w-[144px] lg:w-[92px] xl:w-[100px]"
              />
            ) : (
              <div className="btn-glow-left flex h-20 w-24 items-center justify-center rounded-xl border border-teal-300/50 bg-[#0d2d42]/90 px-2 text-center font-[family-name:var(--font-display)] text-xs font-semibold text-teal-100 shadow-lg">
                Worldly Wares
              </div>
            )}
          </div>

          {/* Center Button: Lightbound Path (clickable, phase-shifted glow pulse + sparkles) */}
          <button
            type="button"
            onClick={handleEnterLightboundPath}
            aria-label="Play Lightbound Path minigame"
            className="group relative flex shrink-0 cursor-pointer flex-col items-center rounded-2xl transition-transform duration-200 hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-teal-300"
          >
            <span
              aria-hidden="true"
              className="center-btn-halo pointer-events-none absolute bottom-5 h-10 w-28 rounded-full bg-teal-300/15 sm:w-36 lg:w-24"
            />
            <RandomSparkles count={4} />

            {!btnError ? (
              <img
                src="/assets/images/lightboundpath.webp"
                alt="Lightbound Path"
                referrerPolicy="no-referrer"
                onError={() => setBtnError(true)}
                className="btn-glow-center relative h-auto w-[158px] sm:w-[202px] md:w-[230px] lg:w-[138px] xl:w-[148px]"
              />
            ) : (
              <div className="btn-glow-center relative flex h-36 w-48 items-center justify-center rounded-2xl border border-teal-300/50 bg-[#0d2d42]/90 px-4 text-center font-[family-name:var(--font-display)] text-xl font-semibold text-teal-100">
                Lightbound Path
              </div>
            )}
          </button>

          {/* Right Item: Event Tasks (non-clickable, phase-shifted glow pulse + sparkles) */}
          <div
            aria-disabled="true"
            className="pointer-events-none relative mb-2 flex shrink-0 flex-col items-center rounded-2xl select-none sm:mb-3 lg:mb-1"
          >
            <RandomSparkles count={3} />

            {hasClaimableTask && (
              <span
                aria-hidden="true"
                className="claim-red-dot absolute right-3 top-2 z-10 h-2.5 w-2.5 rounded-full"
              />
            )}

            {!tasksError ? (
              <img
                src="/assets/images/eventtasks.webp"
                alt="Event Tasks"
                referrerPolicy="no-referrer"
                onError={() => setTasksError(true)}
                className="btn-glow-right h-auto w-[96px] sm:w-[126px] md:w-[144px] lg:w-[92px] xl:w-[100px]"
              />
            ) : (
              <div className="btn-glow-right flex h-20 w-24 items-center justify-center rounded-xl border border-teal-300/50 bg-[#0d2d42]/90 px-2 text-center font-[family-name:var(--font-display)] text-xs font-semibold text-teal-100 shadow-lg">
                Event Tasks
              </div>
            )}
          </div>
        </div>
      </nav>

      <VolumeToggleButton muted={progress.muted} onToggle={handleToggleMute} />
    </div>
  );
}
