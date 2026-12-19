import { useTheme } from '../context/ThemeContext';

export function AmbientBackdrop({ dense = false }: { dense?: boolean }) {
  const { isDark } = useTheme();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      style={{
        backgroundColor: isDark ? '#080F1F' : '#F6F8FC',
        contain: 'strict',
        transform: 'translateZ(0)',
      }}
    >
      {/* Pure multi-stop radial mesh wash — zero GPU blur pass cost */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: isDark
            ? [
                'radial-gradient(circle 640px at 8% 4%, rgba(59,130,246,0.16) 0%, rgba(59,130,246,0.05) 42%, transparent 72%)',
                'radial-gradient(circle 540px at 52% 10%, rgba(56,189,248,0.1) 0%, transparent 70%)',
                'radial-gradient(circle 600px at 90% 28%, rgba(139,92,246,0.14) 0%, transparent 72%)',
                'radial-gradient(circle 580px at 84% 86%, rgba(22,214,176,0.11) 0%, transparent 72%)',
              ].join(', ')
            : [
                'radial-gradient(circle 720px at 10% 0%, rgba(29,78,216,0.075) 0%, rgba(29,78,216,0.025) 44%, transparent 74%)',
                'radial-gradient(circle 620px at 88% 8%, rgba(15,118,110,0.065) 0%, transparent 70%)',
                'radial-gradient(circle 660px at 50% 96%, rgba(100,116,139,0.06) 0%, transparent 72%)',
              ].join(', '),
        }}
      />

      {/* Crisp static coordinate grid (no per-frame repaint) */}
      <div className={isDark ? 'civix-grid-bg absolute inset-0 opacity-45' : 'civix-grid-bg absolute inset-0 opacity-65'} />

      {/* Subtle dot matrix layer */}
      {dense && (
        <div
          className={isDark ? 'civix-dot-bg absolute inset-0 opacity-24' : 'civix-dot-bg absolute inset-0 opacity-40'}
          style={{
            maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 78%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 25%, transparent 78%)',
          }}
        />
      )}

      {/* Subtle edge vignette to preserve crisp framing */}
      <div
        className="absolute inset-0"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse at center, transparent 44%, rgba(6,11,24,0.46) 100%)'
            : 'radial-gradient(ellipse at center, transparent 58%, rgba(148,163,184,0.12) 100%)',
        }}
      />
    </div>
  );
}
