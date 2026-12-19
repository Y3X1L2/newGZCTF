import styles from './Art.module.css'

const INK = styles.lineInk
const FINE = styles.lineFine
const TONE = styles.lineTone

function Trophy() {
  return (
    <g>
      <path className={TONE} d="M33.2 16.8L46 14C46.2 26.8 42.2 34.4 34 37.4Z" />
      <path
        className={INK}
        d="M15.8 18L46 12.6C47 24 43 35.3 34.5 37.6C25 39 20 31.3 16.5 18.2ZM18 21.5L10.2 22.7Q10.8 36 24.6 34M46.7 16.5L54 15Q55 27.3 43.5 30M32.5 38.5L34 46.5L24 50.5L24.2 54.4L47 50.8L46.5 46.8L36.5 46"
      />
      <path className={FINE} d="M18 20.6L45 15.7M24 50.3L46.5 46.8" />
    </g>
  )
}

function Flag() {
  return (
    <g>
      <path className={TONE} d="M23 48L39.2 44L48 48L30 53.4Z" />
      <path
        className={INK}
        d="M11.7 48.6L34.5 42.2L51.2 48.2L28.4 55.4ZM12 49L12.5 53L28.5 59L51 52V48.2M28.4 55L28.5 59M28 46.2L25 8.8"
      />
      <path
        className={INK}
        d="M25.5 12Q31.8 7.8 38.8 11Q45.8 13.5 50.8 10L49 22.4Q43.3 25.8 37.2 22.4Q32.2 20.6 27 24.5Z"
      />
      <path className={FINE} d="M36 12.5Q37.8 15 36.8 19" />
    </g>
  )
}

function Stopwatch() {
  return (
    <g>
      <path
        className={TONE}
        d="M42.4 18.4Q57.7 25.3 51.7 43.2Q47.2 54.8 31 55.5Q49.2 50 48.9 35.3Q49 25.5 42.4 18.4Z"
      />
      <ellipse className={INK} cx="31.1" cy="35.7" rx="18.3" ry="20" transform="rotate(13 31.1 35.7)" />
      <path
        className={INK}
        d="M38 16.8C55 19.2 57.8 43.8 43 52.8Q37.4 56.5 29.6 55.8M26.8 15.4L25.8 9M31.5 15.7L30.7 8.6M22.5 8.7L34.4 7.6L34 4.3L22.2 5.5ZM42 18.6L45.7 13.8L49 16.2L46 20.7"
      />
      <path className={FINE} d="M29.4 19L30 22.6M44.7 32.6L41.4 33.2M31 49.2L31.4 52M17 37.6L20 37.1" />
      <path className={INK} d="M30.9 35.7L38.3 25.4" />
      <circle className={INK} cx="31" cy="35.6" r="1.8" />
    </g>
  )
}

function SealedEnvelope() {
  return (
    <g>
      <path
        className={INK}
        d="M7.5 22L51.8 13.2L56 42.8L13.1 51.3ZM9 23L33 36L51.8 14.5M13.3 49.7L24.4 34.8M54.6 42.8L41.2 30"
      />
      <path className={TONE} d="M26.2 34.6Q26 29.5 31.2 28.4Q36.3 27.4 39 32.4L38.4 38.2L33.6 40.8L27.9 39.7Z" />
      <path className={INK} d="M26.2 34.6Q26 29.5 31.2 28.4Q36.3 27.4 39 32.4L38.4 38.2L33.6 40.8L27.9 39.7Z" />
      <path className={FINE} d="M30.1 34.4L32.4 36.2L35.3 31.4" />
    </g>
  )
}

function Scoreboard() {
  return (
    <g>
      <path
        className={INK}
        d="M9 23.5L49 15.3L55 42.9L14.2 51.6ZM49.3 16.4L58 45.5L54.7 43M14 51.5L16.5 54.8M23 20.4L21.8 14.7M40 16.8L38.7 11.2"
      />
      <path className={FINE} d="M29.4 22L34.4 46M16.2 30.4L21.8 29L23.6 40.4L18.4 41.5Z" />
      <path className={TONE} d="M31 22.2L46.6 19.2L50 37.3L34.4 40.5Z" />
      <path className={INK} d="M31 22.2L46.6 19.2L50 37.3L34.4 40.5ZM36.9 27.5L40.1 25.1L42 34.5" />
    </g>
  )
}

function Notebook() {
  return (
    <g>
      <path
        className={INK}
        d="M7.5 17.4Q18.8 12 30.7 17Q41.4 10 53 10.8L56.8 42.2Q43.2 42.6 34.6 49.6Q21.6 44 10.5 48ZM30.7 16.6L34.6 49.7M9 50.4Q21.8 46.5 34.8 52.3Q45.2 45.8 57.7 45.4"
      />
      <path className={FINE} d="M13 23Q20.5 20.2 26 22.4M14 28Q21 25.6 26.7 27.8M37.2 30.2L49.8 26.4M38 34.7L47 31.8" />
      <path className={TONE} d="M39.7 14L45.4 12.4L47.4 26.5L43.8 24.3L41.6 27.7Z" />
      <path className={INK} d="M39.7 14L41.6 27.7L43.8 24.3L47.4 26.5L45.4 12.4" />
    </g>
  )
}

function FountainPen() {
  return (
    <g>
      <path className={INK} d="M9 27.6L40.2 21L51.8 44.6L19.2 53.7ZM11 31L20 54.8L51.8 46.8" />
      <path className={FINE} d="M16.4 33.3L26 31.3M18 38L29.8 35.2M20.2 42.5Q22 39.8 24 41.2T29.2 40" />
      <path className={TONE} d="M36 27.6L50.2 8.7L54.8 12L40.6 31Z" />
      <path
        className={INK}
        d="M35.6 27.7L50.2 8.7Q52 6.4 55 9Q56.4 10.4 54.8 12.4L40.8 31.6ZM36 28.4L32.2 30L29.4 39.4L37.8 34L40.2 30.9M30 38.5L35.6 32.5"
      />
    </g>
  )
}

function SetSquare() {
  return (
    <g>
      <path className={INK} d="M8.3 21.4L47.4 13.5L55.6 44.2L16 53.5ZM15.7 24.1L21.7 47L48.5 41.2" />
      <path className={FINE} d="M21.2 25.8L26.4 45.5M26.5 24.5L31.8 44.5M18.8 36.7L44 31.4M20 41.4L45 36.1" />
      <path className={TONE} fillRule="evenodd" d="M27 7L57 31L32 36ZM33.3 18L46.6 29.1L35.4 31Z" />
      <path className={INK} d="M27 7L57 31L32 36ZM33.3 18L46.6 29.1L35.4 31Z" />
      <path className={FINE} d="M36.6 32.8L37.2 35M42 31.6L42.5 33.6M47.3 30.4L47.9 32.5" />
    </g>
  )
}

function Flask() {
  return (
    <g>
      <path
        className={INK}
        d="M22.4 10.4L37 8.4L37.5 12.3L23 14.4ZM25 14.4L26 27.4L13.8 49.6Q12.6 53.4 18.6 54.3Q35 55.5 51 49.1Q54 47.6 51.6 44.2L36 24.3L34.8 13"
      />
      <path className={FINE} d="M37.8 29.7L41 29M41 34.2L44.5 33.2M44.2 38.1L47.6 37.2" />
      <path className={TONE} d="M19.3 45.3Q25 43 31.8 44T47.3 41.4L50.2 46.7Q33.9 53.2 17.8 51.2Z" />
      <path className={FINE} d="M20 45.1Q25 43 31.8 44T47.3 41.4" />
    </g>
  )
}

function QuietInbox() {
  return (
    <g>
      <path className={TONE} d="M9.6 37.6L27 42L47.5 36.4L48.6 47.3L27.2 53.7L10.8 48.6Z" />
      <path
        className={INK}
        d="M9 37.2L24 26.7L53.6 29.2L48.6 47.5L27.4 53.7L10.8 48.8ZM9.6 37.6L21 40.7L24.2 44.7L30 44.3L32.3 40.8L51.5 34.7M27.4 53.7L26.7 47.4"
      />
      <path className={INK} d="M17 18.6L42.8 13.5L45.7 30.6L19.8 36ZM17.5 19.1L32.4 25.5L42.7 14.2" />
    </g>
  )
}

export const CATALOG_SPOTS = {
  trophy: Trophy,
  flag: Flag,
  stopwatch: Stopwatch,
  'sealed-envelope': SealedEnvelope,
  scoreboard: Scoreboard,
  notebook: Notebook,
  'fountain-pen': FountainPen,
  'set-square': SetSquare,
  flask: Flask,
  'quiet-inbox': QuietInbox,
} as const
