import { useArtId } from './artIds'
import styles from './FieldMarks.module.css'

type Mark = 'first' | 'second' | 'third' | 'sealed' | 'decoded' | 'flag' | 'solved'
type MarkProps = { kind: Mark; size?: number; className?: string }
type CrestProps = { rank: 1 | 2 | 3; size?: number; className?: string }

const star = 'M0 -5.3 1.55 -1.62 5.3 -1.52 2.45 1.03 3.25 4.72 0 2.82 -3.5 4.62 -2.57 1.08 -5.25 -1.5 -1.53 -1.78Z'
const wax =
  'M12 1.5c2.2-.5 3 1.3 4.8 1.6 2.1.4 3.6 1.6 3.8 3.7.2 2 2.2 3.4 1.6 5.5-.6 1.9-.7 4.2-2.4 5.5-1.5 1-2.3 3.3-4.5 3.4-2.1.2-4.2 1.6-6 .4-1.5-.9-4-.8-4.8-2.7-.9-1.9-3-3.1-2.8-5.5.2-1.8-.6-4.2 1-5.7C4.5 6.1 4.7 3.8 7 3.5c1.9-.3 3-2.2 5-2Z'

function WaxMark({ kind }: { kind: 'first' | 'second' | 'third' | 'sealed' }) {
  return (
    <>
      <path d={wax} fill={kind === 'sealed' ? 'none' : 'currentColor'} fillOpacity=".23" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.6" strokeWidth=".95" />
      {kind === 'first' && (
        <path d={star} transform="translate(12 12) scale(1.03)" fill="currentColor" strokeWidth=".55" />
      )}
      {kind === 'second' && (
        <g fill="currentColor" strokeWidth=".65">
          <path d={star} transform="translate(9 13) scale(.61)" />
          <path d={star} transform="translate(15 10) scale(.61)" />
        </g>
      )}
      {kind === 'third' && (
        <g fill="currentColor" strokeWidth=".75">
          <path d={star} transform="translate(12 8) scale(.46)" />
          <path d={star} transform="translate(8.5 14.3) scale(.46)" />
          <path d={star} transform="translate(15.5 14.3) scale(.46)" />
        </g>
      )}
    </>
  )
}

function DecodedSeal() {
  const id = useArtId('seal')
  return (
    <>
      <defs>
        {/* 以细颗粒和局部缺墨露出纸色，题卡与回执共用同一块印面。 */}
        <pattern id={id} width="29" height="21" patternUnits="userSpaceOnUse" patternTransform="rotate(-7)">
          <rect width="29" height="21" fill="white" stroke="none" />
          <path
            d="M1 2h1.6M13 9h.8M6 5l.7.4M5 16h2M18 7h.5M21 11h1.6M14 13h.8M11 5h1M2 10h.5M19 15h1M15 1h1M9 18h1.5M25 3h.3M27 15l-.8.2M23 19h.8"
            stroke="black" strokeWidth=".85" opacity=".9"
          />
        </pattern>
        <mask id={`${id}-ink`}>
          <rect width="136" height="59" fill={`url(#${id})`} stroke="none" />
          <path d="M2 18v4M14 5l4-.4M39 54h6M79 10h3M99 5h8M122 49h5M133 37v2" stroke="black" strokeWidth="1.6" opacity=".75" />
          <path d="M12 34l6-1m-5 3h2M33 20h2m2 1h.6M58 37l5-1M82 25h4m-2-2h1M110 18l3-.5M117 39h4" stroke="black" strokeWidth="1.2" opacity=".72" />
        </mask>
      </defs>
      <g mask={`url(#${id}-ink)`}>
        <rect x="2.75" y="5" width="130.5" height="49" rx="2" strokeWidth="3" />
        <path d="M8 10Q62 9.6 128 10M8 49Q82 49.5 128 49" strokeWidth="1.4" />
        <text x="68" y="42" textAnchor="middle" fill="currentColor" strokeWidth="1.1" textLength="112" lengthAdjust="spacingAndGlyphs" className={styles.inscription}>
          PWNED
        </text>
      </g>
    </>
  )
}

export function FieldMark({ kind, size = kind === 'decoded' ? 96 : 16, className }: MarkProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-field-mark={kind}
      width={size}
      height={kind === 'decoded' ? size * 59 / 136 : size}
      viewBox={kind === 'decoded' ? '0 0 136 59' : '0 0 24 24'}
      className={[styles.mark, className].filter(Boolean).join(' ')}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {kind === 'decoded' ? (
        <DecodedSeal />
      ) : kind === 'flag' ? (
        <g strokeWidth="1.55">
          <path d="m5.6 21 .3-17.5m.7 1.7C11 1 14.6 8 20.1 4.5l-.4 9.1c-4.4 3.3-8.1-3.3-13.1-.2Z" />
          <path d="M8.6 6.3v5m2-5.1v4.9" strokeWidth="1" />
        </g>
      ) : kind === 'solved' ? (
        <g transform="rotate(-7 12 12)">
          <path d="m4 4 15.8-.5.4 16-16.1.3Z" fill="currentColor" fillOpacity=".14" strokeWidth="1.7" />
          <path d="m7.9 12 2.6 2.8 5.8-6" strokeWidth="2.2" />
        </g>
      ) : (
        <WaxMark kind={kind} />
      )}
    </svg>
  )
}

function LaurelBranch() {
  return (
    <g strokeWidth="1" strokeLinejoin="round">
      <path d="M51 81C35 76 19 64 17 47c-1.2-10 1.5-19 8-29" fill="none" strokeWidth="1.6" />
      {[
        [22, 27, 32],
        [18, 37, 10],
        [18, 48, -10],
        [22, 59, -32],
        [30, 68, -52],
        [39, 75, -69],
      ].map(([x, y, a]) => (
        <g key={y} transform={`translate(${x} ${y}) rotate(${a})`}>
          <path d="M0 2Q-9-1-10-12-3-10 0 2Z" fill="currentColor" fillOpacity=".72" />
          <path d="M0 1Q-.8-6 7.2-12 8.1-4 0 1Z" fill="currentColor" fillOpacity=".16" />
        </g>
      ))}
    </g>
  )
}

/** The Roman ranks are cut into three different dies: laurel, shield, and ribbon. */
export function PodiumCrest({ rank, size = 88, className }: CrestProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      data-podium-crest={rank}
      width={size}
      height={size}
      viewBox="0 0 104 92"
      className={[styles.crest, className].filter(Boolean).join(' ')}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {rank === 1 && (
        <>
          <LaurelBranch />
          <g transform="translate(104 0) scale(-1 1)">
            <LaurelBranch />
          </g>
          <path d="M36 14q16-6 32 .2M34 17q18-6.8 36 .1" opacity=".56" strokeWidth=".9" />
          <ellipse cx="52" cy="45" rx="18" ry="23" fill="currentColor" fillOpacity=".07" strokeWidth="1.3" />
          <path d="m45 77 15 6m-16 0 15-6" strokeWidth="1.45" />
        </>
      )}
      {rank === 2 && (
        <>
          <path
            d="m52 8 29 12-3 26c-1.4 14.7-13 26.4-26 33.4C38 72 26.4 60 25.7 46L23 20Z"
            fill="currentColor"
            fillOpacity=".11"
            strokeWidth="1.85"
          />
          <path
            d="m52 12 24.5 10.2-2.3 23C73 57.8 63.8 68 52.1 74.6 40 67.7 31 58 29.8 45.6l-2.1-23.4Z"
            strokeWidth=".95"
          />
          <path d="m36 22 4-1.6m-4.6 5 11-4.7m13 1.5 6 2.4M45 63l7 4 7-4" strokeWidth=".9" />
          <path d={star} transform="translate(52 20) scale(.93)" fill="currentColor" strokeWidth=".6" />
        </>
      )}
      {rank === 3 && (
        <>
          <g strokeWidth="1.35">
            <path
              d="m37 50-9 28 10-4 5.6 8.5 8.6-29M66 49l10 28.5-10-3.5-5.6 8.6-9-30"
              fill="currentColor"
              fillOpacity=".16"
            />
            <path d="m33 72 6-18m3 21 5-17m19-4 6 18m-13-14 5 16" strokeWidth=".8" />
            <path d="m42 12 20-1 14 13 .7 22L62 60H42L27.7 46l.7-22Z" fill="var(--yn-color-surface)" />
            <path
              d="m43 16 17.5-.4 11 10.5.4 18-11.3 11.8-17.6.5-11.4-11.6.4-18.5Z"
              fill="currentColor"
              fillOpacity=".09"
              strokeWidth=".9"
            />
          </g>
        </>
      )}
      <text
        x="52"
        y={rank === 3 ? 45 : 56}
        textAnchor="middle"
        className={styles.numeral}
        fontSize={rank === 1 ? 37 : rank === 2 ? 32 : 26}
        fill="currentColor"
        stroke="none"
      >
        {['I', 'II', 'III'][rank - 1]}
      </text>
    </svg>
  )
}

export function PwnedStamp({ animate = true, size = 96 }: { animate?: boolean; size?: number }) {
  return (
    <span aria-hidden="true" className={styles.receiptStamp} data-animate={animate || undefined}>
      <FieldMark kind="decoded" size={size} />
    </span>
  )
}
