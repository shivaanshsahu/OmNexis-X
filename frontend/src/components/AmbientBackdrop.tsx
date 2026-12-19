export function AmbientBackdrop({ dense = false }: { dense?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#080F1F]"
      style={{ contain: 'strict', transform: 'translateZ(0)' }}
    >
      {/* Pure multi-stop radial aurora gradients — zero GPU blur pass cost */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: [
            'radial-gradient(circle 640px at 8% 4%, rgba(52,120,246,0.24) 0%, rgba(52,120,246,0.08) 42%, transparent 72%)',
            'radial-gradient(circle 540px at 48% 12%, rgba(0,213,255,0.16) 0%, rgba(52,120,246,0.06) 44%, transparent 72%)',
            'radial-gradient(circle 620px at 90% 26%, rgba(133,91,255,0.24) 0%, rgba(133,91,255,0.08) 45%, transparent 74%)',
            'radial-gradient(circle 540px at 10% 62%, rgba(133,91,255,0.14) 0%, rgba(52,120,246,0.07) 46%, transparent 74%)',
            'radial-gradient(circle 680px at 42% 96%, rgba(0,213,255,0.16) 0%, rgba(22,214,176,0.07) 42%, transparent 72%)',
            'radial-gradient(circle 520px at 88% 82%, rgba(22,214,176,0.15) 0%, rgba(0,213,255,0.05) 46%, transparent 72%)',
          ].join(', '),
        }}
      />

      {/* Crisp static coordinate grid (no per-frame background-position repaint) */}
      <div className="civix-grid-bg absolute inset-0 opacity-55" />

      {/* Subtle dot matrix layer */}
      {dense && (
        <div
          className="civix-dot-bg absolute inset-0 opacity-28"
          style={{
            maskImage: 'radial-gradient(ellipse at center, black 25%, transparent 78%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 25%, transparent 78%)',
          }}
        />
      )}

      {/* Subtle edge vignette to preserve crisp midnight contrast */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at center, transparent 44%, rgba(6,11,24,0.48) 100%)',
        }}
      />
    </div>
  );
}
