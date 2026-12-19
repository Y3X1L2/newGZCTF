import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AdminTheoryBankPage } from './AdminTheoryBankPage'

const mocks = vi.hoisted(() => ({ update: vi.fn(), refresh: vi.fn() }))
vi.mock('../api', () => ({ THEORY_LIMIT: 5000, theoryAdminApi: { updateQuestion: mocks.update } }))
vi.mock('../../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: vi.fn() }))
vi.mock('./useTheoryAdmin', () => ({
  useTheoryQuestions: () => ({
    data: [
      { id: 1, type: 'SingleChoice', title: '测试一', options: ['甲', '乙'], answerIndexes: [1], tags: ['集合'] },
      { id: 2, type: 'TrueFalse', title: '测试二', bankName: '数学', answerIndexes: [0] },
    ],
    mutate: mocks.refresh, isValidating: false,
  }),
}))

function openBank(search = '') {
  render(<MemoryRouter initialEntries={['/admin/theory-bank' + search]}><AdminTheoryBankPage /></MemoryRouter>)
}

describe('theory bank', () => {
  it('combines filters, corrects a stale page and resets to the full list', () => {
    openBank('?q=测试&type=SingleChoice&tag=集合&page=9')
    expect(screen.getByText('测试一')).toBeVisible()
    expect(screen.queryByText('测试二')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '重置筛选' }))
    expect(screen.getByText('测试二')).toBeVisible()
    fireEvent.click(screen.getByRole('combobox', { name: '筛选题库' }))
    fireEvent.click(screen.getByRole('option', { name: '数学' }))
    expect(screen.queryByText('测试一')).toBeNull()
  })

  it('suggests knowledge points in the selected bank and filters by exact tag', () => {
    openBank()
    const input = screen.getByRole('searchbox')
    fireEvent.change(input, { target: { value: '集' } })
    fireEvent.click(screen.getByRole('button', { name: /^集合\s*1 题$/ }))
    expect(input).toHaveValue('')
    expect(screen.getByText('测试一')).toBeVisible()
    expect(screen.queryByText('测试二')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '移除筛选 · 集合' }))
    fireEvent.click(screen.getByRole('combobox', { name: '筛选题库' }))
    fireEvent.click(screen.getByRole('option', { name: '数学' }))
    fireEvent.click(screen.getByRole('button', { name: '知识点' }))
    expect(screen.getByText('没有匹配的知识点')).toBeVisible()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.getByRole('button', { name: '知识点' })).toHaveAttribute('aria-expanded', 'false')
    expect(input).toHaveFocus()
  })

  it('rejects empty choices and keeps the editor open on failed writes', async () => {
    mocks.update.mockRejectedValueOnce(new Error('拒绝修改'))
    openBank()
    fireEvent.click(screen.getByText('测试一'))
    const option = screen.getByRole('textbox', { name: '选项 1' })
    const save = screen.getByRole('button', { name: '保存题目' })
    fireEvent.change(option, { target: { value: '' } })
    fireEvent.click(save)
    await waitFor(() => expect(save).toBeEnabled())
    expect(mocks.update).not.toHaveBeenCalled()
    fireEvent.change(option, { target: { value: '丙' } })
    fireEvent.click(save)
    expect(await screen.findByText('拒绝修改')).toBeVisible()
    expect(option).toHaveValue('丙')
    expect(mocks.update).toHaveBeenCalledWith(1, expect.objectContaining({ options: ['丙', '乙'], answerIndexes: [1] }))
  })
})
