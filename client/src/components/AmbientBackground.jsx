import { useEffect, useState } from 'react';

const PALETTES = [
  // 1. Crimson + Deep Plum + Obsidian Rose (cohesive with Virello crimson accents)
  {
    name: 'crimson-plum',
    light: ['rgba(200, 30, 36, 0.14)', 'rgba(190, 24, 93, 0.14)', 'rgba(126, 34, 206, 0.12)'],
    dark: ['rgba(200, 30, 36, 0.22)', 'rgba(136, 19, 55, 0.24)', 'rgba(88, 28, 135, 0.2)'],
  },
  // 2. Champagne Gold + Warm Ember + Crimson
  {
    name: 'gold-ember-crimson',
    light: ['rgba(212, 175, 55, 0.16)', 'rgba(234, 88, 12, 0.13)', 'rgba(200, 30, 36, 0.14)'],
    dark: ['rgba(212, 175, 55, 0.16)', 'rgba(194, 65, 12, 0.18)', 'rgba(200, 30, 36, 0.2)'],
  },
  // 3. Emerald + Deep Teal + Slate Indigo
  {
    name: 'emerald-teal',
    light: ['rgba(16, 185, 129, 0.15)', 'rgba(20, 184, 166, 0.15)', 'rgba(99, 102, 241, 0.14)'],
    dark: ['rgba(16, 185, 129, 0.16)', 'rgba(13, 148, 136, 0.18)', 'rgba(79, 70, 229, 0.16)'],
  },
  // 4. Violet + Magenta + Rose
  {
    name: 'violet-magenta-rose',
    light: ['rgba(139, 92, 246, 0.16)', 'rgba(217, 70, 239, 0.14)', 'rgba(244, 63, 94, 0.14)'],
    dark: ['rgba(124, 58, 237, 0.2)', 'rgba(192, 38, 211, 0.17)', 'rgba(225, 29, 72, 0.2)'],
  },
];

const CYCLE_INTERVAL_MS = 6500;

export function AmbientBackground({ darkMode }) {
  const [paletteIndex, setPaletteIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    const timer = setInterval(() => {
      setPaletteIndex((prev) => (prev + 1) % PALETTES.length);
    }, CYCLE_INTERVAL_MS);

    return () => clearInterval(timer);
  }, []);

  const palette = PALETTES[paletteIndex];
  const colors = darkMode ? palette.dark : palette.light;

  const orbTransition = 'background-color 3200ms ease-in-out';

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        className="absolute -left-28 -top-28 h-[28rem] w-[28rem] rounded-full blur-3xl"
        style={{ backgroundColor: colors[0], transition: orbTransition }}
      />
      <div
        className="absolute -right-24 top-20 h-[30rem] w-[30rem] rounded-full blur-3xl"
        style={{ backgroundColor: colors[1], transition: orbTransition }}
      />
      <div
        className="absolute bottom-[-8rem] left-1/3 h-[26rem] w-[26rem] rounded-full blur-3xl"
        style={{ backgroundColor: colors[2], transition: orbTransition }}
      />
    </div>
  );
}
