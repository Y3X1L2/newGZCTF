import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ContainerEntryStatus } from '@Api'
import { PracticeChallengePage } from './PracticeChallengePage'
import type { ExerciseDetailDto } from './api/practiceApi'

const api = vi.hoisted(() => ({ detail: vi.fn(), submit: vi.fn(), refresh: vi.fn(), create: vi.fn() }))
vi.mock('./api/practiceApi', () => ({
  useExerciseDetail: api.detail,
  submitFlag: api.submit,
  createContainer: api.create,
  extendContainer: vi.fn(),
  destroyContainer: vi.fn(),
}))
vi.mock('../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: vi.fn() }))

const sample: ExerciseDetailDto = {
  id: 1,
  title: '档案校对',
  category: 'Misc',
  difficulty: 'Trivial',
  type: 'StaticAttachment',
  credit: false,
  tags: ['手稿'],
  content: '阅读档案。',
  hints: ['先**核对索引**。'],
  attempts: 0,
  limit: null,
  solved: false,
  solvedFlagIds: [],
  queue: null,
  flags: [
    {
      id: 10,
      orderIndex: 0,
      description: null,
      customName: '索引',
      answerType: 'Text',
      attachmentUrl: 'invalid:document',
      attachmentFileSize: null,
    },
    {
      id: 11,
      orderIndex: 1,
      description: null,
      customName: '附页',
      answerType: 'Text',
      attachmentUrl: '/files/sheet.pdf',
      attachmentFileSize: 1024,
    },
  ],
  context: {
    closeTime: null,
    instanceEntry: null,
    instanceEntryStatus: null,
    instanceEntryReadyAt: null,
    instanceEntryError: null,
    url: '/files/index.zip',
    fileSize: 2048,
  },
}

function challengeRoutes() {
  return (
    <MemoryRouter initialEntries={['/practice/challenge/1']}>
      <Link to="/practice/challenge/2">第二题</Link>
      <Routes>
        <Route path="/practice/challenge/:id" element={<PracticeChallengePage />} />
      </Routes>
    </MemoryRouter>
  )
}

function renderChallenge() {
  return render(challengeRoutes())
}

beforeEach(() => {
  vi.clearAllMocks()
  api.detail.mockImplementation((id: number) => ({ data: { ...sample, id }, mutate: api.refresh }))
})

describe('practice reading workspace', () => {
  it('renders solved metadata, Markdown hints, and safe exercise and step attachments', () => {
    api.detail.mockReturnValue({ data: { ...sample, solved: true }, mutate: api.refresh })
    renderChallenge()
    expect(screen.getByText('已解出')).toBeVisible()
    expect(screen.getByText('PWNED')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByRole('button', { name: '开启靶机' })).toBeNull()
    expect(screen.getByRole('link', { name: '继续练习' })).toHaveAttribute('href', '/practice')
    fireEvent.click(screen.getByRole('button', { name: '重放盖章' }))
    expect(screen.getAllByText('PWNED')).toHaveLength(1)
    expect(screen.getByText('入门')).toBeVisible()
    expect(screen.getByText('#手稿')).toBeVisible()
    expect(screen.getByText('核对索引').tagName).toBe('STRONG')
    expect(screen.getByRole('link', { name: /题目附件.*2 KB/ })).toHaveAttribute('href', '/files/index.zip')
    expect(screen.getByRole('link', { name: /附页.*1 KB/ })).toHaveAttribute('href', '/files/sheet.pdf')
    expect(screen.queryByRole('link', { name: /索引/ })).toBeNull()
  })

  it('sends the chosen unsolved step and clears the previous exercise draft when navigating', async () => {
    api.submit.mockResolvedValue({ status: 'WrongAnswer', flagId: 11 })
    renderChallenge()
    fireEvent.click(screen.getByRole('button', { name: '附页' }))
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '草稿' } })
    fireEvent.click(screen.getByRole('button', { name: '提交' }))
    await waitFor(() => expect(api.submit).toHaveBeenCalledWith(1, '草稿', 11))
    expect(await screen.findByText('答案错误，请重试')).toBeVisible()
    fireEvent.click(screen.getByRole('link', { name: '第二题' }))
    expect(screen.getByRole('textbox')).toHaveValue('')
    expect(screen.queryByText('答案错误，请重试')).toBeNull()
  })

  it('开启时立即提示、等待入口并轮询，切题后停止查询', async () => {
    vi.useFakeTimers()
    try {
      const machine = { ...sample, type: 'DynamicContainer' }
      api.detail.mockImplementation((id: number) => ({ data: id === 1 ? machine : sample, mutate: api.refresh }))
      api.create.mockResolvedValue(undefined)
      api.refresh.mockResolvedValue(machine)
      renderChallenge()
      fireEvent.click(screen.getByRole('button', { name: '开启靶机' }))
      expect(screen.getByText('正在准备运行环境')).toBeVisible()
      expect(screen.queryByRole('button', { name: '开启靶机' })).toBeNull()
      await act(() => vi.advanceTimersByTimeAsync(0))
      await act(() => vi.advanceTimersByTimeAsync(2600))
      expect(api.create).toHaveBeenCalledTimes(1)
      expect(api.refresh).toHaveBeenCalledTimes(2)
      expect(screen.queryByRole('link', { name: '打开实例入口' })).toBeNull()
      fireEvent.click(screen.getByRole('link', { name: '第二题' }))
      await act(() => vi.advanceTimersByTimeAsync(6000))
      expect(api.refresh).toHaveBeenCalledTimes(2)
    } finally {
      vi.useRealTimers()
    }
  })

  it('请求已返回但详情一直没有启动记录时，停止等待并提供手动确认', async () => {
    vi.useFakeTimers()
    try {
      const machine = { ...sample, type: 'DynamicContainer' }
      api.detail.mockReturnValue({ data: machine, mutate: api.refresh })
      api.create.mockResolvedValue(undefined)
      api.refresh.mockResolvedValue(machine)
      renderChallenge()
      fireEvent.click(screen.getByRole('button', { name: '开启靶机' }))
      await act(() => vi.advanceTimersByTimeAsync(0))
      await act(() => vi.advanceTimersByTimeAsync(16000))
      expect(screen.getByText('尚未收到靶机启动状态，请刷新确认。')).toBeVisible()
      expect(screen.getByRole('button', { name: '刷新状态' })).toBeEnabled()
      expect(api.create).toHaveBeenCalledTimes(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('调度已确认后超过 15 秒仍继续排队，慢请求不会叠加', async () => {
    vi.useFakeTimers()
    try {
      const machine = { ...sample, type: 'StaticContainer' }
      const queue = { status: 'Pending', operation: 'Create', queuePosition: 2, peopleAhead: 1 }
      api.detail.mockReturnValue({ data: machine, mutate: api.refresh })
      api.create.mockResolvedValue(undefined)
      api.refresh.mockResolvedValue(machine)
      const view = renderChallenge()
      fireEvent.click(screen.getByRole('button', { name: '开启靶机' }))
      await act(() => vi.advanceTimersByTimeAsync(0))
      api.detail.mockReturnValue({ data: { ...machine, queue }, mutate: api.refresh })
      view.rerender(challengeRoutes())
      const slow = Promise.withResolvers<typeof machine>()
      api.refresh.mockReturnValueOnce(slow.promise)
      await act(() => vi.advanceTimersByTimeAsync(16_000))
      expect(api.refresh).toHaveBeenCalledTimes(2)
      expect(screen.getByText('前方 1 人')).toBeVisible()
      expect(screen.queryByText('待确认')).toBeNull()
      slow.resolve(machine)
      await act(() => vi.advanceTimersByTimeAsync(2500))
      expect(api.refresh).toHaveBeenCalledTimes(3)
    } finally {
      vi.useRealTimers()
    }
  })

  it('显示排队位置，已有租期但入口未就绪时不显示打开按钮', () => {
    const queue = {
      status: 'Pending',
      operation: 'Create',
      queuePosition: 3,
      peopleAhead: 2,
      targetNodeName: null,
      stageMessage: null,
      errorMessage: null,
    }
    const machine = {
      ...sample,
      type: 'StaticContainer',
      context: { ...sample.context, closeTime: Date.now() + 60000 },
    }
    api.detail.mockImplementation((id: number) => ({
      data:
        id === 1
          ? { ...machine, queue }
          : { ...machine, id, context: { ...machine.context, instanceEntryStatus: ContainerEntryStatus.Pending } },
      mutate: api.refresh,
    }))
    renderChallenge()
    expect(screen.getByText('队列位置 3')).toBeVisible()
    expect(screen.getByText('前方 2 人')).toBeVisible()
    fireEvent.click(screen.getByRole('link', { name: '第二题' }))
    expect(screen.getByText('正在准备访问入口')).toBeVisible()
    expect(screen.queryByRole('link', { name: '打开实例入口' })).toBeNull()
  })

  it('创建失败展示原因，允许重试', async () => {
    api.detail.mockReturnValue({ data: { ...sample, type: 'StaticContainer' }, mutate: api.refresh })
    api.create.mockRejectedValueOnce(new Error('暂时没有空闲资源'))
    renderChallenge()
    fireEvent.click(screen.getByRole('button', { name: '开启靶机' }))
    expect(await screen.findByText('暂时没有空闲资源')).toBeVisible()
    expect(screen.getByRole('button', { name: '重新开启' })).toBeEnabled()
  })
})
