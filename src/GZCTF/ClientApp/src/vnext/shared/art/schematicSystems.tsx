import { press, texture } from './schematicPrint'
import styles from './SchematicPlate.module.css'

const firstRound = [21, 61, 101, 141, 181, 221, 261, 301]
const secondRound = [41, 121, 201, 281]
const thirdRound = [81, 241]

export function Bracket({ id, seed }: { id: string; seed: number }) {
  const entrant = Math.abs(Math.trunc(seed)) % firstRound.length
  const selected = `M-10 ${firstRound[entrant]}H75V${secondRound[Math.floor(entrant / 2)]}H171V${thirdRound[Math.floor(entrant / 4)]}H249V161H346`
  return (
    <>
      <rect width="400" height="320" fill={press.prussian} />
      <rect x="308" width="92" height="320" fill={press.paper} />
      <rect x="308" width="92" height="320" fill={texture(id, 'dots')} />
      <g stroke={press.ink} fill="none">
        <path d="M376 0V320" />
        <path d={Array.from({ length: 64 }, (_, i) => `M376 ${i * 5}h${i % 4 === 0 ? 11 : 4}`).join('')} strokeWidth=".8" />
      </g>
      <g stroke={press.paper} fill="none">
        {[75, 171, 249].map(x => <path key={x} d={`M${x} 0V320`} opacity=".32" strokeWidth=".75" strokeDasharray="3 4" />)}
        {[0, 1, 2, 3].map(pair => (
          <path key={pair} d={`M-10 ${firstRound[pair * 2]}H75v40H-10M75 ${secondRound[pair]}H171`} strokeWidth="1.3" />
        ))}
        <path d="M171 41v80m0 80v80M171 81H249V241H171" strokeWidth="1.6" />
        <path d="M249 161H346" strokeWidth="1.6" />
      </g>
      <path d={selected} fill="none" stroke={press.amber} strokeWidth="4" strokeLinejoin="round" />
      <path d="M308 161H406" stroke={press.ink} strokeWidth="2" />
      {secondRound.map(y => <circle key={y} cx="75" cy={y} r="3.1" stroke={press.paper} fill={press.prussian} />)}
      {thirdRound.map(y => <circle key={y} cx="171" cy={y} r="4.2" stroke={press.paper} fill={press.prussian} />)}
      <circle cx="249" cy="161" r="5.6" stroke={press.amber} strokeWidth="1.8" fill={press.prussian} />
      <g transform="translate(345 161)" stroke={press.ink} fill={press.paper}>
        <circle r="12" />
        <circle r="8" fill={texture(id, 'hatch')} />
        <circle r="3" fill={press.ink} />
      </g>
      <g color={press.paper}>
        <text x="85" y="21" className={styles.finePrint}>R1</text>
        <text x="180" y="61" className={styles.finePrint}>R2</text>
      </g>
      <text x="331" y="188" className={styles.legend}>final</text>
    </>
  )
}

const upperSteps = 'M-8 294H32V270H70V245H125V211H181V154H223V130H270V84H324V59H367V30H409'
const middleSteps = 'M-8 299H55V285H99V252H160V215H204V184H262V150H307V123H358V103H413'

export function Scorecurve({ id }: { id: string }) {
  return (
    <>
      <rect width="400" height="320" fill={press.apricot} />
      <rect width="145" height="320" fill={press.clay} />
      <rect x="145" width="255" height="320" fill={texture(id, 'grid')} />
      <g fill="none" stroke={press.ink} opacity=".57" strokeWidth=".8">
        <path d="M0 64H400M0 140H400M0 216H400M0 291H400" strokeDasharray="7 4" />
        <path d="M32 0V320M125 0V320M223 0V320M324 0V320" strokeDasharray="2 4" />
      </g>
      <path d={`${upperSteps}V320H-8Z`} fill={texture(id, 'hatch')} opacity=".25" />
      <path d="M-8 303H77V289H171V264H238V218H337V194H407" fill="none" stroke={press.ink} strokeWidth="1.15" />
      <path d={middleSteps} fill="none" stroke={press.paper} strokeWidth="5" />
      <path d={middleSteps} fill="none" stroke={press.ink} strokeWidth="1.2" />
      <path d={upperSteps} fill="none" stroke={press.prussian} strokeWidth="4" />
      {[[32, 270], [70, 245], [125, 211], [181, 154], [223, 130], [270, 84], [324, 59], [367, 30]].map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="3" stroke={press.prussian} strokeWidth="1.25" fill={press.paper} />
      ))}
      <g transform="translate(15 21)">
        <text className={styles.legend}>pts</text>
        <path d="M0 7H37" stroke={press.ink} />
        <text y="38" className={styles.finePrint}>300</text>
        <text y="114" className={styles.finePrint}>200</text>
        <text y="190" className={styles.finePrint}>100</text>
      </g>
      <text x="185" y="145" className={styles.finePrint}>Δ 75</text>
      <text x="363" y="306" className={styles.legend}>6 h</text>
    </>
  )
}
