import { press, texture } from './schematicPrint'
import styles from './SchematicPlate.module.css'

function WindowFrame({ x, y, paper }: { x: number; y: number; paper: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="3" y="5" width="168" height="93" rx="4" fill={press.ink} opacity=".12" />
      <rect width="168" height="93" rx="4" fill={paper} strokeWidth="1.5" />
      <path d="M0 17h168" />
      {[8, 15, 22].map(cx => <circle key={cx} cx={cx} cy="8" r="1.6" fill={press.ink} stroke="none" />)}
    </g>
  )
}

export function Requests({ id }: { id: string }) {
  return (
    <>
      <rect width="400" height="250" fill={press.mint} />
      <rect width="400" height="250" fill={texture(id, 'dots')} opacity=".55" />
      <g transform="rotate(-4 181 121)" stroke={press.ink} fill="none">
        <WindowFrame x={91} y={31} paper={press.stone} />
        <text className={styles.legend} x="214" y="43">HTTP/1.1</text>
        <WindowFrame x={68} y={59} paper={press.paper} />
        <text className={styles.legend} x="175" y="72">200 OK</text>
        <WindowFrame x={45} y={88} paper={press.paper} />
        <text className={styles.finePrint} x="87" y="100">REQUEST</text>
        <text className={styles.inkLabel} x="59" y="127">GET /notes</text>
        <text className={styles.legend} x="59" y="145">Cookie: sid</text>
        <path d="M59 157h86m-86 6h57" opacity=".45" />
        <path d="M45 187H211" strokeWidth=".6" />
      </g>
      <g stroke={press.prussian} fill="none" strokeWidth="1.6">
        <path d="M198 134h41q10 0 10-10v-9q0-9 9-9h27m-7-5 8 5-8 5" />
        <path d="M328 142v28q0 12-12 12h-83m6-5-8 5 8 5" strokeDasharray="3 2" />
      </g>
      <g transform="translate(313 92) rotate(23)" stroke={press.ink} fill={press.paper}>
        <path d="M8 6h15v43l-6 7-8-6v-9l5-3-5-5 5-4-6-4z" fill={press.kraft} strokeWidth="1.8" />
        <ellipse cx="14" cy="1" rx="17" ry="14" strokeWidth="2" />
        <circle cx="10" cy="-1" r="4" fill={press.mint} />
        <ellipse cx="-2" cy="-12" rx="14" ry="6" transform="rotate(34 -2 -12)" fill="none" strokeWidth="2" />
      </g>
      <path d="M334 108l17 6v12h20" fill="none" stroke={press.ink} strokeWidth=".8" />
      <text x="341" y="142" className={styles.legend}>session</text>
      <path d="M42 212h315" stroke={press.prussian} strokeWidth=".75" />
      <text x="44" y="229" className={styles.legend}>client</text>
      <text x="359" y="229" textAnchor="end" className={styles.legend}>server</text>
    </>
  )
}

const pbox = [2, 3, 1, 0]
const substituted = [1, 0, 1, 0]
const wireY = (index: number) => 74 + index * 31

function BitBlock({ x, bits, paper }: { x: number; bits: number[]; paper: string }) {
  return (
    <g>
      {bits.map((bit, i) => (
        <g key={i} transform={`translate(${x} ${wireY(i)})`}>
          <rect x="-12" y="-10" width="24" height="20" rx="1" fill={paper} stroke={press.ink} strokeWidth=".9" />
          <text y="4" textAnchor="middle" className={styles.inkLabel}>{bit}</text>
        </g>
      ))}
    </g>
  )
}

export function Residues({ id }: { id: string }) {
  return (
    <>
      <rect width="400" height="250" fill={press.apricot} />
      <rect x="21" y="11" width="369" height="227" fill={texture(id, 'dots')} opacity=".5" />
      <g stroke={press.ink} fill="none">
        <path d="M37 47h329M37 193h329" opacity=".36" strokeWidth=".8" />
        <path d="M93 55h76v126H93z" fill={texture(id, 'hatch')} opacity=".66" />
        <path d="M88 50h76v126H88z" fill={press.amber} strokeWidth="1.4" />
        <path d="M96 58h60v110H96z" strokeWidth=".65" />
        {[0, 1, 2, 3].map(i => <path key={i} d={`M61 ${wireY(i)}H88m76 0h32`} />)}
      </g>
      <BitBlock x={48} bits={[0, 1, 1, 0]} paper={press.paper} />
      <text x="126" y="111" textAnchor="middle" className={styles.display}>S</text>
      <text x="126" y="131" textAnchor="middle" className={styles.legend}>S-BOX</text>
      {pbox.map((source, dest) => {
        const y = wireY(source), target = wireY(dest)
        const wire = `M197 ${y}H212C246 ${y} 278 ${target} 308 ${target}H323`
        return (
          <g key={source} fill="none">
            <path d={wire} stroke={press.apricot} strokeWidth="6.5" />
            <path d={wire} stroke={substituted[source] ? press.prussian : press.ink} strokeWidth={substituted[source] ? 2.8 : 1.1} />
            <circle cx="197" cy={y} r="3" fill={press.paper} stroke={press.ink} />
          </g>
        )
      })}
      <BitBlock x={337} bits={pbox.map(i => substituted[i])} paper={press.paper} />
      <g className={styles.legend}>
        <text x="37" y="35">in · 0x6</text><text x="209" y="35">P-BOX</text><text x="365" y="35" textAnchor="end">out · 0x9</text>
      </g>
      <path d="M45 212h33m11 0h72m11 0h155m-4-3 5 3-5 3" stroke={press.ink} fill="none" strokeWidth=".8" />
      <text x="89" y="229" className={styles.finePrint}>S(6) = A</text>
      <text x="208" y="229" className={styles.finePrint}>P(1010) = 1001</text>
    </>
  )
}
