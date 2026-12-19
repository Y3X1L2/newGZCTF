import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AdminExercisesPage } from './AdminExercisesPage'

const mocks = vi.hoisted(() => ({ page: vi.fn(), mutate: vi.fn() }))
vi.mock('./exerciseAdminApi', () => ({ useAdminExercises: mocks.page, exerciseAdminApi: {} }))
vi.mock('./ExerciseEditor', () => ({ ExerciseEditor: () => null }))
vi.mock('../../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: vi.fn() }))

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  mocks.page.mockImplementation((_query: string, page: number, pageSize: number) => ({ data: {
    items: [{ id: page, title: `page ${page}`, tags: [], isEnabled: false }],
    tags: ['training:2', 'HTTP', 'HTTP', '编码'], total: 75, page, pageSize, enabledCount: 60, containerCount: 35,
  }, mutate: mocks.mutate, isValidating: false }))
})

describe('admin exercise pagination', () => {
  it('uses server totals and moves search and page size to server queries', async () => {
    render(<MemoryRouter initialEntries={['/admin/exercises?page=2&q=old']}><AdminExercisesPage /></MemoryRouter>)
    expect(mocks.page).toHaveBeenLastCalledWith('old', 2, 20, expect.any(Object))
    expect(screen.getByText('共 75 道题目')).toBeVisible()
    expect(screen.queryByText('动态环境')).toBeNull()
    fireEvent.change(screen.getByRole('searchbox', { name: '搜索练习题' }), { target: { value: 'new' } })
    await waitFor(() => expect(mocks.page).toHaveBeenLastCalledWith('new', 1, 20, expect.any(Object)))
    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    await waitFor(() => expect(mocks.page).toHaveBeenLastCalledWith('new', 2, 20, expect.any(Object)))
    fireEvent.click(screen.getByRole('combobox', { name: '每页题目数' }))
    fireEvent.click(screen.getByRole('option', { name: '50' }))
    await waitFor(() => expect(mocks.page).toHaveBeenLastCalledWith('new', 1, 50, expect.any(Object)))
  })

  it('combines keyword and server filters, resetting the page but keeping the page size', () => {
    render(<MemoryRouter initialEntries={['/admin/exercises?page=2&pageSize=50&category=Web&tag=HTTP&q=old']}><AdminExercisesPage /></MemoryRouter>)
    fireEvent.click(screen.getByRole('combobox', { name: '筛选难度' }))
    fireEvent.click(screen.getByRole('option', { name: /Trivial/ }))
    expect(mocks.page).toHaveBeenLastCalledWith('old', 1, 50, { category: 'Web', tag: 'HTTP', difficulty: 'Trivial' })
    fireEvent.click(screen.getByRole('button', { name: '重置筛选' }))
    expect(mocks.page).toHaveBeenLastCalledWith('', 1, 50, { category: '', tag: '', difficulty: '' })
  })

  it('searches the full index and keeps the current category and page size after choosing a tag', () => {
    render(<MemoryRouter initialEntries={['/admin/exercises?page=2&pageSize=50&category=Web']}><AdminExercisesPage /></MemoryRouter>)
    const input = screen.getByRole('searchbox')
    fireEvent.click(screen.getByRole('button', { name: '知识点' }))
    expect(screen.getByText('知识点索引 · 2')).toBeVisible()
    expect(screen.queryByText(/training:/)).toBeNull()
    fireEvent.change(input, { target: { value: 'htt' } })
    fireEvent.click(screen.getByRole('button', { name: 'HTTP' }))
    expect(input).toHaveValue('')
    expect(input).toHaveFocus()
    expect(mocks.page).toHaveBeenLastCalledWith('', 1, 50, { category: 'Web', tag: 'HTTP', difficulty: '' })
    fireEvent.change(input, { target: { value: '请求' } })
    fireEvent.click(screen.getByRole('button', { name: '移除筛选 · HTTP' }))
    expect(mocks.page).toHaveBeenLastCalledWith('请求', 1, 50, { category: 'Web', tag: '', difficulty: '' })
  })

  it('normalizes invalid URL pagination before sending requests', () => {
    render(<MemoryRouter initialEntries={['/admin/exercises?page=-1&pageSize=999']}><AdminExercisesPage /></MemoryRouter>)
    expect(mocks.page).toHaveBeenLastCalledWith('', 1, 20, expect.any(Object))
  })
})
