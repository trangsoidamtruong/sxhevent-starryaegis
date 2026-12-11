import React, { useEffect, useRef } from 'react';

/* ============================================================================
   CONFIGURABLE CONSTANTS (tweak particle count, size, alpha, speed, color)
   ============================================================================ */
export const PARTICLE_CONFIG = {
  moteCount: 74,                // Crisp 1-3px glowing cyan-white motes
  minMoteDiameterPx: 1,
  maxMoteDiameterPx: 3,
  moteColorRgb: '210, 245, 255',// White-cyan rgba(210, 245, 255, α), no green
  moteMinAlpha: 0.25,
  moteMaxAlpha: 0.85,
  minFallSpeed: 0.08,
  maxFallSpeed: 0.34,

  // Only 3-4 subtle large bokeh orbs with α <= 0.15
  bokehCount: 4,
  bokehMinRadiusPx: 14,
  bokehMaxRadiusPx: 28,
  bokehMaxAlpha: 0.15,
  bokehColorRgb: '210, 245, 255',

  avoidCenterFace: true,
};

interface Particle {
  kind: 'mote' | 'bokeh';
  x: number;
  y: number;
  z: number;
  radius: number;
  vx: number;
  vy: number;
  swayAmp: number;
  swaySpeed: number;
  twinklePhase: number;
  twinkleSpeed: number;
  baseAlpha: number;
}

interface ParticleCanvasProps {
  avoidCenterFace?: boolean;
}

// Pre-render reusable radial glow sprite once to avoid creating gradients every frame
function createGlowSprite(size: number, colorRgb: string, softCore: boolean): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const sCtx = sprite.getContext('2d');
  if (!sCtx) return sprite;

  const half = size / 2;
  const grad = sCtx.createRadialGradient(half, half, 0, half, half, half);
  if (softCore) {
    grad.addColorStop(0, `rgba(${colorRgb}, 1)`);
    grad.addColorStop(0.65, `rgba(${colorRgb}, 0.5)`);
    grad.addColorStop(1, `rgba(${colorRgb}, 0)`);
  } else {
    grad.addColorStop(0, 'rgba(240, 250, 255, 1)');
    grad.addColorStop(0.24, `rgba(${colorRgb}, 0.85)`);
    grad.addColorStop(0.45, `rgba(${colorRgb}, 0.4)`);
    grad.addColorStop(1, `rgba(${colorRgb}, 0)`);
  }

  sCtx.fillStyle = grad;
  sCtx.beginPath();
  sCtx.arc(half, half, half, 0, Math.PI * 2);
  sCtx.fill();
  return sprite;
}

export const ParticleCanvas: React.FC<ParticleCanvasProps> = ({
  avoidCenterFace = PARTICLE_CONFIG.avoidCenterFace,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const moteSprite = createGlowSprite(48, PARTICLE_CONFIG.moteColorRgb, false);
    const bokehSprite = createGlowSprite(64, PARTICLE_CONFIG.bokehColorRgb, true);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let animationId = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    // Face avoidance ellipse centered over the character's face
    const getFaceFade = (x: number, y: number): number => {
      if (!avoidCenterFace) return 1;
      const cx = width * 0.505;
      const cy = height * 0.295;
      const rx = Math.max(120, width * (width < 768 ? 0.27 : 0.18));
      const ry = Math.max(130, height * 0.22);
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const distSq = dx * dx + dy * dy;
      if (distSq <= 0.45) return 0.04;
      if (distSq >= 1.35) return 1;
      return 0.04 + 0.96 * ((distSq - 0.45) / 0.9);
    };

    // Pick spawn position biased away from center face region
    const pickSpawnPos = (randomY: boolean): { x: number; y: number } => {
      for (let attempt = 0; attempt < 10; attempt++) {
        const x = Math.random() * width;
        const y = randomY ? Math.random() * height : -8 - Math.random() * 40;
        if (getFaceFade(x, y) > 0.72 || attempt === 9) {
          return { x, y };
        }
      }
      return { x: Math.random() * width * 0.25, y: Math.random() * height };
    };

    const createMote = (randomY = true): Particle => {
      const z = 0.25 + Math.random() * 0.75;
      const pos = pickSpawnPos(randomY);
      const minR = PARTICLE_CONFIG.minMoteDiameterPx / 2;
      const maxR = PARTICLE_CONFIG.maxMoteDiameterPx / 2;
      return {
        kind: 'mote',
        x: pos.x,
        y: pos.y,
        z,
        radius: minR + z * (maxR - minR),
        vx: (Math.random() - 0.5) * 0.14 * z,
        vy:
          PARTICLE_CONFIG.minFallSpeed +
          z * (PARTICLE_CONFIG.maxFallSpeed - PARTICLE_CONFIG.minFallSpeed),
        swayAmp: 0.14 + z * 0.28,
        swaySpeed: 0.0007 + Math.random() * 0.001,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.0014 + Math.random() * 0.0022,
        baseAlpha:
          PARTICLE_CONFIG.moteMinAlpha +
          z * (PARTICLE_CONFIG.moteMaxAlpha - PARTICLE_CONFIG.moteMinAlpha),
      };
    };

    const createBokeh = (randomY = true): Particle => {
      const pos = pickSpawnPos(randomY);
      const r =
        PARTICLE_CONFIG.bokehMinRadiusPx +
        Math.random() *
          (PARTICLE_CONFIG.bokehMaxRadiusPx - PARTICLE_CONFIG.bokehMinRadiusPx);
      return {
        kind: 'bokeh',
        x: pos.x,
        y: pos.y,
        z: 0.4,
        radius: r,
        vx: (Math.random() - 0.5) * 0.06,
        vy: 0.04 + Math.random() * 0.06,
        swayAmp: 0.12,
        swaySpeed: 0.0005 + Math.random() * 0.0004,
        twinklePhase: Math.random() * Math.PI * 2,
        twinkleSpeed: 0.0008 + Math.random() * 0.0008,
        baseAlpha: PARTICLE_CONFIG.bokehMaxAlpha * (0.65 + Math.random() * 0.35),
      };
    };

    const particles: Particle[] = [
      ...Array.from({ length: PARTICLE_CONFIG.moteCount }, () => createMote(true)),
      ...Array.from({ length: PARTICLE_CONFIG.bokehCount }, () => createBokeh(true)),
    ];

    const drawMote = (p: Particle, time: number) => {
      const faceFade = getFaceFade(p.x, p.y);
      if (faceFade <= 0.05) return;

      const twinkle =
        0.28 + 0.72 * (0.5 + 0.5 * Math.sin(time * p.twinkleSpeed + p.twinklePhase));
      const alpha = Math.min(1, p.baseAlpha * twinkle * faceFade);
      const glowRadius = p.radius * 3.4;

      ctx.globalAlpha = alpha;
      ctx.drawImage(
        moteSprite,
        p.x - glowRadius,
        p.y - glowRadius,
        glowRadius * 2,
        glowRadius * 2
      );
    };

    const drawBokeh = (p: Particle, time: number) => {
      const faceFade = getFaceFade(p.x, p.y);
      if (faceFade <= 0.05) return;

      const pulse =
        0.6 + 0.4 * (0.5 + 0.5 * Math.sin(time * p.twinkleSpeed + p.twinklePhase));
      const alpha = Math.min(PARTICLE_CONFIG.bokehMaxAlpha, p.baseAlpha * pulse * faceFade);

      ctx.globalAlpha = alpha;
      ctx.drawImage(
        bokehSprite,
        p.x - p.radius,
        p.y - p.radius,
        p.radius * 2,
        p.radius * 2
      );
    };

    let lastTime = performance.now();

    const renderFrame = (now: number) => {
      if (document.hidden) {
        animationId = 0;
        return;
      }

      const dt = Math.min((now - lastTime) / 16.67, 2.5);
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          p.y += p.vy * dt;
          p.x += (p.vx + Math.sin(now * p.swaySpeed + p.twinklePhase) * p.swayAmp * 0.4) * dt;

          if (avoidCenterFace) {
            const cx = width * 0.505;
            const cy = height * 0.295;
            const dx = p.x - cx;
            const dy = p.y - cy;
            const normDist = Math.hypot(dx / (width * 0.18), dy / (height * 0.2));
            if (normDist < 1.0 && normDist > 0.01) {
              p.x += (dx / normDist) * 0.14 * dt;
            }
          }

          if (p.y > height + p.radius * 2) {
            particles[i] = p.kind === 'mote' ? createMote(false) : createBokeh(false);
          } else if (p.x < -p.radius * 2) {
            p.x = width + p.radius;
          } else if (p.x > width + p.radius * 2) {
            p.x = -p.radius;
          }
        }

        if (p.kind === 'mote') {
          drawMote(p, now);
        } else {
          drawBokeh(p, now);
        }
      }

      ctx.globalAlpha = 1;

      if (!reducedMotion) {
        animationId = window.requestAnimationFrame(renderFrame);
      }
    };

    const handleVisibility = () => {
      if (!document.hidden && !reducedMotion && animationId === 0) {
        lastTime = performance.now();
        animationId = window.requestAnimationFrame(renderFrame);
      }
    };

    animationId = window.requestAnimationFrame(renderFrame);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [avoidCenterFace]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
    />
  );
};
