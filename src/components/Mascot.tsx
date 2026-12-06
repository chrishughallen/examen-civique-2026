export type Mood = 'happy' | 'neutral' | 'sad';

/** Coco, a small Gallic rooster. Original artwork. */
export function Mascot({ mood = 'neutral', size = 96, className = '' }: { mood?: Mood; size?: number; className?: string }) {
  const ink = '#1b1f3b';
  return (
    <svg
      className={`mascot ${className}`}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="Coco le coq"
    >
      {/* feet */}
      <path d="M50 108v8M70 108v8M45 116h10M65 116h10" stroke="#ff9f1c" strokeWidth="4" strokeLinecap="round" />
      {/* tail */}
      <path d="M96 62c14-10 20-2 16 8-4 10-12 10-16 6" fill="#ef4444" />
      <path d="M96 70c12-4 16 4 10 10-5 5-10 3-12 0" fill="#ffffff" stroke="#e5e7eb" strokeWidth="1" />
      {/* comb */}
      <circle cx="47" cy="24" r="9" fill="#ef4444" />
      <circle cx="60" cy="18" r="10.5" fill="#ef4444" />
      <circle cx="73" cy="24" r="9" fill="#ef4444" />
      {/* body */}
      <ellipse cx="60" cy="68" rx="40" ry="42" fill="#2f5bea" />
      <ellipse cx="60" cy="86" rx="25" ry="22" fill="#ffffff" />
      {/* wings */}
      <ellipse cx="24" cy="78" rx="9" ry="16" fill="#2448c4" transform={mood === 'happy' ? 'rotate(35 24 78)' : 'rotate(12 24 78)'} />
      <ellipse cx="96" cy="78" rx="9" ry="16" fill="#2448c4" transform={mood === 'happy' ? 'rotate(-35 96 78)' : 'rotate(-12 96 78)'} />
      {/* eyes */}
      {mood === 'happy' ? (
        <>
          <path d="M39 57q7-9 14 0" fill="none" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M67 57q7-9 14 0" fill="none" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
          <ellipse cx="38" cy="68" rx="6" ry="3.5" fill="#ff8fa3" opacity="0.7" />
          <ellipse cx="82" cy="68" rx="6" ry="3.5" fill="#ff8fa3" opacity="0.7" />
        </>
      ) : (
        <>
          <circle cx="46" cy="56" r="9.5" fill="#fff" />
          <circle cx="74" cy="56" r="9.5" fill="#fff" />
          <circle cx={mood === 'sad' ? 45 : 47} cy={mood === 'sad' ? 59 : 57} r="5" fill={ink} />
          <circle cx={mood === 'sad' ? 73 : 75} cy={mood === 'sad' ? 59 : 57} r="5" fill={ink} />
          <circle cx={mood === 'sad' ? 46.5 : 48.5} cy={mood === 'sad' ? 57.5 : 55.5} r="1.6" fill="#fff" />
          <circle cx={mood === 'sad' ? 74.5 : 76.5} cy={mood === 'sad' ? 57.5 : 55.5} r="1.6" fill="#fff" />
          {mood === 'sad' && (
            <>
              <path d="M37 45l14 4" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
              <path d="M83 45l-14 4" stroke={ink} strokeWidth="3.5" strokeLinecap="round" />
            </>
          )}
        </>
      )}
      {/* beak + wattle */}
      <path d="M52 66h16l-8 10z" fill="#ffb020" />
      {mood === 'happy' && <path d="M54 70h12l-6 4z" fill="#d97706" />}
      <ellipse cx="60" cy="80" rx="4" ry="6" fill="#ef4444" />
    </svg>
  );
}
