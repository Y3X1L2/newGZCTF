import { press, texture } from './schematicPrint'
import styles from './SchematicPlate.module.css'

const header = [
  ['89', '50', '4E', '47'], ['0D', '0A', '1A', '0A'],
  ['00', '00', '00', '0D'], ['49', '48', '44', '52'],
]

export function Bytes({ id }: { id: string }) {
  return (
    <>
      <rect width="400" height="250" fill={press.ink} />
      <g transform="translate(46 48)">
        <rect x="9" y="8" width="190" height="140" fill={press.slate} stroke={press.forest} />
        <rect width="190" height="140" fill={press.ink} stroke={press.paper} strokeWidth="1.4" />
        <path d="M0 27h190" stroke={press.paper} />
        <rect x="32" y="32" width="153" height="48" fill={press.forest} opacity=".42" />
        <g color={press.paper}>
          <text x="9" y="18" className={styles.legend}>offset</text>
          <text x="179" y="18" textAnchor="end" className={styles.legend}>hex / 4 B</text>
          {header.map((row, r) => (
            <g key={r} transform={`translate(0 ${50 + r * 24})`}>
              <text x="8" className={styles.finePrint}>{(r * 4).toString(16).toUpperCase().padStart(2, '0')}</text>
              {row.map((hex, c) => <text key={c} x={46 + c * 37} className={styles.inkLabel}>{hex}</text>)}
              <path d="M31 6h153" stroke={press.paper} strokeWidth=".55" opacity=".34" />
            </g>
          ))}
        </g>
      </g>
      <g transform="translate(279 49)" stroke={press.paper} fill={press.ink}>
        {['caller', 'frame', 'cursor'].map((label, i) => (
          <g key={label} transform={`translate(0 ${i * 31})`}>
            <path d="M0 12l19-12h64L63 12z" fill={i === 2 ? press.forest : press.slate} />
            <path d="M0 12h63v15H0zM63 12L83 0v15L63 27z" />
            <text x="5" y="23" className={styles.finePrint} color={press.paper}>{label}</text>
          </g>
        ))}
      </g>
      <path d="M282 148C292 191 207 221 205 168m-4 6 4-8 4 8" fill="none" stroke={press.forest} strokeWidth="2.4" />
      <rect x="47" y="207" width="24" height="12" fill={press.forest} />
      <rect x="47" y="207" width="24" height="12" fill={texture(id,'hatch')} />
      <g color={press.paper}>
        <text x="79" y="216" className={styles.legend}>PNG · 8 B</text>
        <text x="281" y="182" className={styles.legend}>SP</text>
        <text x="281" y="196" className={styles.finePrint}>stack frame</text>
      </g>
    </>
  )
}

const chartTicks = Array.from({ length: 31 }, (_, i) => {
  const x = 58 + i * 10
  return `M${x} 197v${i % 5 === 0 ? 8 : 3}`
}).join('')
const graph = (t: number) => 165 - 100 * t + 15 * Math.sin(t * 2 * Math.PI)
const fit = Array.from({ length: 61 }, (_, i) => `${i ? 'L' : 'M'}${61 + i * 4.9},${graph(i / 60).toFixed(1)}`).join('')
const scatter = [4, -14, 8, -4, 16, -9, 10, -19, 7, -6, 17, 6, -12, 8, -9, -3, 14, -10, 6, -16, 5, 3, 11, -9, 1, 7, -8]

export function Circuit({ id }: { id: string }) {
  return (
    <>
      <rect width="400" height="250" fill={press.paper} />
      <rect x="43" y="28" width="327" height="170" fill={texture(id, 'grid')} />
      <g fill="none" stroke={press.prussian}>
        <path d="M55 24v173h313" strokeWidth="1.75" />
        <path d={chartTicks} />
        {[47, 77, 107, 137, 167].map(y => <path key={y} d={`M50 ${y}h9`} />)}
        <path d="M206 197V116H55" strokeDasharray="3 4" strokeWidth=".8" />
        <path d={fit} stroke={press.paper} strokeWidth="6" />
        <path d={fit} strokeWidth="2.3" />
      </g>
      {scatter.map((error, i) => {
        const t = (i + .5) / scatter.length
        return <circle key={i} cx={61 + 294 * t} cy={graph(t) + error} r={i % 4 === 0 ? 3.8 : 3} fill={i % 4 === 0 ? press.clay : press.prussian} stroke={press.paper} strokeWidth="1" />
      })}
      <path d="M266 85l-16-33h-40" fill="none" stroke={press.ink} strokeWidth=".7" />
      <text x="174" y="54" className={styles.legend}>fit(x)</text>
      <text x="44" y="15" className={styles.finePrint}>y / count</text>
      <text x="54" y="221" className={styles.legend}>0</text>
      <text x="201" y="221" className={styles.legend}>15</text>
      <text x="343" y="221" className={styles.legend}>30</text>
      <text x="364" y="236" className={styles.finePrint} textAnchor="end">t / min</text>
    </>
  )
}

const bitWord = [1, 0, 1, 1, 0, 0, 1, 0]
const sampleX = (i: number) => 54 + 39 * i
const levels = bitWord.map(b => b === 1 ? 77 : 128)
const sampledWave = levels.map(y => `V${y}h39`).join('')

export function Sampling({ id }: { id: string }) {
  return (
    <>
      <rect width="400" height="250" fill={press.stone} />
      <rect x="29" y="29" width="355" height="128" fill={press.mint} />
      <rect x="29" y="29" width="355" height="128" fill={texture(id, 'grid')} />
      <path d="M29 104H384" stroke={press.prussian} strokeDasharray="4 4" strokeWidth=".8" />
      <path d={`M29 128h7${sampledWave}H384`} fill="none" stroke={press.prussian} strokeWidth="2.7" />
      {bitWord.map((bit,i) => (
        <g key={i} transform={`translate(${sampleX(i)} 0)`}>
          <path d={`M0 168V${levels[i]}`} stroke={press.ink} strokeWidth=".85" strokeDasharray="2 3" />
          <circle cy={levels[i]} r="3.6" fill={press.clay} stroke={press.ink} />
          <rect x="-13" y="173" width="26" height="27" fill={bit ? press.prussian : press.paper} stroke={press.prussian} />
          <text y="191" textAnchor="middle" className={styles.inkLabel} color={bit ? press.paper : press.prussian}>{bit}</text>
        </g>
      ))}
      <path d="M54 215v4h273v-4" fill="none" stroke={press.ink} />
      <text x="38" y="48" className={styles.legend}>sample / clk</text>
      <text x="174" y="234" className={styles.legend}>0xB2</text>
    </>
  )
}
