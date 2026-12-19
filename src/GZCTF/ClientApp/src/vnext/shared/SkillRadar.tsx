import styles from './SkillRadar.module.css'
import { radarGrid, radarPoint, radarPolygon, RADAR_RADIUS } from './chartGeometry'

type Axis = { id: string; label: string; radarValue: number }

export function SkillRadar({
  axes,
  comparison,
  label,
  activeId,
  onInspect,
}: {
  axes: Axis[]
  comparison?: number[]
  label: string
  activeId: string | null
  onInspect?: (id: string) => void
}) {
  const current = axes.findIndex((axis) => axis.id === activeId)
  return (
    <svg
      aria-label={label}
      aria-keyshortcuts={onInspect ? 'ArrowLeft ArrowRight' : undefined}
      className={styles.radar}
      role="img"
      tabIndex={onInspect ? 0 : undefined}
      viewBox="0 0 240 240"
      onPointerMove={
        onInspect &&
        ((event) => {
          const box = event.currentTarget.getBoundingClientRect()
          const x = event.clientX - box.left - box.width / 2
          const y = event.clientY - box.top - box.height / 2
          const angle = Math.atan2(x, -y)
          const index = (Math.round((angle * axes.length) / (2 * Math.PI)) + axes.length) % axes.length
          if (axes[index]) onInspect(axes[index].id)
        })
      }
      onKeyDown={
        onInspect &&
        ((event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          event.preventDefault()
          const step = event.key === 'ArrowLeft' ? -1 : 1
          onInspect(axes[(current + step + axes.length) % axes.length].id)
        })
      }
    >
      {[22, 43, 64, RADAR_RADIUS].map((radius) => (
        <polygon className={styles.radarGrid} key={radius} points={radarGrid(axes.length, radius)} />
      ))}
      {axes.map((axis, index) => {
        const spoke = radarPoint(index, axes.length, RADAR_RADIUS)
        const text = radarPoint(index, axes.length, 108)
        return (
          <g className={styles.axisGroup} data-active={activeId === axis.id || undefined} key={axis.id}>
            <line className={styles.radarAxis} x1="120" x2={spoke.x} y1="120" y2={spoke.y} />
            <text className={styles.radarLabel} textAnchor="middle" x={text.x} y={text.y + 4}>
              {axis.label}
            </text>
          </g>
        )
      })}
      <polygon className={styles.radarValue} points={radarPolygon(axes)} />
      {comparison?.length === axes.length && (
        <polygon
          className={styles.comparison}
          points={radarPolygon(comparison.map((radarValue) => ({ radarValue })))}
        />
      )}
    </svg>
  )
}
