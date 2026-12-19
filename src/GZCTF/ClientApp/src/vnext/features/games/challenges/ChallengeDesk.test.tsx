import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ChallengeCategory } from '@Api'
import { ChallengeDesk, ChallengeReceipt } from './ChallengeDesk'

describe('赛题卷宗的阅读顺序', () => {
  it('将有文件名和大小的下载入口放在题干之后，接着展示运行工位、提示和回执', () => {
    render(
      <ChallengeDesk
        challenge={{
          score: 250,
          content: '## 阅读题干',
          context: { url: '/files/notes%20one.txt', fileSize: 2048 },
          hints: ['核对页码。', '查看末页。'],
        }}
        instance={<section aria-label="实验工位" />}
      >
        <ChallengeReceipt points={220} />
      </ChallengeDesk>
    )

    const attachment = screen.getByRole('link', { name: '下载附件 · notes one.txt (2 KB)' })
    expect(attachment).toHaveAttribute('href', '/files/notes%20one.txt')
    expect(attachment).toHaveAttribute('download')
    const sections = [
      screen.getByRole('heading', { name: '阅读题干' }),
      attachment,
      screen.getByRole('region', { name: '实验工位' }),
      screen.getByRole('heading', { name: '提示 1' }),
      screen.getByRole('heading', { name: '提示 2' }),
      screen.getByRole('status'),
    ]
    sections.slice(1).forEach((section, index) => {
      expect(sections[index].compareDocumentPosition(section) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })
    expect(screen.getByRole('status')).toHaveTextContent('本队已攻克此题 · +220 分已计入总分')
  })

  it('前三队荣誉席只排队名，保留对应的星章与可读时间提示', () => {
    const time = Date.UTC(2026, 4, 20, 10, 17)
    const names = ['纸面研究社', '墨线工作台', '黄铜字模', '独活']
    render(
      <ChallengeDesk
        challenge={{}}
        instance={null}
        summary={{
          id: 1,
          title: '路由',
          category: ChallengeCategory.Web,
          score: 100,
          totalFlags: 1,
          solved: 4,
          disableBloodBonus: false,
          bloods: names.map((name, i) => ({ id: i + 1, name, submitTimeUtc: time + i })),
        }}
      >
        {null}
      </ChallengeDesk>
    )
    const leaders = within(screen.getByRole('list', { name: '率先解题的队伍' })).getAllByRole('listitem')
    expect(leaders.map((el) => el.textContent)).toEqual(names.slice(0, 3))
    for (const [i, kind] of ['first', 'second', 'third'].entries()) {
      expect(leaders[i].querySelector(`[data-field-mark="${kind}"]`)).toBeInTheDocument()
      expect(leaders[i].title).toContain(new Date(time + i).toLocaleString('zh-CN'))
    }
  })

  it('省略不可下载的附件和未知的实得分', () => {
    render(
      <ChallengeDesk challenge={{ context: { url: 'data:text/plain,example' } }} instance={null}>
        <ChallengeReceipt />
      </ChallengeDesk>
    )
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByRole('status')).toHaveTextContent('本队已攻克此题')
    expect(screen.getByRole('status')).not.toHaveTextContent(/分已计入/)
  })
})
