import { useEffect, useState } from 'react';

type ShinyTone = 'emerald' | 'gold' | 'sky' | 'violet';

interface ShinyTextProps {
  text: string;
  className?: string;
  tone?: ShinyTone;
  disabled?: boolean;
}

const SOLID_TONE_CLASS: Record<ShinyTone, string> = {
  emerald: 'text-neon-emerald-bright',
  gold: 'text-neon-gold',
  sky: 'text-neon-sky-bright',
  violet: 'text-neon-violet-bright',
};

const GRADIENT_TONE_CLASS: Record<ShinyTone, string> = {
  emerald: 'from-neon-emerald via-white to-neon-emerald-bright',
  gold: 'from-neon-amber via-amber-100 to-neon-gold',
  sky: 'from-neon-sky via-sky-100 to-neon-sky-bright',
  violet: 'from-neon-violet via-violet-100 to-neon-violet-bright',
};

export function ShinyText({
  text,
  className = '',
  tone = 'emerald',
  disabled = false,
}: ShinyTextProps) {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  if (disabled || prefersReducedMotion) {
    return (
      <span className={`${SOLID_TONE_CLASS[tone]} ${className}`}>{text}</span>
    );
  }

  return (
    <span
      className={`animate-shiny-sheen bg-gradient-to-r bg-clip-text text-transparent ${GRADIENT_TONE_CLASS[tone]} ${className}`}
    >
      {text}
    </span>
  );
}
