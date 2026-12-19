import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { ProfileSkillMap } from './ProfileSkillMap'
import { skillDimensionRegistry } from './skillDimensionRegistry'

it('stops each radar spoke at the outer grid, before the corresponding label', () => {
  const dimensions = skillDimensionRegistry.map(({ id, shortLabel }) => ({
    id,
    label: shortLabel,
    solved: 1,
    attempted: 1,
    acceptedSubmissions: 1,
    submissions: 1,
    successRate: 100,
    benchmarkP90: 4,
    radarValue: 25,
    sampleSufficient: true,
  }))
  render(<ProfileSkillMap dimensions={dimensions} />)

  const radar = screen.getByRole('img', { name: '分类解题雷达图' })
  const axes = radar.querySelectorAll('line')
  const labels = radar.querySelectorAll('text')
  expect(axes).toHaveLength(dimensions.length)
  axes.forEach((axis, i) => {
    const x = Number(axis.getAttribute('x2')) - 120
    const y = Number(axis.getAttribute('y2')) - 120
    expect(Math.hypot(x, y)).toBeCloseTo(86)
    const labelX = Number(labels[i].getAttribute('x')) - 120
    const labelY = Number(labels[i].getAttribute('y')) - 124
    expect(Math.hypot(labelX, labelY)).toBeCloseTo(108)
  })
})
