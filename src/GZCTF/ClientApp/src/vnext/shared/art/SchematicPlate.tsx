import { useArtId } from './artIds'
import { Bytes, Circuit, Sampling } from './schematicElectronics'
import { BookSpine, PlateTextures, press } from './schematicPrint'
import { Timeline, Topology } from './schematicSignals'
import { Residues, Requests } from './schematicSubjects'
import { Bracket, Scorecurve } from './schematicSystems'
import styles from './SchematicPlate.module.css'

const jackets = {
  requests: { Diagram: Requests, spine: press.prussian },
  bytes: { Diagram: Bytes, spine: press.forest },
  residues: { Diagram: Residues, spine: press.amber },
  timeline: { Diagram: Timeline, spine: press.slate },
  topology: { Diagram: Topology, spine: press.prussian },
  circuit: { Diagram: Circuit, spine: press.prussian },
  sampling: { Diagram: Sampling, spine: press.clay },
}

export type SchematicKind = keyof typeof jackets | 'bracket' | 'scorecurve'

export function SchematicPlate({ kind, seed = 0 }: { kind: SchematicKind; seed?: number }) {
  const id = useArtId('schematic')
  if (kind === 'bracket' || kind === 'scorecurve') {
    return (
      <svg aria-hidden="true" className={styles.plate} data-schematic-plate={kind} focusable="false" viewBox="0 0 400 320" preserveAspectRatio="xMidYMid slice">
        <PlateTextures id={id} />
        {kind === 'bracket' ? <Bracket id={id} seed={seed} /> : <Scorecurve id={id} />}
      </svg>
    )
  }
  const { Diagram, spine } = jackets[kind]
  return (
    <svg aria-hidden="true" className={styles.plate} data-schematic-plate={kind} focusable="false">
      <PlateTextures id={id} />
      <svg width="100%" height="100%" viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice">
        <Diagram id={id} />
      </svg>
      <BookSpine id={id} color={spine} />
    </svg>
  )
}
