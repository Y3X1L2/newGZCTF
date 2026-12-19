import { useRef, type ComponentProps } from 'react'
import { useArtId } from './artIds'
import { useCraftedPlayback } from './useCraftedPlayback'
import styles from './CraftedSpot.module.css'

function Ink(props: ComponentProps<'path'>) {
  return <path {...props} vectorEffect="non-scaling-stroke" />
}

function Ring(props: ComponentProps<'circle'>) {
  return <circle {...props} vectorEffect="non-scaling-stroke" />
}

/** Separate the constant-pixel ink from the scaled reveal; vector-effect otherwise shortens
 * pathLength dashes when the 64-unit artboard is printed larger than its nominal size. */
function RevealedLine({ d, motion }: { d: string; motion: 'ink' | 'wake' | 'link' }) {
  const maskId = useArtId('ink-reveal')
  return (
    <>
      <defs>
        <mask height="64" id={maskId} maskUnits="userSpaceOnUse" width="64" x="0" y="0">
          <path d={d} data-motion={motion} pathLength="1" stroke="white" strokeDasharray="1" strokeLinecap="butt" strokeWidth="4" />
        </mask>
      </defs>
      <Ink className={styles.fine} d={d} mask={`url(#${maskId})`} />
    </>
  )
}

function WritingNote() {
  return (
    <>
      <Ink d="m7.5 17 31-4.5 6 4.7 6.4 31.4-35.5 5.6Z" />
      <Ink className={styles.tone} d="m38.5 12.5 6 4.7-5.4 1Z" />
      <Ink className={styles.fine} d="m38.5 12.5.6 5.7 5.4-1M13.8 25.8l21.6-3.3m-20.4 9 16.8-2.4m-15.8 22 32.3-5" />
      <RevealedLine d="M17 40q2.6-.9 3.9-4.1c1.3-2.7 2 .2 1.1 2.5s3.4-2.6 4.3-2.8-.1 2.6 1.3 2.4 3-3.9 4.2-3.7-.5 2.7 1.1 2.5 3.1-2.2 5.6-2.8" motion="ink" />
      <g data-motion="pen" transform="translate(40 32)">
        <Ink className={styles.paper} d="m0 0 .7-7.1 7.6-15.6q.7-1.7 2.5-.9l1.4.7q1.3.6.5 2.2L5.4-4.9Z" />
        <Ink className={styles.fine} d="m.7-7.1 4.7 2.2M0 0l2.9-4.7m4.2-15.5 4.6 2.1m-1.5-1.6-2.8 6" />
      </g>
    </>
  )
}

function PaperPlane() {
  return (
    <>
      <RevealedLine d="M4.5 47c4.7 7.3 15.2 6.1 16.4-.2.6-3.2-2.5-5.9-5.3-4-3.6 2.5.8 8.1 7.3 5.1 3.4-1.5 6.2-5.3 8.9-9.8" motion="wake" />
      <g data-motion="plane">
        <Ink className={styles.paper} d="M16.6 25.6 57.4 9l-15 35.7-10.6-8.6-7.7 5.5-1.9-10.9Z" />
        <Ink className={styles.tone} d="m22.2 30.7 35.2-21.7-28.3 24.8-5 7.8Z" />
        <Ink className={styles.fine} d="M22.2 30.7 57.4 9 29.1 33.8l-5 7.8m5-7.8 2.7 2.3" />
      </g>
    </>
  )
}

function NodeCursor() {
  return (
    <>
      <RevealedLine d="M30 19.1q8.2-3.3 16.1-3" motion="link" />
      <RevealedLine d="M18.7 32.8q-1.8 6.1-1.4 12.5" motion="link" />
      <Ring className={`${styles.tone} ${styles.nodeWash}`} cx="19.5" cy="21.8" data-motion="node" r="11" />
      <Ring cx="19.5" cy="21.8" r="11" />
      <Ring cx="50.2" cy="16.2" r="4.1" />
      <Ring cx="17.4" cy="49.9" r="4.5" />
      <g data-motion="cursor">
        <Ink className={styles.paper} d="m23.2 23.4 23.3 10.9-9 1.5 6.6 9.2-4 2.8-6.7-9.5-4.7 7.4Z" />
        <Ink className={styles.fine} d="m28.7 45.7 2-.6 2.9-4.5m6.5 7.2 1.9-.1 3.4-2.4-1.3-.3" />
      </g>
    </>
  )
}

function UnlockKey() {
  return (
    <>
      <g data-motion="shackle">
        <Ink d="m14.7 30.5-.4-11.3c-.5-12.5 17.2-13.3 17.6-1.3l.1 4.1" />
        <Ink className={styles.fine} d="m18.9 29.3-.4-10.3c-.2-6.9 9.1-7.1 9.4-.7l.1 4.3 4-.6" />
      </g>
      <Ink className={styles.paper} d="m10.3 29.1 24.5-2.8 2 21.4-24.9 3.7Z" />
      <Ink className={styles.tone} d="m30.8 27 4-.7 2 21.4-4.1.6Z" />
      <Ink className={styles.fine} d="m31 27 1.7 21.4m-9.9-9.9.2 4.1" />
      <Ring cx="22.7" cy="37" r="1.7" />
      <g data-motion="key">
        <Ink className={styles.paper} d="m23 37.3 3.7-2.5 2.1 1.1 1.9-2.5 3 1.1 7.9-2.5c.3-7.7 11.4-9.1 14.1-2.2 3 7.5-5.8 12.7-11.3 6.9l-19 5Z" />
        <Ring className={styles.fine} cx="49.2" cy="32.3" r="2.8" />
      </g>
    </>
  )
}

function ScanSheet() {
  return (
    <>
      <Ink d="m9.4 10.4 30.5 1.2 6.3 6.6-1.6 34-37.2-1.5Z" />
      <Ink className={styles.tone} d="m39.9 11.6 6.3 6.6-6.6-.4Z" />
      <Ink className={styles.fine} d="m39.9 11.6-.3 6.2 6.6.4m-30.9 3 10.2.5" />
      <Ink className={styles.fine} d="m14.6 29.4 15.3.5m-15.5 6.7 13.3.5" data-motion="text" />
      <g data-motion="lens">
        <Ring className={styles.paper} cx="36.9" cy="35.8" r="9.3" />
        <Ink className={styles.fine} d="M30.6 35.2a6.4 6.4 0 0 1 6-5.8m-4.7 7.9 7.5.3m-6.5-3.5 4.8.2" />
        <Ink className={styles.paper} d="m42.6 43.4 2.2-2.3 9.4 8.3q1.3 1.3-.2 2.8-1.3 1.3-2.5.2Z" />
      </g>
    </>
  )
}

const drawings = {
  'writing-note': WritingNote,
  'paper-plane': PaperPlane,
  'node-cursor': NodeCursor,
  'unlock-key': UnlockKey,
  'scan-sheet': ScanSheet,
}

export type CraftedSpotKind = keyof typeof drawings

/** A decorative focal sketch, drawn in its completed pose. */
export function CraftedSpot({ kind, className }: { kind: CraftedSpotKind; className?: string }) {
  const ref = useRef<SVGSVGElement>(null)
  useCraftedPlayback(ref, kind)
  const Drawing = drawings[kind]
  return (
    <svg aria-hidden="true" className={className ? `${styles.spot} ${className}` : styles.spot} data-crafted-spot={kind} focusable="false" height="56" ref={ref} viewBox="0 0 64 64" width="56">
      <Drawing />
    </svg>
  )
}
