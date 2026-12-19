import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { normalizeAwdpAttackLog, normalizeAwdpPatchSubmission } from '../../awdp/awdpDomain'
import { AwdpRecordTable } from './AwdpRecordTable'

const patches = [
  normalizeAwdpPatchSubmission({ id: 1, submittedAt: 100, teamName: '甲队' }),
  normalizeAwdpPatchSubmission({ id: 2, submittedAt: 300, teamName: '乙队' }),
]
const attacks = [
  normalizeAwdpAttackLog({ time: 200, attackerTeam: '丙队', victimTeam: '甲队', points: 50 }, 0),
]

describe('AWDP 比赛记录', () => {
  it('按时间倒序交错显示两类记录', () => {
    render(<AwdpRecordTable filter="records" patches={patches} attacks={attacks} />)
    const [, first, second, third] = screen.getAllByRole('row')
    expect(first).toHaveTextContent(/补丁.*乙队/)
    expect(second).toHaveTextContent('丙队目标 · 甲队+50')
    expect(third).toHaveTextContent(/补丁.*甲队/)
  })

  it('分类查看时保留专属列，切换后不显示另一类记录', () => {
    const { rerender } = render(<AwdpRecordTable filter="patches" patches={patches} attacks={attacks} />)
    expect(screen.getByText('Checker')).toBeVisible()
    expect(screen.getAllByRole('row')).toHaveLength(3)
    rerender(<AwdpRecordTable filter="attacks" patches={patches} attacks={attacks} />)
    expect(screen.getByText('目标方')).toBeVisible()
    expect(screen.getAllByRole('row')).toHaveLength(2)
  })
})
