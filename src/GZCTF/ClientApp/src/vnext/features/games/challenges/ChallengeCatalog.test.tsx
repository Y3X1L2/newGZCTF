import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ChallengeCategory, type ChallengeInfo } from '@Api'
import { ChallengeCatalog } from './ChallengeCatalog'
import { ChallengeTrackNavigator } from './ChallengeTrackNavigator'

function challenge(id: number, category: ChallengeCategory, fields: Partial<ChallengeInfo> = {}): ChallengeInfo {
  return {
    id,
    category,
    title: `测试题 ${id}`,
    score: 250,
    solved: 0,
    totalFlags: 1,
    bloods: [],
    disableBloodBonus: false,
    ...fields,
  }
}

describe('分卷书签与档案封套', () => {
  it('小卷显示实际算珠，大卷用完成比例圆环，全清时换成勾章', () => {
    const groups = [
      { category: 'Crypto', challenges: [1, 2, 3].map((id) => challenge(id, ChallengeCategory.Crypto)) },
      { category: 'Web', challenges: [11, 12, 13, 14, 15, 16].map((id) => challenge(id, ChallengeCategory.Web)) },
    ]
    const props = { groups, category: 'Crypto', onCategoryChange: vi.fn() }
    const { rerender } = render(<ChallengeTrackNavigator {...props} completedIds={new Set([1, 12, 16])} />)
    const crypto = screen.getByRole('button', { name: '密码学' })
    expect(crypto).toHaveAttribute('aria-pressed', 'true')
    expect(crypto).toHaveAccessibleDescription('本队已破译 1 / 3')
    expect(crypto.querySelectorAll('[data-filled]')).toHaveLength(1)
    expect(crypto.querySelector('[data-filled]')?.parentElement?.children).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Web' }).querySelector('[pathLength="100"]')).toBeTruthy()
    expect(within(screen.getByRole('button', { name: '全部题目' })).getByText('3/9')).toBeVisible()
    rerender(<ChallengeTrackNavigator {...props} completedIds={new Set([1, 11, 12, 13, 14, 15, 16])} />)
    const web = screen.getByRole('button', { name: 'Web' })
    expect(web).toHaveAccessibleDescription('本队已破译 6 / 6')
    expect(web.querySelector('[pathLength="100"]')).toBeNull()
    expect(web.querySelector('.lucide-check')).toBeTruthy()
  })

  it('已破译与首解可以共存，只为确有附件或环境的题显示图标', () => {
    const first = challenge(1, ChallengeCategory.Web, {
      solved: 4,
      bloods: [{ id: 7, name: '纸面研究社', submitTimeUtc: 15 }],
    })
    const second = challenge(2, ChallengeCategory.Crypto)
    const onSelect = vi.fn()
    const props = {
      groups: [
        { category: 'Web', challenges: [first] },
        { category: 'Crypto', challenges: [second] },
      ],
      completedIds: new Set([1]),
      category: null,
      status: 'all' as const,
      query: '',
      knownFeatures: new Map([[1, ['题目附件', '动态环境', '含提示']]]),
      onSelect,
      onQueryChange: vi.fn(),
      onStatusChange: vi.fn(),
      onCategoryChange: vi.fn(),
    }
    const { rerender } = render(<ChallengeCatalog {...props} />)
    const catalog = within(screen.getByRole('list', { name: '赛题封套' }))
    const solved = catalog.getByRole('button', { name: first.title })
    expect(solved.querySelector('[data-field-mark="decoded"]')).toHaveTextContent('PWNED')
    expect(within(solved).getByText('纸面研究社')).toBeInTheDocument()
    expect(within(solved).getByTitle('题目附件')).toBeInTheDocument()
    expect(within(solved).getByTitle('动态环境')).toBeInTheDocument()
    expect(solved.querySelector('[data-field-mark="first"]')).toBeTruthy()
    const waiting = catalog.getByRole('button', { name: second.title })
    expect(waiting).not.toHaveTextContent('PWNED')
    expect(waiting.querySelector('[data-field-mark="sealed"]')).toBeTruthy()
    expect(waiting).toHaveTextContent('待破译')
    expect(within(waiting).queryByTitle('题目附件')).toBeNull()
    fireEvent.click(waiting)
    expect(onSelect).toHaveBeenCalledWith(second, waiting)
    rerender(<ChallengeCatalog {...props} query="crypto" />)
    expect(catalog.getAllByRole('button')).toHaveLength(1)
    expect(catalog.getByRole('button', { name: second.title })).toBeInTheDocument()
  })
})
