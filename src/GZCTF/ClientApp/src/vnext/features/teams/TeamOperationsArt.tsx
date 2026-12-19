import { useArtId } from '../../shared/art/artIds'
import { Grain, PrintDefs } from '../../shared/art/print'
import styles from './TeamOperationsArt.module.css'

const WIDTH = 680
const HEIGHT = 442
const ink = 'var(--team-art-ink)'
const blue = 'var(--team-art-blue)'
const edge = 'var(--team-art-edge)'
const paper = 'var(--team-art-paper)'
const cover = 'var(--team-art-cover)'
const chart = 'var(--team-art-chart)'
const slip = 'var(--team-art-slip)'
const flag = 'var(--team-art-flag)'

const folioEdge = 'M-11 24Q-3 1 26 1L62 3l40-3 46 2 38-2q24 0 41 8 21-8 54-7l78 1 52-2 87 2 72-3 51 3q46 2 61 24l3 391q-7 24-46 24l-70-2-76 2-89-1-58 2-64-4q-42-1-56-9-22 9-57 9l-57 1-58-3-39 2q-33-1-37-28Z'
const fieldSheet = 'M255 16l15-5 20 3 14-2 31 5 23 1 26 4 17-1 21 5 38 4 11 5 29 1 13 6 32 1 29 6 27 1 19 6 31-1q12 10 30 8l-3 43 3 34-4 38 2 45-4 29 1 32-4 22 1 30-4 16-8 7-22 2-19-4-28 1-23-6-31-1-20-6-33-2-28-7-26 1-16-5-31-3-29-8-20 2-22-6-29-1-17-12 2-42-3-38 3-36-1-31 3-37-2-27 5-31-2-31Z'
const tracingSlip = 'M97 291l14-10 23 2 15-5 30 1 19-6 31 1 32-8 36 2 17-6 27 1 17-7 17 5 4 31 12 12 1 31 10 24-11 14-18 2-16 11-27 3-14 8-28 5-17 10-23-1-24 12-20-2-14 6-30-1-25 7-12-6-28 3-8-12 4-25-6-19 4-24-2-22 5-14Z'

const ridges = [
  'M-14 158 21 135l35-65 10 14 12 4 30 36 14-28 15-14 20 22 6-3 23 22 12-8 18 15 24 11 22 23',
  'M-10 189 16 167l20-24 20-45 9-15 8 8-4 9 10-2 13 19 9 9 23 9 12-21 22-12 31 24 18 11 24 4 22 21',
  'M-10 219 10 189l31-28 21-37 15-14 17 21 19 14 23 4 13 10 33 4 32 12 36 5',
  'M-13 248 19 226l22-39 33-22 37-3 16 12 31 8 16 12 34-4 28 10',
  'M-12 272l26-22 23-14 29-45 36-7 17-10 17 2 13 19 22 13 33 11 27-2',
  'M-8 309l31-27 31-10 33-52 24-9 18 3 31 14 21 2 31 14',
  'M-8 343l30-20 19-22 34-14 36-27 23-5 30 5 29-4 28 7',
  'M-11 372l28-25 28-12 47-32 26-8 30 2 22-3 40 14',
  'M-10 411l43-34 27-12 33-35 24-16 26-3 37 8 41-2',
  'M-11 423 24 397l29-12 41-19 33-32 28 5 22 10 38-5',
]

const slopeFaces = [
  'M14 173 55 73l10 13-21 48-13 16-17 27Z',
  'M67 91l13 4 25 30-24-9-13-12Z',
  'M5 223l37-55 33-39 11 15-17 11-13 22-33 25Z',
  'M60 219l43-49 23 6 15 13-19-5-19 10-11 17-24 17Z',
  'M-9 290l38-37 45-61-11 28-36 53-38 28Z',
  'M16 331l25-30 41-42 34-28 14-1-29 24-12 17-37 25-31 33Z',
  'M-1 403l29-43 33-25 39-17-16 15-33 19-23 28Z',
]

// Offset each nested contour slightly so the ridges look like drawn terrain.
const contourSizes = [1.8, 1.61, 1.44, 1.28, 1.12, .96, .81, .66, .51, .35]

function Contours({ shape, x, y, angle = 0 }: { shape: string; x: number; y: number; angle?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      {contourSizes.map((size, index) => (
        <use
          href={`#${shape}`}
          key={size}
          opacity={index % 3 === 0 ? '.72' : '.5'}
          strokeWidth={(index % 3 === 0 ? 1.1 : .8) / size}
          transform={`translate(${index % 3} ${index % 2}) scale(${size})`}
        />
      ))}
    </g>
  )
}

const stations = [[122, 378], [208, 345], [285, 297], [295, 114], [341, 218], [367, 139], [426, 77], [456, 89], [475, 136], [513, 247], [561, 219], [612, 203], [389, 264], [357, 305], [424, 286]]
const corrections = [[60, 74], [119, 233], [144, 192], [202, 157], [330, 113], [370, 101], [408, 158], [459, 254], [603, 172], [363, 300]]
const perforations = [[119, 296], [111, 317], [106, 340], [101, 359], [95, 378], [91, 400], [91, 419]]

export function TeamOperationsArt() {
  const id = useArtId('team-operations')
  const chartClip = `${id}-chart`
  const slipClip = `${id}-slip`
  const grid = `url(#${id}-survey-grid)`
  const hatch = `url(#${id}-pencil-hatch)`

  return (
    <svg
      aria-label="手绘战队作战图。山脊草图和蓝色描图纸上的两条路线在图上的复核点汇合，最后抵达同一面旗帜。"
      className={styles.plate}
      role="img"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    >
      <PrintDefs grain={.29} id={id} />
      <defs>
        <clipPath id={chartClip}><path d={fieldSheet} /></clipPath>
        <clipPath id={slipClip}><path d={tracingSlip} /></clipPath>
        <filter height="100%" id={`${id}-paper-cloud`} width="100%" x="0" y="0">
          <feTurbulence baseFrequency=".09" numOctaves="4" seed="9" stitchTiles="stitch" type="fractalNoise" />
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer><feFuncA tableValues="0 .39" type="table" /></feComponentTransfer>
        </filter>
        <filter id={`${id}-dry-pencil`}>
          <feTurbulence baseFrequency=".35" numOctaves="3" seed="21" type="fractalNoise" />
          <feDisplacementMap in="SourceGraphic" scale="2.1" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <pattern height="12" id={`${id}-survey-grid`} patternTransform="rotate(1)" patternUnits="userSpaceOnUse" width="12">
          <path d="M12 0H0V12" fill="none" stroke={ink} strokeOpacity=".32" strokeWidth=".55" />
        </pattern>
        <pattern height="5" id={`${id}-pencil-hatch`} patternTransform="rotate(36)" patternUnits="userSpaceOnUse" width="4">
          <path d="M.6-1q-.3 3 0 7m1.9-4v3" fill="none" stroke={ink} strokeOpacity=".71" strokeWidth=".62" />
        </pattern>
        <path d="M-76-4c3-17 38-19 54-14 18 5 28 1 44-5 20-7 52-8 63 7 9 12-9 29-26 32-22 4-38-4-57 0-29 5-50 13-67 3C-74 15-80 8-76-4Z" id={`${id}-ridge`} />
        <path d="M-51 0c7-8 21-7 25-18 6-11 16-9 25-4 9 7 11 18 25 19 11 1 19-5 29 4 12 10-5 23-17 26-13 2-27-6-41-3C-23 28-66 18-51 0Z" id={`${id}-hill`} />
      </defs>

      <rect fill={cover} height={HEIGHT} width={WIDTH} />
      <path d={folioEdge} fill={paper} stroke={edge} strokeWidth="1.8" />
      <path d="M2 23q19-16 38-16l94-2q63-4 91 8 13-8 65-8l74 1 42-3 75 3 80-2q84-2 113 20M2 30Q4 6 39 10l98-2q47-2 81 9l10-2q37-9 87-5m-308 411q23 15 57 12l99 1q40-3 63-10 21 9 57 9l85-1 69 4 70-3 58 1q76 4 105-12" fill="none" opacity=".62" stroke={edge} strokeWidth="1.2" />
      <path d="M226 9q8 25 4 49l3 52-3 54 4 53-4 58 2 46-4 55 1 57-9-2-2-53 3-53-2-50 3-55-3-58 3-53-4-56L219 9Z" fill={edge} opacity=".37" />
      <path d="M228 11q-2 44 2 97t1 100q-3 42 0 93t-3 129" fill="none" stroke={edge} strokeWidth="1.6" />
      <path d="M10 9 22 17l2 12L4 18M13 417l26 16-33-4M447 406l45 6 17-3 43 10 41 1 92 13M68 11l65 9 24-3 48 12M569 434l20-21 42-3 49-28" fill="none" opacity=".45" stroke={edge} strokeWidth="1" />

      <g strokeLinecap="round" strokeLinejoin="round">
        <g fill={hatch} stroke={ink} strokeOpacity=".42" strokeWidth=".66">
          {slopeFaces.map((face) => <path d={face} key={face} />)}
        </g>
        <g fill="none" stroke={ink}>
          {ridges.map((ridge, index) => (
            <path d={ridge} key={ridge} opacity={index < 3 ? '.69' : '.43'} strokeWidth={index < 3 ? '1.18' : '.81'} />
          ))}
          <path d="M1 121l22-20 12 6 22-30m54 52 15-18 9-4m17 26 16 13 19 6m-77 19 9 3 11 11m-119 7 20-15m7 143 24-11m-49 71 18-12 21-5" opacity=".46" strokeWidth="1.1" />
          <path d="M1 143c20-19 39-20 49-33M65 100l16 23m-9-25 18 26m22 8 12 7m-83 62 18-25m-14 32 19-31m12 58 16-24m-9 28 14-19m-56 43 19-25m-37 37 22-20m1 39 18-20m-47 54 21-27m-13 27 20-19m31-5 23-21" opacity=".6" strokeWidth=".72" />
          <path d="M16 342q17-49 45-72 25-25 57-38 14-4 25-28t40-27l20-20" opacity=".73" strokeDasharray="6 4" strokeWidth="1.65" />
        </g>

        <path d={tracingSlip} fill={cover} opacity=".72" transform="translate(0 4)" />
        <path d={tracingSlip} fill={slip} stroke={edge} strokeWidth=".69" />
        <g clipPath={`url(#${slipClip})`} fill="none">
          <rect fill={grid} height={HEIGHT} opacity=".67" width={WIDTH} />
          <g stroke={blue}>
            <Contours angle={-28} shape={`${id}-hill`} x={183} y={326} />
            <path d="M84 406c37-43 69-33 91-56 31-32 69-16 97-42 28-24 70-15 123-55M83 413c38-43 70-33 96-57 27-28 68-18 95-44 29-24 72-13 125-54" opacity=".42" strokeWidth=".9" />
          </g>
          <path d="m96 277 18 15 55 20 41 37 27 13 33 40m44-126 10 27 16 14 20 46 34 7" opacity=".65" stroke={paper} strokeWidth="1.15" />
        </g>
        {perforations.map(([x, y]) => <circle cx={x} cy={y} fill={paper} key={y} r="3.9" stroke={edge} strokeWidth=".55" />)}

        <path d={fieldSheet} fill={cover} opacity=".76" transform="translate(2 5)" />
        <path d={fieldSheet} fill={chart} stroke={edge} strokeWidth=".75" />
        <g clipPath={`url(#${chartClip})`} fill="none">
          <rect fill={grid} height={HEIGHT} width={WIDTH} />
          <g stroke={ink}>
            <Contours angle={12} shape={`${id}-ridge`} x={590} y={73} />
            <Contours angle={14} shape={`${id}-hill`} x={328} y={195} />
            <Contours angle={-27} shape={`${id}-ridge`} x={599} y={322} />
            <path d="M252 91c24-13 36-22 48-45 9-18 25-22 38-23m-87 73c28-12 43-25 54-47 8-13 17-20 31-23m-83 82c25-10 47-26 58-49 7-14 16-25 31-25m310 139c6 12 9 15 28 22m-33-15c8 15 16 19 35 25" opacity=".51" strokeWidth=".87" />
            <path d="M253 103l21-1m-20-26 18 1m-16-12 15 1m-17-12 19 1m387 67 16 2m-21 9 20 3m-19 9 12 2m-8 75 10 1m-11 10 11 2m-20 65 16 4m-44 49 2 13m-12-14 3 16m-13-18 2 12m-9-13 2 12m-246-301v16m-11-17v13m-10-14v13" opacity=".68" strokeWidth="1" />
            <path d="M573 60c8-10 16-17 32-14 13 2 25 12 29 22 3 8-11 11-17 5-16-17-31 2-44-7Zm-5 266c14-14 28-13 41-13 19-1 26-17 45-19 12-1 12 10 1 16-26 16-57 20-74 24-11 3-17-1-13-8Z" fill={hatch} opacity=".65" strokeWidth=".82" />
          </g>
          <path d="M259 22l17 15 16 5 14 24 2 29m-52 187 16 9 21 3 19 12 11 4 11 14m239-273 9 20 9 6 3 12m36 225 5 20 13 9 2 15" opacity=".54" stroke={paper} strokeWidth="1.1" />
        </g>

        <g fill="none" stroke={ink}>
          <path d="m122 378 86-33 77-48-20 68-57-20m77-48 72 8 32-41 70-10 54-7 48-28 51-16m-317-89 46 104 26-79 59-62 30 12 19 47-86 126m-22-123 108-3 38 111m-59-158-53 118 158 12m-202 45 35-57 13-71m126 0 41 19 52 15m-165 85-35 32-67 19" opacity=".74" strokeDasharray="3.2 3.8" strokeWidth=".96" />
          <path d="M297 111c20 1 22-8 35 2 21 14 32-4 39-12l34-21m-49 223c9-8 20-5 34-18 22-20 10-19 21-30m132-32c24-1 39-28 60-51 10-10 28-13 44-23" opacity=".82" strokeDasharray="6 4.5" strokeWidth="1.66" />
          <path d="M299 110q25-46 55-43l-8-4m8 4-7 6m-10 215q34-12 56-49l-8 5m8-5-1 10m97-164q14 29 39 30l-7-8m7 8-9 2m61 24q16 2 15 25l-3-6m3 6 4-6m-235 153q27-7 48-23l-8 2m8-2-3 7" opacity=".77" strokeWidth="1.4" />
          {stations.map(([x, y]) => <circle cx={x} cy={y} key={`${x}-${y}`} opacity=".82" r="2.45" strokeWidth="1.02" />)}
          {corrections.map(([x, y]) => (
            <path d={`M${x - 3.6} ${y - 3.5}l7 7.2m.25-7.3-7.7 7.1`} key={x} opacity=".78" strokeWidth="1.55" />
          ))}
        </g>

        <g fill="none" filter={`url(#${id}-dry-pencil)`} strokeLinecap="round">
          <path d="M55 76q9 2 15 20t45 34q22 3 44 9t67 5q17 3 32 10 31 14 60 12 35 1 78 15l45 26" stroke={ink} strokeWidth="3.3" />
          <path d="M56 78q7 9 14 16 13 28 46 37l42 6 30 6 36-1 34 12q32 13 59 10l34 7 48 13 40 23" opacity=".69" stroke={ink} strokeWidth="1.4" />
          <path d="M122 378c28-11 54-9 86-33 31-22 46-18 77-48 13-13 27-30 51-31 22-2 42-20 56-35q15-13 49-24" stroke={blue} strokeWidth="3.05" />
          <path d="M121 381c27-12 54-9 86-34 29-20 52-21 78-48 16-15 26-30 51-33m44-26q17-25 59-31" opacity=".64" stroke={blue} strokeWidth="1.15" />
          <path d="M441 207q20 0 37-8l22-3 14 2 15-2m-19-5 10 6-10 6m-247-63-10 18m15-16-11 18m68 96-4 15m8-15-4 15" stroke={ink} strokeWidth="2.6" />
        </g>

        <path d="M426 203q2-12 14-12 14-2 17 12 2 12-10 17-13 6-20-4-4-5-1-13Zm5 10c-4-8 1-15 8-17 8-2 14 4 13 11-1 10-16 13-21 6Z" fill="none" stroke={ink} strokeWidth="1.5" />
        <circle cx="441" cy="207" r="4.5" fill={ink} />
        <path d="m436 188-2-5m12 5 2-5m8 8 5-4m-33 36-2 5m13-4-1 6m10-9 4 5" fill="none" opacity=".65" stroke={ink} strokeWidth="1.05" />
        <path d="M528 196q1-24 0-42l7 2 7 3 9 5 10 4-10 4-10 5-12 3" fill={flag} stroke={flag} strokeLinejoin="round" strokeWidth="1.8" />
        <path d="m531 159 6 3m1 8 10-1-8 4m-9-7 3 1" fill="none" opacity=".36" stroke={chart} strokeWidth=".72" />
      </g>
      <rect className={styles.paperTexture} filter={`url(#${id}-paper-cloud)`} height={HEIGHT} pointerEvents="none" width={WIDTH} />
      <Grain height={HEIGHT} id={id} width={WIDTH} />
    </svg>
  )
}

export default TeamOperationsArt
