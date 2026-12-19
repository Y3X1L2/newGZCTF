import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AnswerResult, ChallengeCategory, SubmissionType, type ChallengeItem } from '@Api'
import { ChallengesPage } from './ChallengesPage'

const state = vi.hoisted(() => ({
  solves: [] as ChallengeItem[],
  requested: vi.fn(),
  submit: vi.fn(),
  poll: vi.fn(),
  refresh: vi.fn(),
}))
const summaries = [
  {
    id: 1,
    title: '双轨校准',
    score: 100,
    category: ChallengeCategory.Web,
    totalFlags: 2,
    solved: 4,
    bloods: ['甲队', '乙队', '丙队', '丁队'].map((name, index) => ({
      id: index + 1,
      name,
      submitTimeUtc: 1000 * (index + 1),
    })),
  },
  { id: 2, title: '单轨校准', score: 25, category: ChallengeCategory.Crypto, totalFlags: 1, solved: 1, bloods: [] },
]

vi.mock('../workspace/GameWorkspaceShell', async () => {
  const { useFlagSubmission } = await import('./useFlagSubmission')
  return { useGameWorkspace: () => ({ gameId: 1, game: {}, revision: 0, flagSubmission: useFlagSubmission(1) }) }
})
vi.mock('../gamePlayerApi', () => ({
  useGameChallengeCatalog: () => ({
    data: { challenges: { Web: [summaries[0]], Crypto: [summaries[1]] }, rank: { solvedChallenges: state.solves } },
  }),
  useGameChallenge: (_game: number, id: number, _interval: number, enabled: boolean) => {
    if (!enabled) return {}
    state.requested(id)
    return {
      data: {
        ...summaries[id - 1],
        content: '## 题目说明\n\n观察今日的读数。',
        hints: ['核对第二列。'],
        context: { url: '/assets/table.csv', fileSize: 98 },
        flags: id === 1 ? [{ id: 11 }, { id: 12 }] : [],
      },
    }
  },
  useRefreshAcceptedSubmission: () => state.refresh,
  gamePlayerApi: { submitFlag: state.submit, submissionStatus: state.poll },
}))

function solve(id: number, flagId: number, score: number, type = SubmissionType.Normal): ChallengeItem {
  return { id, flagId, score, type, time: 1 }
}
function RouteLocation() {
  return <output data-testid="url">{useLocation().search}</output>
}
function show(search = '') {
  render(
    <MemoryRouter initialEntries={['/games/1/challenges' + search]}>
      <ChallengesPage />
      <RouteLocation />
    </MemoryRouter>
  )
}
function dismiss() {
  // Native browsers dispatch cancel when the user presses Escape in a modal dialog.
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: false, cancelable: true }))
}
beforeEach(() => {
  state.solves = []
  vi.resetAllMocks()
})

describe('赛题选盘与卷宗', () => {
  it('默认显示所有横票，支持组合方向、攻克状态与关键词筛选，全程不请求题干', () => {
    state.solves = [solve(2, 20, 27)]
    show()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('url')).toBeEmptyDOMElement()
    const nav = within(screen.getByRole('navigation', { name: '学科方向' }))
    const list = within(screen.getByRole('list', { name: '赛题封套' }))
    expect(list.getAllByRole('button')).toHaveLength(2)
    fireEvent.click(nav.getByRole('button', { name: /密码学/ }))
    expect(screen.getByTestId('url')).toHaveTextContent('category=Crypto')
    expect(list.queryByRole('button', { name: '双轨校准' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '已解出' }))
    fireEvent.change(screen.getByRole('searchbox', { name: '搜索赛题' }), { target: { value: '单轨' } })
    expect(list.getByRole('button', { name: '单轨校准' })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '未解出' }))
    expect(screen.queryByRole('button', { name: '单轨校准' })).toBeNull()
    expect(state.requested).not.toHaveBeenCalled()
  })
  it('点击横票打开卷宗，Esc 关闭后保留原筛选、焦点回到该票', async () => {
    show('?category=Web&q=双轨')
    const ticket = screen.getByRole('button', { name: '双轨校准' })
    ticket.focus()
    fireEvent.click(ticket)
    const dialog = screen.getByRole('dialog', { name: '双轨校准' })
    expect(screen.getByTestId('url')).toHaveTextContent('challenge=1')
    const contents = within(dialog)
    expect(contents.getByLabelText('分值 100')).toHaveTextContent('100')
    const leaders = within(contents.getByRole('list', { name: '率先解题的队伍' })).getAllByRole('listitem')
    expect(leaders.map((item) => item.textContent)).toEqual([
      expect.stringContaining('甲队'),
      expect.stringContaining('乙队'),
      expect.stringContaining('丙队'),
    ])
    expect(contents.getByRole('heading', { name: '题目说明' }).parentElement).toHaveAttribute('data-compact-headings')
    dismiss()
    await waitFor(() => expect(ticket).toHaveFocus())
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('url')).toHaveTextContent('category=Web')
    expect(screen.getByTestId('url')).not.toHaveTextContent('challenge')
    expect(ticket).toHaveAccessibleDescription(/附件/)
  })
  it('带题号可以直接打开；完成回执按实际得分，关闭后聚焦对应横票', async () => {
    state.solves = [solve(2, 20, 27)]
    show('?challenge=2')
    const dialog = within(screen.getByRole('dialog', { name: '单轨校准' }))
    expect(dialog.getByRole('status')).toHaveTextContent('+27 分')
    expect(dialog.queryByRole('textbox', { name: 'Flag 内容' })).toBeNull()
    dismiss()
    await waitFor(() => expect(screen.getByRole('button', { name: '单轨校准' })).toHaveFocus())
  })
  it('单 Flag 正确后立刻封缄，在积分返回前不会重交或误报票面分值', async () => {
    state.submit.mockResolvedValue({ id: 92, status: AnswerResult.Accepted })
    let finish!: () => void
    state.refresh.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        })
    )
    show('?challenge=2')
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: '校准样例' } })
    fireEvent.click(dialog.getByRole('button', { name: '提交 Flag' }))
    const receipt = await dialog.findByRole('status')
    await waitFor(() => expect(receipt.querySelector('[data-field-mark="decoded"]')).not.toBeNull())
    expect(receipt).toHaveTextContent('PWNED')
    expect(dialog.getAllByText('PWNED')).toHaveLength(1)
    expect(receipt).not.toHaveTextContent('+25')
    expect(dialog.queryByRole('textbox')).toBeNull()
    state.solves = [solve(2, 20, 27)]
    finish()
    await waitFor(() => expect(dialog.getByRole('status')).toHaveTextContent('+27 分'))
  })
  it('多 Flag 的第一步判对仅显示步骤勾选，积分同步期间仍能填写下一步', async () => {
    state.submit.mockResolvedValue({ id: 92, status: AnswerResult.Accepted })
    let finish!: () => void
    state.refresh.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve
        })
    )
    show('?challenge=1')
    const dialog = within(screen.getByRole('dialog'))
    fireEvent.change(dialog.getByRole('textbox'), { target: { value: '第一项' } })
    fireEvent.click(dialog.getByRole('button', { name: '提交 Flag' }))
    const receipt = await dialog.findByText('Flag 1 已通过')
    expect(receipt.querySelector('[data-field-mark="solved"]')).not.toBeNull()
    expect(dialog.queryByText('PWNED')).toBeNull()
    expect(dialog.getByRole('button', { name: 'Flag 1，已解出' })).toBeDisabled()
    expect(dialog.getByRole('button', { name: 'Flag 2' })).toHaveAttribute('aria-pressed', 'true')
    expect(dialog.getByRole('textbox')).toBeEnabled()
    expect(dialog.getByRole('textbox')).toHaveValue('')
    finish()
  })
  it('无效深链提示错误，可返回总览，不代开第一题', async () => {
    show('?challenge=999')
    await waitFor(() => expect(within(screen.getByRole('dialog')).getByText('题目加载失败')).toBeVisible())
    expect(state.requested).not.toHaveBeenCalled()
    dismiss()
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByRole('button', { name: /全部题目/ })).toHaveFocus()
  })
  it('跨步骤判题不会覆盖另一份草稿或显示上一项的反馈', async () => {
    let finish!: (result: { id: number; status: AnswerResult }) => void
    state.submit.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve
        })
    )
    show('?challenge=1')
    const dialog = within(screen.getByRole('dialog'))
    const field = dialog.getByRole('textbox', { name: 'Flag 内容' })
    fireEvent.change(field, { target: { value: '第一项草稿' } })
    fireEvent.click(dialog.getByRole('button', { name: '提交 Flag' }))
    await waitFor(() => expect(state.submit).toHaveBeenCalledTimes(1))
    fireEvent.click(dialog.getByRole('button', { name: 'Flag 2' }))
    expect(field).toBeEnabled()
    expect(field).toHaveValue('')
    fireEvent.change(field, { target: { value: '第二项草稿' } })
    finish({ id: 90, status: AnswerResult.WrongAnswer })
    fireEvent.click(dialog.getByRole('button', { name: 'Flag 1' }))
    await waitFor(() => expect(dialog.getByText(/Flag 错误/)).toBeVisible())
    expect(field).toHaveValue('第一项草稿')
    fireEvent.click(dialog.getByRole('button', { name: 'Flag 2' }))
    expect(dialog.queryByText(/Flag 错误/)).toBeNull()
    expect(field).toHaveValue('第二项草稿')
  })
  it('多 Flag 的部分攻克只锁已解步骤，错误可重试，最终判题刷新为唯一得分回执', async () => {
    state.solves = [solve(1, 11, 45), solve(1, 11, 45), solve(1, 12, 0, SubmissionType.Unaccepted)]
    state.submit
      .mockResolvedValueOnce({ id: 90, status: AnswerResult.WrongAnswer })
      .mockResolvedValueOnce({ id: 91, status: AnswerResult.FlagSubmitted })
    state.poll.mockResolvedValue(AnswerResult.Accepted)
    state.refresh.mockImplementation(async () => {
      state.solves = [...state.solves, solve(1, 12, 62)]
    })
    show('?challenge=1')
    const dialog = within(screen.getByRole('dialog'))
    expect(dialog.getByRole('button', { name: 'Flag 1，已解出' })).toBeDisabled()
    expect(dialog.getByRole('button', { name: 'Flag 2' })).toHaveAttribute('aria-pressed', 'true')
    const field = dialog.getByRole('textbox', { name: 'Flag 内容' })
    const submit = dialog.getByRole('button', { name: '提交 Flag' })
    expect(submit).toBeDisabled()
    fireEvent.change(field, { target: { value: '练习填写' } })
    fireEvent.click(submit)
    expect(await dialog.findByText(/Flag 错误/)).toBeVisible()
    fireEvent.change(field, { target: { value: '第二次填写' } })
    fireEvent.click(submit)
    await waitFor(() => expect(state.submit).toHaveBeenLastCalledWith(1, 1, '第二次填写', 12))
    await waitFor(() => expect(dialog.getByRole('status')).toHaveTextContent('+107 分'), { timeout: 4000 })
    expect(state.poll).toHaveBeenCalledWith(1, 1, 91)
    expect(state.refresh).toHaveBeenCalledWith(1, 1)
    expect(dialog.queryByRole('textbox')).toBeNull()
  })
})
