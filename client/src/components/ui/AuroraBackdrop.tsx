interface AuroraBackdropProps {
  intensity?: 'subtle' | 'vivid';
  className?: string;
}

/**
 * Pure CSS/SVG floodlight aurora glow (zero WebGL overhead) tuned for high score contrast.
 */
export function AuroraBackdrop({
  intensity = 'subtle',
  className = '',
}: AuroraBackdropProps) {
  const opacityClass = intensity === 'vivid' ? 'opacity-100' : 'opacity-65';

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${opacityClass} ${className}`}
    >
      <div
        className="animate-aurora-a absolute -top-24 -left-20 h-64 w-64 rounded-full blur-3xl sm:h-80 sm:w-80"
        style={{
          background:
            'radial-gradient(circle, rgba(14,165,233,0.34) 0%, rgba(14,165,233,0) 70%)',
        }}
      />
      <div
        className="animate-aurora-b absolute -top-20 -right-16 h-64 w-64 rounded-full blur-3xl sm:h-80 sm:w-80"
        style={{
          background:
            'radial-gradient(circle, rgba(16,185,129,0.28) 0%, rgba(16,185,129,0) 70%)',
        }}
      />
      <div
        className="animate-aurora-a absolute -bottom-28 left-1/3 h-60 w-72 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(139,92,246,0.24) 0%, rgba(139,92,246,0) 70%)',
        }}
      />
      <div
        className="animate-aurora-b absolute right-1/4 -bottom-20 h-44 w-44 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(245,158,11,0.12) 0%, rgba(245,158,11,0) 72%)',
        }}
      />
    </div>
  );
}
