import type { UserActivityPoint, UserSkillDimension } from './api/userProfileApi'
import { dimensionDefinition } from './skillDimensionRegistry'

/** 个人档案固定展示最近一年（52 周）的统计，与后端 overview 的 window 参数一致。 */
export const PROFILE_WINDOW = '365d'

function dateOnly(date: Date) {
  return date.toISOString().slice(0, 10)
}

export function profileDateRange(now = new Date()) {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const from = new Date(to)
  from.setUTCDate(from.getUTCDate() - 364)
  return { from: dateOnly(from), to: dateOnly(to) }
}

export interface HeatmapCell {
  key: string
  date: string | null
  point: UserActivityPoint | null
  level: 0 | 1 | 2 | 3 | 4
}

export function activityLevel(total: number): HeatmapCell['level'] {
  if (total <= 0) return 0
  if (total === 1) return 1
  if (total === 2) return 2
  if (total <= 4) return 3
  return 4
}

export function buildHeatmapCells(points: UserActivityPoint[], from: string, to: string): HeatmapCell[] {
  const source = new Map(points.map((point) => [point.date, point]))
  const start = new Date(`${from}T00:00:00Z`)
  const end = new Date(`${to}T00:00:00Z`)
  start.setUTCDate(start.getUTCDate() - start.getUTCDay())
  end.setUTCDate(end.getUTCDate() + (6 - end.getUTCDay()))

  const cells: HeatmapCell[] = []
  for (const cursor = new Date(start); cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    const date = dateOnly(cursor)
    if (date < from || date > to) {
      cells.push({ key: `outside-${date}`, date: null, point: null, level: 0 })
      continue
    }
    const point = source.get(date) ?? null
    cells.push({ key: date, date, point, level: activityLevel(point?.total ?? 0) })
  }
  return cells
}

export { buildTrendGeometry, radarPolygon } from '../../shared/chartGeometry'

export function orderedDimensions(dimensions: UserSkillDimension[]) {
  const source = new Map(dimensions.map((item) => [item.id, item]))
  return ['web', 'pwn', 'reverse', 'crypto', 'forensics-ir', 'pentest-osint', 'misc-ai-ppc', 'other']
    .map((id) => source.get(id))
    .filter((item): item is UserSkillDimension => Boolean(item))
}

export function profileDimensionLabel(id: string) {
  return dimensionDefinition(id).shortLabel
}
