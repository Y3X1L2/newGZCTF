import { CATALOG_SPOTS } from './catalogSpots'
import styles from './Art.module.css'

/*
 * 线描图块（LineSpot）：64 单位方框，单色 currentColor 墨线，跟随正文色自动日夜切换。
 * 每枚只有一处灰阶：TONE 是墨色的半透明面，HATCH 是平行排线。
 * 笔意直接画在路径里：线头略冲出交点、长线带一点松弛弧度；物体尽量取四分之三视角。
 * 不加徽章、色底和位移滤镜。
 */

const INK = styles.lineInk
const FINE = styles.lineFine
const TONE = styles.lineTone
const HATCH = styles.lineHatch
const DOT = styles.lineDot

function Web() {
  return (
    <g>
      <path className={INK} d="M11 16.4L50.8 11.6M50 11.2C50.6 23 51.2 34.4 52.2 46.6M53 46.4L13.6 52.4M14.2 53.2C13 41 12.4 28.6 11.8 15.6M12.2 23.4L51 18.8" />
      <path className={HATCH} d="M33 15.6L30.2 19.7M40 14.8L37.2 18.9M47 14L44.2 18.1" />
      <circle className={DOT} cx="15.6" cy="20.2" r="1.1" />
      <circle className={DOT} cx="19.4" cy="19.8" r="1.1" />
      <path className={INK} d="M24.6 31.4L19.4 36.6L24.8 41.4M34.2 28.8L29.4 44.6M39 30.2L44.4 35L39.4 40.4" />
    </g>
  )
}

function Pwn() {
  return (
    <g>
      <path className={TONE} d="M12.6 25L32 33.7V50.2L12.6 41.7Z" />
      <path className={INK} d="M12.2 24.6L32.8 15.4L52 23.8L31.8 33.4ZM12.8 25.1L13.6 42.5L32.6 51L52.2 41.9L51.8 24M31.8 33.4L32.6 51M13.2 33.4L32.2 42L52 33.1" />
      <path className={FINE} d="M25.1 25.7L30.3 22.3L31.1 25.8M35.2 21.2L39.3 23" />
    </g>
  )
}

function Reverse() {
  return (
    <g>
      <path className={TONE} d="M14 32L32 26L50 32L32 38Z" />
      <path className={INK} d="M13.4 32.2L32 25.8L50.6 32.2L32 38.4ZM14 32V46.4M32 38.4V52.4M50 32V46.2M13.4 46.2L32 52.2L50.6 46" />
      <path className={INK} d="M14.2 31.6L6.2 24.2L24 17.8L31.6 25.8M32.4 25.8L40 17.8L57.8 24.2L49.8 31.6" />
    </g>
  )
}

function Crypto() {
  return (
    <g>
      <path className={INK} d="M21.6 29.6C19.8 14.4 37.8 12.2 36.4 27.8" />
      <path className={INK} d="M15.4 30.2L40.6 26.8M40.2 26.4C40.6 35 40.8 43.6 41.4 52.4M41.8 52L16.6 55.2M17.2 55.8C16.6 47.4 16.2 38.8 15.8 29.6M40.6 27L48.2 31.2M48 30.8C48.4 38.6 48.6 46.4 49.2 54.2M49.4 53.8L41.4 52.2" />
      <path className={HATCH} d="M43 32L44.8 35.2M43.3 39.4L46 44.2M43.6 47.6L46.3 52.3" />
      <circle className={INK} cx="28.6" cy="39" r="2.6" />
      <path className={INK} d="M28.6 41.6L28.2 46.6" />
    </g>
  )
}

function Misc() {
  return (
    <g>
      <path className={TONE} d="M32 28L50 20V40L32 50Z" />
      <path className={INK} d="M13.4 20.2L32 11.6L50.6 20.2L32 28.4ZM14 20V40.4M32 28.4V50.6M50 20V40.2M13.4 40L32 50.4L50.6 40" />
      <ellipse className={DOT} cx="32" cy="20" rx="2.8" ry="1.6" />
      <ellipse className={DOT} cx="18.6" cy="27.6" rx="1.5" ry="2" />
      <ellipse className={DOT} cx="23" cy="35.4" rx="1.5" ry="2" />
      <ellipse className={DOT} cx="27.4" cy="43.2" rx="1.5" ry="2" />
    </g>
  )
}

function Forensics() {
  return (
    <g>
      <path className={TONE} d="M35.4 36.8L50.6 53.4L53.4 50.6L38.6 34.2Z" />
      <path className={INK} d="M35.4 36.8L50.8 53.6M38.6 34.2L53.6 50.4M50.4 53.6C52 54.8 54 52.8 53.4 50.4" />
      <path className={INK} d="M39.6 26.4C39.8 34.6 33.6 40.2 26.4 39.8C18.6 39.4 13.4 33 14 25.4C14.6 17.8 20.6 13 27.6 13.4C34.6 13.8 39.4 19 39.6 26.4Z" />
      <path className={FINE} d="M23 30.6C21.6 26.6 24.4 23 27.6 23.4C30.6 23.8 31.8 27 30.6 30M20.2 31.4C18 25 22 19.8 27.4 20.2C32.4 20.6 35 25.6 33.4 31M26.2 33.2C25.4 30.8 25.4 28.6 26.8 27.2C28.4 27.6 28.6 29.6 28 31.6" />
    </g>
  )
}

function Mobile() {
  return (
    <g>
      <path className={TONE} d="M22.6 17.4L39.4 20L37.8 47.8L21 45.4Z" />
      <path className={INK} d="M19.6 9.8L42.4 13.8M42 13.4L40.2 56.2M40.6 56L17.6 51.8M18.2 52.4L20.2 9.4M42.2 13.6L45.6 15.8M45.4 15.6L43.4 57.6M43.8 57.4L40.2 56" />
      <path className={FINE} d="M28 12.8L34 13.8" />
      <circle className={DOT} cx="29" cy="51.4" r="1.5" />
    </g>
  )
}

function Blockchain() {
  return (
    <g>
      <path className={TONE} d="M24 26L32 21.5L40 26L32 30.5Z" />
      <path className={INK} d="M6 40L14 35.5L22 40L14 44.5ZM6 40V49L14 53.5L22 49V40M14 44.5V53.5" />
      <path className={INK} d="M24 26L32 21.5L40 26L32 30.5ZM24 26V35L32 39.5L40 35V26M32 30.5V39.5" />
      <path className={INK} d="M42 12L50 7.5L58 12L50 16.5ZM42 12V21L50 25.5L58 21V12M50 16.5V25.5" />
      <ellipse className={FINE} cx="23" cy="37.8" rx="3.4" ry="1.7" transform="rotate(-32 23 37.8)" />
      <ellipse className={FINE} cx="41" cy="23.8" rx="3.4" ry="1.7" transform="rotate(-32 41 23.8)" />
    </g>
  )
}

function Hardware() {
  return (
    <g>
      <path className={TONE} d="M32 23L42 28L32 33L22 28Z" />
      <path className={INK} d="M11.4 28.2L32 17.6L52.6 28.2L32 38.6ZM12 28V32.4L32 42.4L52 32.2V27.8M32 38.6V42.6" />
      <path className={FINE} d="M16 34L14 38M20 36L18 40M24 38L22 42M28 40L26 44M36 40L38 44M40 38L42 42M44 36L46 40M48 34L50 38" />
      <circle className={DOT} cx="18.6" cy="28.2" r="1.2" />
    </g>
  )
}

function Ppc() {
  return (
    <g>
      <path className={INK} d="M7.4 14.2L36.4 9.8M36 9.4L40.4 50.4M40.8 50L11.8 54.4M12.4 54.8L8 13.6" />
      <path className={FINE} d="M20 22C17 22 17.8 26.6 17.6 29C17.4 31 16.4 31.6 15.4 31.8C16.4 32 17.6 32.8 17.6 35C17.8 37.4 17 41.6 20.4 41.4M27.4 20.8C30.6 20.6 30 25.4 30.4 27.8C30.6 29.8 31.8 30.4 32.8 30.4C31.8 30.8 30.8 31.6 30.8 33.8C30.8 36.2 31.8 40.4 28.2 40.6" />
      <path className={TONE} d="M52.6 19.8L57 23.8L40.4 43.6L36 39.6Z" />
      <path className={INK} d="M52.2 19.4L57.6 24.2M57.2 23.6L40.6 44M36.2 40L52.8 20M36 39.6L33.4 48.2L40.6 44.2" />
    </g>
  )
}

function Ai() {
  return (
    <g>
      <path className={TONE} d="M30 34L30 9.6C31.4 22 33 30.6 52.6 34Z" />
      <path className={INK} d="M30 9.2C31.4 22 33 30.6 53 34C33.4 37.4 31.6 45 30 57.8C28.6 45 26.8 37.6 7.2 34C27 30.8 28.8 22 30 9.2Z" />
      <path className={FINE} d="M30 14.6V53.4M12.4 34H47.6" />
    </g>
  )
}

function Pentest() {
  return (
    <g>
      <path className={TONE} d="M34 14.4L31 16.4L33 46.4L36 44.2Z" />
      <path className={INK} d="M33.4 14.2L54.6 10M54 9.6L56.2 40.4M56.6 40L35.6 44.4M36.2 44.8L34 13.8M33.6 14.6L30.6 16.6M30.8 16.2L32.8 46.6M32.4 46.4L36 44.2" />
      <path className={INK} d="M42.4 23.4L42.8 28.4M48.4 22.4L48.8 27.4" />
      <path className={INK} d="M11.6 30.4L22.4 28.2M22 27.8L23.2 38.2M23.6 37.8L13 40.2M13.4 40.6L12.2 30M22.6 31L28.6 30.2M22.8 35.6L28.8 34.8" />
      <path className={INK} d="M12.4 35.4C6 36.4 5 44 9.6 48.4C14 52.6 22 50.8 28 53.6C32 55.4 34.6 57.6 36 59.4" />
      <path className={FINE} d="M37.6 18.9L46.8 17" />
    </g>
  )
}

function Osint() {
  return (
    <g>
      <ellipse className={TONE} cx="20" cy="44" rx="8" ry="4.6" />
      <path className={INK} d="M12 44.4L14.2 21.6M28 44.4L25.8 21.6M36 44.4L38.2 21.6M52 44.4L49.8 21.6" />
      <ellipse className={INK} cx="20" cy="44" rx="8.2" ry="4.6" />
      <ellipse className={INK} cx="44" cy="44" rx="8.2" ry="4.6" />
      <ellipse className={INK} cx="20" cy="22" rx="5.8" ry="3.2" />
      <ellipse className={INK} cx="44" cy="22" rx="5.8" ry="3.2" />
      <path className={FINE} d="M26.6 28C30 27 34 27 37.6 28M27 34.4C30.4 33.6 33.6 33.6 37 34.4" />
      <circle className={INK} cx="32" cy="31.2" r="1.8" />
    </g>
  )
}

function Ir() {
  return (
    <g>
      <path className={HATCH} d="M37.6 29.4L39.4 45.4M40.8 31.6L42.4 45.6M43.4 35L44.4 45.6" />
      <path className={INK} d="M18.6 46.2C17.4 32 24 24.4 32 24.2C40 24 46.8 32 45.4 46.6" />
      <path className={INK} d="M14.4 46.4C26 45.4 38 45.6 49.6 46.6M14 46L15 53.6C26 54.4 38 54.4 49 53.2L49.8 45.8" />
      <path className={FINE} d="M24.6 40C24 34.4 26 30.6 29 29" />
      <path className={INK} d="M32 18.4V10.8M21 21.6L16.8 16.4M43 21.6L47.4 16.6M13.6 31.6L7.8 29.4M50.4 31.6L56.2 29.2" />
    </g>
  )
}

export const LINE_SPOT_ICONS = {
  ...CATALOG_SPOTS,
  web: Web,
  pwn: Pwn,
  reverse: Reverse,
  crypto: Crypto,
  misc: Misc,
  forensics: Forensics,
  mobile: Mobile,
  blockchain: Blockchain,
  hardware: Hardware,
  ppc: Ppc,
  ai: Ai,
  pentest: Pentest,
  osint: Osint,
  ir: Ir,
} as const

export type LineSpotName = keyof typeof LINE_SPOT_ICONS
