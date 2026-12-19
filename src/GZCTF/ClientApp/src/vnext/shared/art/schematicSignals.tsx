import { press, texture } from './schematicPrint'
import styles from './SchematicPlate.module.css'

const layers = [
  { name: 'Ethernet', size: '14 B', color: press.mint },
  { name: 'IPv4', size: '20 B', color: press.blue },
  { name: 'UDP', size: '8 B', color: press.paper },
]

export function Timeline({ id }: { id: string }) {
  return (
    <>
      <rect width="400" height="250" fill={press.blue} />
      <rect x="30" width="225" height="250" fill={texture(id, 'dots')} />
      <path d="M44 192H242M44 187v10m40-8v6m40-8v8m40-6v6m40-8v8" fill="none" stroke={press.ink} strokeWidth=".8" />
      <g transform="translate(0 -6)">
        {layers.map((layer,i) => (
          <g key={layer.name} transform={`translate(${47 + i * 10} ${115 - i * 31})`}>
            <path d="M0 22 30 0h123l-30 22z" fill={layer.color} stroke={press.prussian} strokeWidth="1.3" />
            <path d="M0 22h123v17H0zM123 22l30-22v17l-30 22z" fill={press.paper} stroke={press.prussian} strokeWidth="1.1" />
            <path d="M0 22h123v17H0z" fill={texture(id, 'hatch')} opacity=".18" />
            <path d="M40 19 62 3m19 16L103 3" stroke={press.prussian} opacity=".5" strokeWidth=".8" />
            <text x="7" y="34" className={styles.legend}>{layer.name}</text>
            <text x="96" y="34" className={styles.finePrint}>{layer.size}</text>
          </g>
        ))}
      </g>
      <path d="M150 171h28l4-7 5 13 4-6h26l4-10 5 15 6-5h45" stroke={press.ink} fill="none" strokeWidth="1.3" />
      <g transform="translate(288 113)">
        <path d="M35 43l10-9 31 41-10 8z" fill={press.kraft} stroke={press.prussian} strokeWidth="2" />
        <path d="M45 44l25 31" fill="none" stroke={press.prussian} />
        <circle r="57" fill={press.paper} stroke={press.prussian} strokeWidth="2" />
        <circle r="51" fill={press.slate} stroke={press.prussian} />
        <path d="M-47 0h94m-88-18h82m-80 36h79M0-46v92m-20-86v80m40-80v80" fill="none" stroke={press.mint} strokeWidth=".55" opacity=".5" />
        <path d="M-46 5h9l4-3 6 3h8l5-19 5 28 5-9h6l4-27 5 35 5-8h11l3-4 3 4h10" fill="none" stroke={press.mint} strokeWidth="2.3" />
        <text x="-22" y="33" className={styles.finePrint} color={press.paper}>Δt · 2 ms</text>
      </g>
      <text x="44" y="215" className={styles.legend}>UTC · 09:12:04.032</text>
      <text x="44" y="229" className={styles.finePrint}>capture / frame 128</text>
    </>
  )
}

function Switch({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke={press.prussian}>
      <path d="M-21-5l8-7h34l-7 7z" fill={press.mint} />
      <path d="M-21-5h35v15h-35zM14-5l7-7V3l-7 7z" fill={press.paper} strokeWidth="1.2" />
      {[0,1,2,3].map(i => <rect key={i} x={-17 + i * 7} y="-1" width="4.4" height="3.5" fill={press.prussian} />)}
    </g>
  )
}

export function Topology({ id }: { id: string }) {
  const nodes = [[58, 63], [93, 44], [49, 142], [101, 183], [295, 67], [349, 91], [341, 182], [286, 202]]
  return (
    <>
      <rect width="400" height="250" fill={press.mint} />
      <path d="M237 0H400V250H173Z" fill={press.blue} />
      <path d="M237 0H400V250H173Z" fill={texture(id,'grid')} />
      <path d="M40 31h120v162H40zM266 41h100v173H266z" fill="none" stroke={press.prussian} strokeDasharray="4 5" opacity=".65" />
      <g stroke={press.prussian} fill="none">
        <path d="M58 63l51 42-16-61m16 61-60 37m60-37-8 78m181-36 13-80m-13 80 67-56m-67 56 59 35m-59-35 4 55" />
        <path d="M59 63l50 42h34l56 42h83l59 35" stroke={press.paper} strokeWidth="6" />
        <path d="M59 63l50 42h34l56 42h83l59 35" strokeWidth="2.7" />
        <path d="M154 108l3 7-8-1m73 29 6 4-6 4" strokeWidth="1.5" />
      </g>
      {nodes.map(([x,y]) => (
        <g key={x} transform={`translate(${x} ${y})`} stroke={press.prussian} strokeWidth="1.2">
          <rect x="-7" y="-6" width="14" height="10" rx="1" fill={press.paper} />
          <path d="M0 4v3m-5 0H5" />
        </g>
      ))}
      <Switch x={111} y={105} /><Switch x={279} y={147} />
      <g transform="translate(201 147)" stroke={press.prussian} fill={press.paper}>
        <circle r="14" strokeWidth="1.6" />
        <path d="M-8-6 7 6m-5 0h5V1m0-7L-8 6m0-5v5h5" fill="none" />
      </g>
      <text x="42" y="21" className={styles.legend}>subnet A</text>
      <text x="307" y="32" className={styles.legend}>subnet B</text>
      <text x="42" y="218" className={styles.finePrint}>192.0.2.0/24</text>
      <text x="269" y="230" className={styles.finePrint}>198.51.100.0/24</text>
    </>
  )
}
