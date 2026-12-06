import { useEffect, useRef } from 'react';
import type { ApiSiteEffectIntensity, ApiSiteEffectType } from '../services/api';

const COUNTS: Record<ApiSiteEffectIntensity, number> = {
  low: 24,
  medium: 40,
  high: 64,
};

type Particle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  a: number;
  hue: number;
};

interface SiteEffectsPreviewProps {
  show: boolean;
  effectType: ApiSiteEffectType;
  intensity: ApiSiteEffectIntensity;
}

/**
 * Lightweight canvas preview of allowlisted presets (mirrors web SeasonalOverlay).
 * Not imported from frontend/web — repos stay independent.
 */
export function SiteEffectsPreview({ show, effectType, intensity }: SiteEffectsPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!show || effectType === 'none') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const w = 480;
    const h = 220;
    canvas.width = w;
    canvas.height = h;

    const rising = effectType === 'lanterns' || effectType === 'hearts';
    const particles: Particle[] = Array.from({ length: COUNTS[intensity] }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: effectType === 'lanterns' ? 3 + Math.random() * 4 : 1.2 + Math.random() * 2.4,
      vx: (Math.random() - 0.5) * (effectType === 'confetti' ? 1.2 : 0.4),
      vy: rising ? -(0.25 + Math.random() * 0.5) : 0.35 + Math.random() * 0.9,
      a: 0.4 + Math.random() * 0.4,
      hue:
        effectType === 'hearts'
          ? 340
          : effectType === 'lanterns'
            ? 40
            : effectType === 'confetti'
              ? Math.random() * 360
              : effectType === 'sparkle'
                ? 48
                : 200,
    }));

    let raf = 0;
    let running = true;
    const tick = () => {
      if (!running) return;
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, w, h);
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y > h + 8) {
          p.y = -8;
          p.x = Math.random() * w;
        } else if (p.y < -12) {
          p.y = h + 8;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 8;
        if (p.x > w + 10) p.x = -8;
        ctx.globalAlpha = p.a;
        if (effectType === 'confetti') {
          ctx.fillStyle = `hsl(${p.hue} 85% 58%)`;
          ctx.fillRect(p.x, p.y, p.r * 1.8, p.r * 0.9);
        } else if (effectType === 'sparkle') {
          ctx.fillStyle = `hsl(${p.hue} 90% 75%)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.7, 0, Math.PI * 2);
          ctx.fill();
        } else if (effectType === 'lanterns') {
          ctx.fillStyle = `hsla(${p.hue}, 90%, 65%, 0.8)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (effectType === 'hearts') {
          ctx.fillStyle = `hsl(${p.hue} 75% 62%)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255,255,255,0.95)';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
    };
  }, [show, effectType, intensity]);

  return (
    <canvas
      ref={canvasRef}
      width={480}
      height={220}
      style={{
        width: '100%',
        maxWidth: 480,
        height: 'auto',
        borderRadius: 8,
        display: 'block',
        background: '#1a1a2e',
      }}
      aria-hidden="true"
    />
  );
}
