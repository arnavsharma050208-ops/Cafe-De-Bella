import { useEffect, useRef } from 'react';

interface SteamParticle {
  x: number;
  y: number;
  baseX: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  maxOpacity: number;
}

interface CoffeeSteamCanvasProps {
  intensity?: 'subtle' | 'warm';
  className?: string;
}

export function CoffeeSteamCanvas({
  intensity = 'warm',
  className = '',
}: CoffeeSteamCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mediaQuery.matches) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let animationFrameId = 0;

    const updateSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    updateSize();

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
    });
    resizeObserver.observe(canvas);

    const particleCount = intensity === 'warm' ? 18 : 11;
    const baseOpacity = intensity === 'warm' ? 0.16 : 0.09;

    const createParticle = (staggerLife = false): SteamParticle => {
      const w = width || 480;
      const h = height || 360;
      const baseX = w * (0.42 + Math.random() * 0.16);
      const maxLife = 150 + Math.random() * 110;
      const life = staggerLife ? Math.random() * maxLife : 0;
      const startY = h * (0.56 + Math.random() * 0.1);
      const vy = -(0.28 + Math.random() * 0.32);

      return {
        x: baseX,
        y: startY + (staggerLife ? vy * life : 0),
        baseX,
        vx: (Math.random() - 0.5) * 0.14,
        vy,
        radius: 12 + Math.random() * 10,
        maxRadius: 34 + Math.random() * 22,
        life,
        maxLife,
        swayAmp: 6 + Math.random() * 10,
        swayFreq: 0.018 + Math.random() * 0.015,
        phase: Math.random() * Math.PI * 2,
        maxOpacity: baseOpacity * (0.7 + Math.random() * 0.5),
      };
    };

    const particles: SteamParticle[] = Array.from({ length: particleCount }, () =>
      createParticle(true)
    );

    const render = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.life += 1;

        if (p.life >= p.maxLife || p.y < -p.maxRadius) {
          particles[i] = createParticle(false);
          continue;
        }

        const progress = p.life / p.maxLife;
        p.baseX += p.vx;
        p.x = p.baseX + Math.sin(p.life * p.swayFreq + p.phase) * p.swayAmp;
        p.y += p.vy;

        const currentRadius = p.radius + (p.maxRadius - p.radius) * progress;
        const alpha = Math.sin(progress * Math.PI) * p.maxOpacity;

        if (alpha <= 0.002) continue;

        const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, currentRadius);
        gradient.addColorStop(0, `rgba(255, 252, 247, ${alpha})`);
        gradient.addColorStop(0.5, `rgba(250, 246, 238, ${alpha * 0.45})`);
        gradient.addColorStop(1, 'rgba(250, 246, 238, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      animationFrameId = window.requestAnimationFrame(render);
    };

    animationFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
