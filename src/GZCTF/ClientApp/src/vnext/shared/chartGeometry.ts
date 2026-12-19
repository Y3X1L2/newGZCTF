export interface TrendSample {
  date: string
  delta: number
  cumulativeSolved: number
}

export const RADAR_RADIUS = 86

export function radarPoint(index: number, count: number, radius: number) {
  const angle = (-90 + (360 / count) * index) * (Math.PI / 180)
  return { x: 120 + Math.cos(angle) * radius, y: 120 + Math.sin(angle) * radius }
}

function polygonPoint(index: number, count: number, radius: number) {
  const { x, y } = radarPoint(index, count, radius)
  return x.toFixed(2) + ',' + y.toFixed(2)
}

export function radarPolygon(dimensions: { radarValue: number }[], radius = RADAR_RADIUS) {
  return dimensions
    .map((dimension, index) => polygonPoint(index, dimensions.length, (dimension.radarValue / 100) * radius))
    .join(' ')
}

export function radarGrid(count: number, radius: number) {
  return Array.from({ length: count }, (_, index) => polygonPoint(index, count, radius)).join(' ')
}

export interface TrendGeometry {
  line: string
  area: string
  points: Array<{ x: number; y: number; point: TrendSample }>
  maximum: number
}

export function buildTrendGeometry(trend: TrendSample[], width = 720, height = 220): TrendGeometry {
  const plotTop = 16
  const plotBottom = height - 24
  const maximum = Math.max(1, ...trend.map((item) => item.cumulativeSolved))
  const points = trend.map((point, index) => ({
    x: trend.length <= 1 ? 0 : (index / (trend.length - 1)) * width,
    y: plotBottom - (point.cumulativeSolved / maximum) * (plotBottom - plotTop),
    point,
  }))
  const line = points.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ')
  const area = points.length ? `0,${plotBottom} ${line} ${width},${plotBottom}` : ''
  return { line, area, points, maximum }
}
