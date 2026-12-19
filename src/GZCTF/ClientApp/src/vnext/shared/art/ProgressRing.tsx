export function ProgressRing({ value, max, className }: { value: number; max: number; className?: string }) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
  return (
    <svg
      aria-hidden="true"
      className={className}
      focusable="false"
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
    >
      <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.5" opacity=".28" />
      {percent > 0 && (
        <circle
          cx="10"
          cy="10"
          r="8"
          pathLength="100"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeDasharray={`${percent} 100`}
          strokeLinecap="round"
          transform="rotate(-90 10 10)"
        />
      )}
    </svg>
  )
}
