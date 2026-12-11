import React, { useEffect, useRef } from 'react';

/* ============================================================================
   CONFIGURABLE CONSTANTS (tweak counts, alpha, pixels, speeds, colors here)
   ============================================================================ */
export const TOP_STREAKS_CONFIG = {
  // Soft narrow cyan light beams
  count: 15,                    // 12-18 vertical light beams
  minWidthPx: 2,                // 2-6px random width
  maxWidthPx: 6,
  minHeightRatio: 0.05,         // 5%-22% of screen height
  maxHeightRatio: 0.22,
  maxTopZoneRatio: 0.25,        // Strictly within top 25%, fades out before face
  minOpacity: 0.08,             // α 0.08-0.25
  maxOpacity: 0.25,
  blurPx: 1.5,                  // 1-2px soft blur
  driftDownSpeedPxPerSec: 8,    // Slow ~8px/sec downward drift before respawn
  minPeriodSec: 3.5,            // Phase-shifted sine flicker period
  maxPeriodSec: 6.5,
  colorRgb: '110, 210, 255',    // Saturated cyan rgba(110, 210, 255, α)

  // Broad translucent light bands
  broadBeamCount: 3,            // 2-3 wide bands
  broadBeamMinWidthPx: 20,      // 20-40px width
  broadBeamMaxWidthPx: 40,
  broadBeamAlpha: 0.05,         // α ~ 0.05
  broadBeamBlurPx: 4,
};

export const BOTTOM_WAVES_CONFIG = {
  // Fixed pixel geometry (consistent across mobile ~470px and PC ~1900px)
  canvasHeightPx: 180,          // Canvas height anchored to bottom edge
  bandTopFromBottomPx: 120,     // Top-most ribbon ~120px from bottom (100-140px range)
  bandBottomFromBottomPx: 54,   // Lowest ribbon ~54px from bottom
  ribbonCount: 3,               // 3 silk ribbon layers

  // Standard pixel wavelengths & amplitudes (250-450px wavelength, 8-20px amplitude)
  wavelength1Px: 360,
  wavelength2Px: 260,
  minAmplitudePx: 9,
  maxAmplitudePx: 16,

  // Silk ribbon thickness (20-40px gap between two sine curves)
  minThicknessPx: 22,
  maxThicknessPx: 38,

  // Different horizontal drift speeds (10-18s cycles) using same standard wavelengths
  minPeriodSec: 10,
  maxPeriodSec: 18,

  // Silk fill & cyan top rim highlight
  ribbonFillRgb: '60, 220, 210',
  ribbonTopAlpha: 0.30,         // rgba(60, 220, 210, 0.30) -> transparent
  ribbonBlurPx: 2,
  rimColorRgb: '160, 248, 255',
  rimAlpha: 0.52,
  rimWidthPx: 1.25,

  // Horizontal edge fade mask & wide-screen center torso dimming
  edgeFadeMask:
    'linear-gradient(to right, transparent, #000 15%, #000 85%, transparent)',
  wideAspectThreshold: 1.5,     // Apply center dimming when width / height > 1.5
  centerDimStartRatio: 0.25,    // 25%-65% center zone
  centerDimEndRatio: 0.65,
  centerDimAlpha: 0.50,         // ~50% brightness over character torso

  // Tiny twinkling particles (1-2px) along the wave ribbons
  sparkCount: 18,
  sparkMinSizePx: 1,
  sparkMaxSizePx: 2,
  sparkColorRgb: '210, 245, 255',

  // Occasional small shooting star across bottom zone
  shootingStarEnabled: true,
  shootingStarMinWaitSec: 8,
  shootingStarMaxWaitSec: 10,
  shootingStarDurationSec: 0.8,
  shootingStarLengthPx: 40,
};

interface SoftBeam {
  xRatio: number;
  yPx: number;
  heightRatio: number;
  width: number;
  maxAlpha: number;
  periodMs: number;
  phase: number;
  ageSec: number;
  lifeSec: number;
}

interface BroadBeam {
  baseXRatio: number;
  heightRatio: number;
  width: number;
  alpha: number;
  periodMs: number;
  phase: number;
  driftPeriodMs: number;
  driftPhase: number;
}

interface SilkRibbon {
  offsetFromBottomPx: number;
  thicknessPx: number;
  thicknessWavePx: number;
  ampPx: number;
  alphaScale: number;
  omega1: number;
  omega2: number;
  phase1: number;
  phase2: number;
}

interface WaveSpark {
  x: number;
  ribbonIndex: number;
  yJitterPx: number;
  size: number;
  vx: number;
  phase: number;
  speed: number;
}

interface ShootingStar {
  active: boolean;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  startTime: number;
  nextSpawnTime: number;
}

interface AmbientEffectsCanvasProps {
  showBottomWaves?: boolean;
}

export const AmbientEffectsCanvas: React.FC<AmbientEffectsCanvasProps> = ({
  showBottomWaves = true,
}) => {
  const topCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const topCanvas = topCanvasRef.current;
    const waveCanvas = showBottomWaves ? waveCanvasRef.current : null;
    if (!topCanvas) return;
    if (showBottomWaves && !waveCanvas) return;

    const topCtx = topCanvas.getContext('2d');
    const waveCtx = waveCanvas ? waveCanvas.getContext('2d') : null;
    if (!topCtx) return;
    if (showBottomWaves && !waveCtx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let topCanvasHeight = Math.ceil(height * (TOP_STREAKS_CONFIG.maxTopZoneRatio + 0.05));
    const waveCanvasHeight = BOTTOM_WAVES_CONFIG.canvasHeightPx;
    let rafId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      topCanvasHeight = Math.ceil(height * (TOP_STREAKS_CONFIG.maxTopZoneRatio + 0.05));

      topCanvas.width = Math.floor(width * dpr);
      topCanvas.height = Math.floor(topCanvasHeight * dpr);
      topCanvas.style.width = `${width}px`;
      topCanvas.style.height = `${topCanvasHeight}px`;
      topCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (waveCanvas && waveCtx) {
        waveCanvas.width = Math.floor(width * dpr);
        waveCanvas.height = Math.floor(waveCanvasHeight * dpr);
        waveCanvas.style.width = `${width}px`;
        waveCanvas.style.height = `${waveCanvasHeight}px`;
        waveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();

    const createSoftBeam = (randomInitialAge: boolean): SoftBeam => {
      const hRatio =
        TOP_STREAKS_CONFIG.minHeightRatio +
        Math.random() *
          (TOP_STREAKS_CONFIG.maxHeightRatio - TOP_STREAKS_CONFIG.minHeightRatio);
      const maxZonePx = height * TOP_STREAKS_CONFIG.maxTopZoneRatio;
      const beamHeightPx = hRatio * height;
      const startLimit = Math.max(8, maxZonePx - beamHeightPx * 0.65);
      const lifeSec = 5.5 + Math.random() * 5.5;

      return {
        xRatio: 0.04 + Math.random() * 0.92,
        yPx: randomInitialAge
          ? Math.random() * startLimit * 0.75
          : -beamHeightPx * 0.25 + Math.random() * (startLimit * 0.35),
        heightRatio: hRatio,
        width:
          TOP_STREAKS_CONFIG.minWidthPx +
          Math.random() * (TOP_STREAKS_CONFIG.maxWidthPx - TOP_STREAKS_CONFIG.minWidthPx),
        maxAlpha:
          TOP_STREAKS_CONFIG.minOpacity +
          Math.random() * (TOP_STREAKS_CONFIG.maxOpacity - TOP_STREAKS_CONFIG.minOpacity),
        periodMs:
          (TOP_STREAKS_CONFIG.minPeriodSec +
            Math.random() *
              (TOP_STREAKS_CONFIG.maxPeriodSec - TOP_STREAKS_CONFIG.minPeriodSec)) *
          1000,
        phase: Math.random() * Math.PI * 2,
        ageSec: randomInitialAge ? Math.random() * lifeSec : 0,
        lifeSec,
      };
    };

    // 1. Initialize Top Soft Beams (12-18) & Broad Light Bands (2-3)
    const beams: SoftBeam[] = Array.from(
      { length: TOP_STREAKS_CONFIG.count },
      () => createSoftBeam(true)
    );

    const broadBeams: BroadBeam[] = Array.from(
      { length: TOP_STREAKS_CONFIG.broadBeamCount },
      (_, idx) => ({
        baseXRatio: (idx + 0.3 + Math.random() * 0.4) / TOP_STREAKS_CONFIG.broadBeamCount,
        heightRatio: 0.14 + Math.random() * 0.09,
        width:
          TOP_STREAKS_CONFIG.broadBeamMinWidthPx +
          Math.random() *
            (TOP_STREAKS_CONFIG.broadBeamMaxWidthPx -
              TOP_STREAKS_CONFIG.broadBeamMinWidthPx),
        alpha: TOP_STREAKS_CONFIG.broadBeamAlpha * (0.85 + Math.random() * 0.3),
        periodMs: (5 + Math.random() * 4) * 1000,
        phase: Math.random() * Math.PI * 2,
        driftPeriodMs: (14 + Math.random() * 8) * 1000,
        driftPhase: Math.random() * Math.PI * 2,
      })
    );

    // 2. Initialize 3 Bottom Silk Ribbons using fixed pixel wavelengths & offsets
    const k1 = (Math.PI * 2) / BOTTOM_WAVES_CONFIG.wavelength1Px;
    const k2 = (Math.PI * 2) / BOTTOM_WAVES_CONFIG.wavelength2Px;

    const ribbons: SilkRibbon[] = Array.from(
      { length: BOTTOM_WAVES_CONFIG.ribbonCount },
      (_, i) => {
        const t =
          BOTTOM_WAVES_CONFIG.ribbonCount > 1
            ? i / (BOTTOM_WAVES_CONFIG.ribbonCount - 1)
            : 0;
        const periodSec =
          BOTTOM_WAVES_CONFIG.minPeriodSec +
          (t * 0.65 + Math.random() * 0.35) *
            (BOTTOM_WAVES_CONFIG.maxPeriodSec - BOTTOM_WAVES_CONFIG.minPeriodSec);
        const dir = i % 2 === 0 ? 1 : -1;
        const thickness =
          BOTTOM_WAVES_CONFIG.minThicknessPx +
          (1 - t * 0.45) *
            (BOTTOM_WAVES_CONFIG.maxThicknessPx - BOTTOM_WAVES_CONFIG.minThicknessPx);
        const ampPx =
          BOTTOM_WAVES_CONFIG.minAmplitudePx +
          (1 - t * 0.35) *
            (BOTTOM_WAVES_CONFIG.maxAmplitudePx - BOTTOM_WAVES_CONFIG.minAmplitudePx);

        return {
          offsetFromBottomPx:
            BOTTOM_WAVES_CONFIG.bandTopFromBottomPx -
            t *
              (BOTTOM_WAVES_CONFIG.bandTopFromBottomPx -
                BOTTOM_WAVES_CONFIG.bandBottomFromBottomPx),
          thicknessPx: thickness,
          thicknessWavePx: 4 + i * 1.2,
          ampPx,
          alphaScale: 1 - i * 0.14,
          omega1: dir * ((Math.PI * 2) / (periodSec * 1000)),
          omega2: -dir * ((Math.PI * 2) / (periodSec * 1000)) * 0.62,
          phase1: i * 2.1 + Math.random() * 0.6,
          phase2: i * 1.4 + Math.random() * 0.6,
        };
      }
    );

    const getRibbonTopY = (r: SilkRibbon, x: number, now: number): number => {
      const baseY = waveCanvasHeight - r.offsetFromBottomPx;
      const t1 = reducedMotion ? 0 : now * r.omega1;
      const t2 = reducedMotion ? 0 : now * r.omega2;
      return (
        baseY +
        Math.sin(x * k1 + t1 + r.phase1) * (r.ampPx * 0.66) +
        Math.sin(x * k2 + t2 + r.phase2) * (r.ampPx * 0.34)
      );
    };

    const getRibbonThickness = (r: SilkRibbon, x: number, now: number): number => {
      const t = reducedMotion ? 0 : now * r.omega1 * 0.8;
      const raw = r.thicknessPx + Math.sin(x * k2 * 0.75 + t + r.phase2) * r.thicknessWavePx;
      return Math.max(
        BOTTOM_WAVES_CONFIG.minThicknessPx,
        Math.min(BOTTOM_WAVES_CONFIG.maxThicknessPx, raw)
      );
    };

    // 3. Initialize 15-20 Tiny Twinkling Particles (1-2px) along the wave ribbons
    const sparks: WaveSpark[] = Array.from(
      { length: BOTTOM_WAVES_CONFIG.sparkCount },
      (_, idx) => ({
        x: Math.random() * width,
        ribbonIndex: idx % Math.max(1, ribbons.length),
        yJitterPx: -4 + Math.random() * 24,
        size:
          BOTTOM_WAVES_CONFIG.sparkMinSizePx +
          Math.random() *
            (BOTTOM_WAVES_CONFIG.sparkMaxSizePx - BOTTOM_WAVES_CONFIG.sparkMinSizePx),
        vx: 0.1 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        speed: 0.0018 + Math.random() * 0.0026,
      })
    );

    // 4. Occasional Bottom Shooting Star (every 8-10s, lasts 0.8s)
    const scheduleNextStar = (now: number) => {
      const waitSec =
        BOTTOM_WAVES_CONFIG.shootingStarMinWaitSec +
        Math.random() *
          (BOTTOM_WAVES_CONFIG.shootingStarMaxWaitSec -
            BOTTOM_WAVES_CONFIG.shootingStarMinWaitSec);
      return now + waitSec * 1000;
    };

    const star: ShootingStar = {
      active: false,
      startX: 0,
      startY: 0,
      dx: 0,
      dy: 0,
      startTime: 0,
      nextSpawnTime: scheduleNextStar(performance.now()),
    };

    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const rawDtSec = Math.min((now - lastTime) / 1000, 0.05);
      const dt = rawDtSec * 60;
      lastTime = now;

      /* ====================================================================
         TOP CANVAS: Soft Vertical Beams & Broad Bands (top 25% of viewport)
         CSS blur filter applied once on canvas element instead of per-frame ctx.filter
         ==================================================================== */
      topCtx.clearRect(0, 0, width, topCanvasHeight);
      const topZoneLimit = height * TOP_STREAKS_CONFIG.maxTopZoneRatio;

      // Broad translucent bands (20-40px, α ~ 0.05) with layered soft edges
      for (let i = 0; i < broadBeams.length; i++) {
        const b = broadBeams[i];
        const driftX = reducedMotion
          ? 0
          : Math.sin((now / b.driftPeriodMs) * Math.PI * 2 + b.driftPhase) * (width * 0.015);
        const xCenter = b.baseXRatio * width + driftX;
        const h = Math.min(topZoneLimit * 0.96, b.heightRatio * height);
        const flicker = reducedMotion
          ? 0.75
          : 0.55 + 0.45 * Math.sin((now / b.periodMs) * Math.PI * 2 + b.phase);
        const alpha = b.alpha * flicker;

        const vGrad = topCtx.createLinearGradient(0, 0, 0, h);
        vGrad.addColorStop(0, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, ${alpha * 0.55})`);
        vGrad.addColorStop(0.35, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, ${alpha * 0.8})`);
        vGrad.addColorStop(0.8, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, ${alpha * 0.2})`);
        vGrad.addColorStop(1, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, 0)`);

        topCtx.fillStyle = vGrad;
        topCtx.fillRect(xCenter - b.width * 0.5, 0, b.width, h);
        topCtx.fillRect(xCenter - b.width * 0.3, 0, b.width * 0.6, h);
      }

      // Narrow soft beams (2-6px, 5%-22% height, top 25%, ~8px/s downward drift)
      for (let i = 0; i < beams.length; i++) {
        const b = beams[i];
        if (!reducedMotion) {
          b.ageSec += rawDtSec;
          b.yPx += TOP_STREAKS_CONFIG.driftDownSpeedPxPerSec * rawDtSec;
        }

        const beamH = b.heightRatio * height;
        const bottomY = b.yPx + beamH;

        const lifeT = Math.min(1, b.ageSec / b.lifeSec);
        const lifeFade =
          lifeT < 0.2 ? lifeT / 0.2 : lifeT > 0.75 ? Math.max(0, (1 - lifeT) / 0.25) : 1;
        const zoneFade =
          bottomY > topZoneLimit * 0.78
            ? Math.max(0, 1 - (bottomY - topZoneLimit * 0.78) / (topZoneLimit * 0.24))
            : 1;

        if (!reducedMotion && (lifeT >= 1 || b.yPx >= topZoneLimit - 6 || zoneFade <= 0.01)) {
          beams[i] = createSoftBeam(false);
          continue;
        }

        const sineFlicker = reducedMotion
          ? 0.65
          : 0.45 + 0.55 * Math.sin((now / b.periodMs) * Math.PI * 2 + b.phase);
        const alpha = b.maxAlpha * sineFlicker * lifeFade * zoneFade;
        if (alpha <= 0.005) continue;

        const x = b.xRatio * width;
        const clampedBottom = Math.min(bottomY, topZoneLimit);
        const drawH = clampedBottom - b.yPx;
        if (drawH <= 4) continue;

        const grad = topCtx.createLinearGradient(x, b.yPx, x, clampedBottom);
        grad.addColorStop(0, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, 0)`);
        grad.addColorStop(0.28, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, ${alpha * 0.9})`);
        grad.addColorStop(0.55, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, ${alpha})`);
        grad.addColorStop(1, `rgba(${TOP_STREAKS_CONFIG.colorRgb}, 0)`);

        topCtx.fillStyle = grad;
        topCtx.fillRect(x - b.width * 0.5, b.yPx, b.width, drawH);
      }

      /* ====================================================================
         BOTTOM WAVE CANVAS: Pixel-based Silk Ribbons + Sparks + Wide Dimming
         ==================================================================== */
      if (showBottomWaves && waveCtx) {
        waveCtx.clearRect(0, 0, width, waveCanvasHeight);

      const stepX = 12; // Consistent 12px horizontal sampling step across all screen sizes
      const topPointsList: { x: number; y: number }[][] = [];

      // 3 Silk ribbon bodies (between two sine curves 20-40px apart, smooth feathered gradient)
      waveCtx.save();
      for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
        const r = ribbons[rIdx];
        const topPts: { x: number; y: number }[] = [];
        const botPts: { x: number; y: number }[] = [];

        let minTopY = waveCanvasHeight;
        let maxBotY = 0;

        for (let x = 0; x <= width + stepX; x += stepX) {
          const topY = getRibbonTopY(r, x, now);
          const botY = topY + getRibbonThickness(r, x, now);
          topPts.push({ x, y: topY });
          botPts.push({ x, y: botY });
          if (topY < minTopY) minTopY = topY;
          if (botY > maxBotY) maxBotY = botY;
        }
        topPointsList.push(topPts);

        waveCtx.beginPath();
        waveCtx.moveTo(topPts[0].x, topPts[0].y);
        for (let p = 1; p < topPts.length; p++) {
          waveCtx.lineTo(topPts[p].x, topPts[p].y);
        }
        for (let p = botPts.length - 1; p >= 0; p--) {
          waveCtx.lineTo(botPts[p].x, botPts[p].y);
        }
        waveCtx.closePath();

        const ribbonGrad = waveCtx.createLinearGradient(0, minTopY, 0, maxBotY);
        const topAlpha = BOTTOM_WAVES_CONFIG.ribbonTopAlpha * r.alphaScale;
        ribbonGrad.addColorStop(0, `rgba(${BOTTOM_WAVES_CONFIG.ribbonFillRgb}, 0)`);
        ribbonGrad.addColorStop(0.14, `rgba(${BOTTOM_WAVES_CONFIG.ribbonFillRgb}, ${topAlpha})`);
        ribbonGrad.addColorStop(
          0.5,
          `rgba(${BOTTOM_WAVES_CONFIG.ribbonFillRgb}, ${topAlpha * 0.45})`
        );
        ribbonGrad.addColorStop(1, `rgba(${BOTTOM_WAVES_CONFIG.ribbonFillRgb}, 0)`);

        waveCtx.shadowColor = `rgba(${BOTTOM_WAVES_CONFIG.ribbonFillRgb}, ${topAlpha * 0.5})`;
        waveCtx.shadowBlur = 4;
        waveCtx.fillStyle = ribbonGrad;
        waveCtx.fill();
      }
      waveCtx.restore();

      // Thin cyan highlight rim along the top curve of each ribbon
      waveCtx.save();
      for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
        const pts = topPointsList[rIdx];
        if (!pts || pts.length < 2) continue;
        const r = ribbons[rIdx];

        waveCtx.beginPath();
        waveCtx.moveTo(pts[0].x, pts[0].y);
        for (let p = 1; p < pts.length; p++) {
          waveCtx.lineTo(pts[p].x, pts[p].y);
        }
        const rimAlpha = BOTTOM_WAVES_CONFIG.rimAlpha * r.alphaScale;
        waveCtx.strokeStyle = `rgba(${BOTTOM_WAVES_CONFIG.rimColorRgb}, ${rimAlpha})`;
        waveCtx.lineWidth = BOTTOM_WAVES_CONFIG.rimWidthPx;
        waveCtx.lineCap = 'round';
        waveCtx.shadowColor = `rgba(${BOTTOM_WAVES_CONFIG.rimColorRgb}, ${rimAlpha * 0.9})`;
        waveCtx.shadowBlur = 6;
        waveCtx.stroke();
      }
      waveCtx.restore();

      // 15-20 tiny twinkling sparks (1-2px) along the wave ribbons
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        if (!reducedMotion) {
          sp.x += sp.vx * dt;
          if (sp.x > width + 8) sp.x = -8;
        }
        const ribbon = ribbons[sp.ribbonIndex] ?? ribbons[0];
        const y = getRibbonTopY(ribbon, sp.x, now) + sp.yJitterPx;
        const twinkle = reducedMotion
          ? 0.55
          : 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(now * sp.speed + sp.phase));

        waveCtx.fillStyle = `rgba(${BOTTOM_WAVES_CONFIG.sparkColorRgb}, ${0.78 * twinkle})`;
        waveCtx.beginPath();
        waveCtx.arc(sp.x, y, sp.size * 0.5, 0, Math.PI * 2);
        waveCtx.fill();
      }

      // Occasional shooting star (~40px diagonal streak in 0.8s)
      if (BOTTOM_WAVES_CONFIG.shootingStarEnabled && !reducedMotion) {
        if (!star.active && now >= star.nextSpawnTime) {
          star.active = true;
          star.startTime = now;
          star.startX = width * (0.15 + Math.random() * 0.55);
          star.startY = 30 + Math.random() * 55;
          star.dx = 150 + Math.random() * 80;
          star.dy = 36 + Math.random() * 24;
        }

        if (star.active) {
          const durMs = BOTTOM_WAVES_CONFIG.shootingStarDurationSec * 1000;
          const progress = (now - star.startTime) / durMs;
          if (progress >= 1) {
            star.active = false;
            star.nextSpawnTime = scheduleNextStar(now);
          } else {
            const headX = star.startX + star.dx * progress;
            const headY = star.startY + star.dy * progress;
            const len = BOTTOM_WAVES_CONFIG.shootingStarLengthPx;
            const mag = Math.hypot(star.dx, star.dy) || 1;
            const tailX = headX - (star.dx / mag) * len;
            const tailY = headY - (star.dy / mag) * len;
            const fade = Math.sin(progress * Math.PI);

            const sGrad = waveCtx.createLinearGradient(tailX, tailY, headX, headY);
            sGrad.addColorStop(0, 'rgba(180, 245, 255, 0)');
            sGrad.addColorStop(1, `rgba(225, 250, 255, ${0.75 * fade})`);

            waveCtx.save();
            waveCtx.strokeStyle = sGrad;
            waveCtx.lineWidth = 1.6;
            waveCtx.lineCap = 'round';
            waveCtx.beginPath();
            waveCtx.moveTo(tailX, tailY);
            waveCtx.lineTo(headX, headY);
            waveCtx.stroke();
            waveCtx.restore();
          }
        }
      }

      // Wide screens (width / height > 1.5): dim center 25%-65% over character torso to ~50%,
      // keeping both sides and right-side button cluster at full brightness
      if (height > 0 && width / height > BOTTOM_WAVES_CONFIG.wideAspectThreshold) {
        waveCtx.save();
        waveCtx.globalCompositeOperation = 'destination-in';
        const dimGrad = waveCtx.createLinearGradient(0, 0, width, 0);
        const startRatio = BOTTOM_WAVES_CONFIG.centerDimStartRatio;
        const endRatio = BOTTOM_WAVES_CONFIG.centerDimEndRatio;
        const shoulder = 0.08;
        const centerA = BOTTOM_WAVES_CONFIG.centerDimAlpha;

        dimGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
        dimGrad.addColorStop(Math.max(0, startRatio - shoulder), 'rgba(0, 0, 0, 1)');
        dimGrad.addColorStop(startRatio, `rgba(0, 0, 0, ${centerA})`);
        dimGrad.addColorStop(endRatio, `rgba(0, 0, 0, ${centerA})`);
        dimGrad.addColorStop(Math.min(1, endRatio + shoulder), 'rgba(0, 0, 0, 1)');
        dimGrad.addColorStop(1, 'rgba(0, 0, 0, 1)');

        waveCtx.fillStyle = dimGrad;
        waveCtx.fillRect(0, 0, width, waveCanvasHeight);
        waveCtx.restore();
      }
      }

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const handleVisibility = () => {
      if (!document.hidden && !reducedMotion && rafId === 0) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [showBottomWaves]);

  return (
    <>
      <canvas
        ref={topCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-10 w-full"
        style={{
          mixBlendMode: 'screen',
          filter: `blur(${TOP_STREAKS_CONFIG.blurPx}px)`,
        }}
      />
      {showBottomWaves && (
        <canvas
          ref={waveCanvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-10 w-full"
          style={{
            mixBlendMode: 'screen',
            maskImage: BOTTOM_WAVES_CONFIG.edgeFadeMask,
            WebkitMaskImage: BOTTOM_WAVES_CONFIG.edgeFadeMask,
          }}
        />
      )}
    </>
  );
};
