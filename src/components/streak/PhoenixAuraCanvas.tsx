import React, { useEffect, useRef } from 'react';

interface PhoenixAuraCanvasProps {
  /** 'full' for hero/profile headers, 'compact' for leaderboard plates and chat bubbles. */
  variant?: 'full' | 'compact';
  className?: string;
  opacity?: number;
}

interface EmberFeather {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  width: number;
  phase: number;
  hue: 'gold' | 'crimson' | 'white' | 'amber';
  alpha: number;
}

const HUE_STOPS: Record<EmberFeather['hue'], [string, string, string]> = {
  gold: ['rgba(255, 232, 238, 1)', 'rgba(255, 23, 68, 0.94)', 'rgba(136, 19, 55, 0)'],
  amber: ['rgba(254, 205, 211, 0.96)', 'rgba(225, 29, 72, 0.88)', 'rgba(107, 0, 20, 0)'],
  crimson: ['rgba(253, 164, 175, 0.92)', 'rgba(244, 63, 94, 0.85)', 'rgba(136, 19, 55, 0)'],
  white: ['rgba(255, 255, 255, 1)', 'rgba(255, 77, 109, 0.9)', 'rgba(190, 18, 60, 0)'],
};

/**
 * 30-Day Streak Tier: "عنقاء خالدة" (Eternal Cosmic Phoenix)
 * GPU-friendly 2D shader-style canvas with rotating eclipse corona rings,
 * sweeping crimson/molten-gold flame ribbons, and rising phoenix plume sparks.
 */
export const PhoenixAuraCanvas: React.FC<PhoenixAuraCanvasProps> = ({
  variant = 'full',
  className = 'w-full h-full pointer-events-none',
  opacity = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const isFull = variant === 'full';
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isLite = document.documentElement.classList.contains('fx-lite');
    const dpr = Math.min(window.devicePixelRatio || 1, isFull ? 1.25 : 1);

    let width = 0;
    let height = 0;
    let rafId = 0;
    let visible = true;
    const startTime = performance.now();

    const featherCount = isLite ? (isFull ? 8 : 4) : isFull ? 26 : 10;
    const hues: EmberFeather['hue'][] = ['gold', 'amber', 'crimson', 'white'];
    const feathers: EmberFeather[] = Array.from({ length: featherCount }, (_, i) => ({
      x: ((i * 31 + 11) % 100) / 100,
      y: ((i * 47 + 19) % 100) / 100,
      vx: (((i * 17) % 10) - 4.5) * 0.004,
      vy: (isFull ? 0.048 : 0.06) + (i % 5) * 0.012,
      len: isFull ? 10 + (i % 5) * 5 : 6 + (i % 3) * 3,
      width: isFull ? 2 + (i % 3) * 0.9 : 1.5 + (i % 2) * 0.7,
      phase: i * 1.19,
      hue: hues[i % hues.length],
      alpha: 0.5 + (i % 4) * 0.13,
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              visible = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(canvas);

    const drawRibbon = (
      t: number,
      yRatio: number,
      amp: number,
      freq: number,
      speed: number,
      thickness: number,
      cStart: string,
      cMid: string,
      cEnd: string
    ) => {
      const yBase = height * yRatio;
      const step = Math.max(10, width / (isFull ? 26 : 14));
      ctx.save();
      ctx.beginPath();
      for (let x = -step; x <= width + step; x += step) {
        const nx = (x / width) * Math.PI * 2;
        const y =
          yBase +
          Math.sin(nx * freq + t * speed) * amp +
          Math.cos(nx * (freq * 0.65) - t * speed * 1.25) * (amp * 0.48);
        if (x <= 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const grad = ctx.createLinearGradient(0, yBase - amp * 2, width, yBase + amp * 2);
      grad.addColorStop(0, cStart);
      grad.addColorStop(0.5, cMid);
      grad.addColorStop(1, cEnd);

      ctx.strokeStyle = grad;
      ctx.lineWidth = thickness * 2.2;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.24;
      ctx.stroke();

      ctx.lineWidth = thickness * 0.72;
      ctx.globalAlpha = 0.58;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 228, 235, 0.78)';
      ctx.lineWidth = Math.max(1, thickness * 0.18);
      ctx.globalAlpha = 0.44;
      ctx.stroke();
      ctx.restore();
    };

    const drawEclipseCorona = (t: number) => {
      const cx = width * 0.5;
      const cy = isFull ? height * 0.34 : height * 0.5;
      const radius = Math.min(width, height) * (isFull ? 0.28 : 0.42);

      // Deep scarlet-crimson eclipse aura wash
      const halo = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 2.2);
      halo.addColorStop(0, 'rgba(255, 196, 210, 0.34)');
      halo.addColorStop(0.32, 'rgba(255, 23, 68, 0.25)');
      halo.addColorStop(0.65, 'rgba(159, 18, 57, 0.18)');
      halo.addColorStop(1, 'rgba(88, 0, 20, 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, width, height);

      if (!isFull) return;

      // Dual counter-rotating crimson eclipse rings
      ctx.save();
      ctx.translate(cx, cy);

      ctx.rotate(t * 0.32);
      ctx.strokeStyle = 'rgba(253, 164, 175, 0.36)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([radius * 0.55, radius * 0.22, radius * 0.18, radius * 0.26]);
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting twin scarlet flare nodes on outer ring
      for (let k = 0; k < 2; k++) {
        const ang = k * Math.PI;
        const fx = Math.cos(ang) * radius;
        const fy = Math.sin(ang) * radius;
        const nodeG = ctx.createRadialGradient(fx, fy, 0, fx, fy, 11);
        nodeG.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
        nodeG.addColorStop(0.4, 'rgba(255, 45, 85, 0.8)');
        nodeG.addColorStop(1, 'rgba(190, 18, 60, 0)');
        ctx.fillStyle = nodeG;
        ctx.beginPath();
        ctx.arc(fx, fy, 11, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.rotate(-t * 0.78);
      ctx.strokeStyle = 'rgba(255, 23, 68, 0.38)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([radius * 0.34, radius * 0.28]);
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    };

    const drawFrame = (now: number) => {
      if (!width || !height) return;
      const t = (now - startTime) * 0.001;

      ctx.clearRect(0, 0, width, height);

      // Rich obsidian-scarlet vignette base
      const base = ctx.createLinearGradient(0, 0, width, height);
      base.addColorStop(0, 'rgba(107, 0, 20, 0.38)');
      base.addColorStop(0.5, 'rgba(20, 6, 12, 0.12)');
      base.addColorStop(1, 'rgba(190, 18, 60, 0.3)');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      drawEclipseCorona(t);

      if (isFull) {
        drawRibbon(
          t,
          0.32,
          height * 0.075,
          1.4,
          0.85,
          height * 0.055,
          'rgba(190, 18, 60, 0.88)',
          'rgba(255, 77, 109, 0.95)',
          'rgba(159, 18, 57, 0.8)'
        );
        drawRibbon(
          t,
          0.62,
          height * 0.065,
          1.75,
          -0.7,
          height * 0.042,
          'rgba(225, 29, 72, 0.85)',
          'rgba(255, 214, 222, 0.95)',
          'rgba(190, 18, 60, 0.82)'
        );
      } else {
        drawRibbon(
          t,
          0.52,
          height * 0.2,
          1.3,
          0.9,
          Math.max(4, height * 0.14),
          'rgba(190, 18, 60, 0.9)',
          'rgba(255, 23, 68, 0.95)',
          'rgba(251, 113, 133, 0.88)'
        );
      }

      // Rising Phoenix plume embers
      for (const f of feathers) {
        const pyRatio = ((f.y - t * f.vy) % 1.2 + 1.2) % 1.2 - 0.1;
        const sway = Math.sin(t * 1.6 + f.phase) * (isFull ? 16 : 6);
        const px = ((f.x + Math.sin(t * 0.4 + f.phase) * 0.025 + 1) % 1) * width + sway;
        const py = pyRatio * height;
        const stops = HUE_STOPS[f.hue];
        const pulse = 0.65 + 0.35 * Math.sin(t * 2.8 + f.phase);
        const alpha = f.alpha * pulse;

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-0.18 + Math.sin(t * 1.4 + f.phase) * 0.22);
        ctx.globalAlpha = alpha;

        const trail = ctx.createLinearGradient(0, -f.len, 0, f.len);
        trail.addColorStop(0, stops[0]);
        trail.addColorStop(0.45, stops[1]);
        trail.addColorStop(1, stops[2]);

        ctx.fillStyle = trail;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.width, f.len, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    };

    if (reducedMotion || isLite) {
      drawFrame(startTime + 1200);
      return () => {
        ro?.disconnect();
        io?.disconnect();
      };
    }

    let lastTick = 0;
    const minInterval = isFull ? 1000 / 45 : 1000 / 30;
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (!visible || document.hidden) return;
      if (now - lastTick < minInterval) return;
      lastTick = now;
      drawFrame(now);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={className}
      style={{ opacity, display: 'block' }}
    />
  );
};

export default PhoenixAuraCanvas;
