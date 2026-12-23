import React, { useEffect, useRef } from 'react';
import { pianoEngine } from '../audio/pianoEngine';

interface AudioVisualizerProps {
  /** Subtle tint variant: 'sky' (default), 'amber', 'emerald', 'violet' */
  accent?: 'sky' | 'amber' | 'emerald' | 'violet';
  className?: string;
}

const ACCENT_RGB: Record<
  NonNullable<AudioVisualizerProps['accent']>,
  [string, string]
> = {
  sky: ['56, 189, 248', '167, 139, 250'],
  amber: ['251, 191, 36', '244, 162, 97'],
  emerald: ['52, 211, 153', '56, 189, 248'],
  violet: ['167, 139, 250', '56, 189, 248'],
};

/**
 * Refined acoustic harmonic wave visualizer (inspired by Loopy Pro & Apple Music Classical).
 * Taps pianoEngine's Web Audio AnalyserNode to render organic, low-fatigue harmonic ribbons
 * that breathe strictly with real piano string resonance.
 */
export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  accent = 'sky',
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let timeData: Uint8Array<ArrayBuffer> | null = null;
    let smoothEnergy = 0;
    let phase = 0;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const midY = h * 0.5;
      ctx.clearRect(0, 0, w, h);

      const analyser = pianoEngine.getAnalyser();
      let rms = 0;
      if (analyser) {
        if (!timeData || timeData.length !== analyser.fftSize) {
          timeData = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        analyser.getByteTimeDomainData(timeData);
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const v = (timeData[i] - 128) / 128;
          sumSq += v * v;
        }
        rms = Math.sqrt(sumSq / timeData.length);
      }

      // Smooth acoustic envelope (fast attack, graceful piano decay)
      const targetEnergy = Math.min(1, rms * 5.2);
      smoothEnergy +=
        (targetEnergy - smoothEnergy) * (targetEnergy > smoothEnergy ? 0.32 : 0.08);
      phase += prefersReducedMotion ? 0 : 0.018 + smoothEnergy * 0.06;

      const [primaryRgb, secondaryRgb] = ACCENT_RGB[accent];
      const baseAlpha = 0.1 + smoothEnergy * 0.42;

      // Draw 2 soft harmonic ribbons with Hanning-window edge fade
      for (let ribbon = 0; ribbon < 2; ribbon++) {
        ctx.beginPath();
        const samples = 64;
        for (let i = 0; i <= samples; i++) {
          const t = i / samples;
          const x = t * w;
          // Smooth window tapering to 0 at left & right edges
          const env = Math.sin(t * Math.PI);
          const envSmooth = env * env;

          let waveOffset = 0;
          if (timeData && smoothEnergy > 0.015) {
            const idx = Math.min(
              timeData.length - 1,
              Math.floor(t * (timeData.length - 1))
            );
            const raw = (timeData[idx] - 128) / 128;
            const harmonic =
              Math.sin(t * Math.PI * (ribbon === 0 ? 3 : 5) + phase * (ribbon === 0 ? 1 : -1.3)) *
              smoothEnergy *
              0.22;
            waveOffset = (raw * (ribbon === 0 ? 1.55 : -1.05) + harmonic) * (h * 0.42) * envSmooth;
          } else {
            // Ultra-subtle ambient breathing line when silent
            waveOffset =
              Math.sin(t * Math.PI * 2 + phase + ribbon * 1.4) *
              (h * 0.035) *
              envSmooth;
          }

          const y = midY + waveOffset;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        const grad = ctx.createLinearGradient(0, 0, w, 0);
        const rgb = ribbon === 0 ? primaryRgb : secondaryRgb;
        grad.addColorStop(0, `rgba(${rgb}, 0)`);
        grad.addColorStop(0.2, `rgba(${rgb}, ${baseAlpha * (ribbon === 0 ? 0.9 : 0.55)})`);
        grad.addColorStop(0.5, `rgba(${rgb}, ${baseAlpha * (ribbon === 0 ? 1 : 0.68)})`);
        grad.addColorStop(0.8, `rgba(${rgb}, ${baseAlpha * (ribbon === 0 ? 0.9 : 0.55)})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = (ribbon === 0 ? 1.75 : 1.15) * dpr;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [accent]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none w-full h-full block ${className}`}
    />
  );
};
