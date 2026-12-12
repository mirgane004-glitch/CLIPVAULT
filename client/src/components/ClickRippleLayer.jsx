import { useEffect, useRef } from 'react';

const RIPPLE_COLORS = [
  { ring: 'rgba(244, 63, 94, 0.42)', glow: 'rgba(244, 63, 94, 0.18)' },   // rose
  { ring: 'rgba(139, 92, 246, 0.42)', glow: 'rgba(139, 92, 246, 0.18)' }, // violet
  { ring: 'rgba(6, 182, 212, 0.42)', glow: 'rgba(6, 182, 212, 0.16)' },   // cyan
  { ring: 'rgba(217, 70, 239, 0.4)', glow: 'rgba(217, 70, 239, 0.16)' },  // fuchsia
  { ring: 'rgba(56, 189, 248, 0.42)', glow: 'rgba(56, 189, 248, 0.16)' }, // sky
];

const INTERACTIVE_SELECTOR = 'button, a, input, textarea, select, [role="button"]';

// Concentric wave rings emitted per water impact
const WATER_WAVES = [
  { size: 420, delay: 0, duration: 1550, startScale: 0.08, peakOpacity: 0.85, stroke: 2, withGlow: true },
  { size: 340, delay: 160, duration: 1750, startScale: 0.08, peakOpacity: 0.65, stroke: 1.5, withGlow: false },
  { size: 250, delay: 320, duration: 1850, startScale: 0.08, peakOpacity: 0.45, stroke: 1, withGlow: false },
];

export function ClickRippleLayer() {
  const containerRef = useRef(null);
  const colorIndexRef = useRef(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    function handlePointerDown(e) {
      if (e.button !== undefined && e.button !== 0) return;

      const target = e.target;
      if (target instanceof Element && target.closest(INTERACTIVE_SELECTOR)) {
        return;
      }

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const palette = RIPPLE_COLORS[colorIndexRef.current % RIPPLE_COLORS.length];
      colorIndexRef.current += 1;

      // Bound active nodes during rapid clicking
      while (container.childElementCount >= 24) {
        container.firstElementChild?.remove();
      }

      const waves = reducedMotion ? [WATER_WAVES[0]] : WATER_WAVES;

      for (const wave of waves) {
        const ring = document.createElement('span');
        ring.style.position = 'fixed';
        ring.style.left = `${e.clientX}px`;
        ring.style.top = `${e.clientY}px`;
        ring.style.width = `${wave.size}px`;
        ring.style.height = `${wave.size}px`;
        ring.style.borderRadius = '9999px';
        ring.style.pointerEvents = 'none';
        ring.style.willChange = 'transform, opacity';
        ring.style.boxShadow = `inset 0 0 0 ${wave.stroke}px ${palette.ring}, 0 0 18px ${palette.glow}`;

        if (wave.withGlow) {
          ring.style.background = `radial-gradient(circle, ${palette.glow} 0%, transparent 65%)`;
        }

        container.appendChild(ring);

        const keyframes = reducedMotion
          ? [
              { transform: 'translate3d(-50%, -50%, 0) scale(0.92)', opacity: 0.4 },
              { transform: 'translate3d(-50%, -50%, 0) scale(1)', opacity: 0 },
            ]
          : [
              { transform: `translate3d(-50%, -50%, 0) scale(${wave.startScale})`, opacity: wave.peakOpacity },
              { transform: 'translate3d(-50%, -50%, 0) scale(0.55)', opacity: wave.peakOpacity * 0.55, offset: 0.45 },
              { transform: 'translate3d(-50%, -50%, 0) scale(1)', opacity: 0 },
            ];

        const animation = ring.animate(keyframes, {
          duration: reducedMotion ? 260 : wave.duration,
          delay: reducedMotion ? 0 : wave.delay,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'both',
        });

        animation.onfinish = () => ring.remove();
        animation.oncancel = () => ring.remove();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] overflow-hidden"
    />
  );
}
