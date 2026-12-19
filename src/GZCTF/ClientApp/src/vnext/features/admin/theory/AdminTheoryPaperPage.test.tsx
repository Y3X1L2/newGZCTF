import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { AdminTheoryPaperPage } from './AdminTheoryPaperPage'

const data = vi.hoisted(() => ({
  bank: ['数学', '物理', '语文'].map((bankName, i) => ({
    id: i + 1, bankName, title: bankName + '题', options: ['甲', '乙'], answerIndexes: [0], type: 'SingleChoice',
  })),
  save: vi.fn(),
}))
vi.mock('../api', () => ({ THEORY_LIMIT: 5000, theoryAdminApi: { savePaper: data.save } }))
vi.mock('./useTheoryAdmin', () => ({
  useTheoryQuestions: () => ({ data: data.bank }),
  useTheoryPaper: () => ({
    paper: { title: '期末测验', isPublished: true, questions: [{ ...data.bank[0], sourceQuestionId: 1, score: 10 }] },
  }),
}))

function open() {
  render(<MemoryRouter initialEntries={['/admin/games/4/theory-paper']}>
    <Routes>
      <Route element={<Outlet context={{ game: { gameType: 'Mixed', id: 4 } }} />}>
        <Route path="/admin/games/:id/theory-paper" element={<AdminTheoryPaperPage />} />
      </Route>
    </Routes>
  </MemoryRouter>)
}
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('理论试卷', () => {
  it('行内操作独立，单题编辑保留原题，切换分区不丢失修改，撤卷前确认', async () => {
    open()
    fireEvent.click(screen.getByRole('textbox', { name: '第 1 题分值' }))
    expect(screen.queryByText('试卷题目详情')).toBeNull()
    fireEvent.click(screen.getByText('数学题'))
    fireEvent.change(screen.getByRole('textbox', { name: '题干' }), { target: { value: '试卷题干' } })
    click('应用到试卷')
    click('试卷预览')
    expect(await screen.findByText('1．试卷题干')).toBeVisible()
    expect(data.bank[0].title).toBe('数学题')
    click('保存草稿')
    expect(await screen.findByText('撤下已发布试卷？')).toBeVisible()
    expect(data.save).not.toHaveBeenCalled()
  })

  it('全部题库与具体多选互斥，随机勾选排除已加入的题目', async () => {
    open()
    click('从题库选题')
    const selector = screen.getByRole('combobox', { name: '筛选题库' })
    fireEvent.click(selector)
    const selected = () => screen.getAllByRole('option', { selected: true }).map(option => option.textContent)
    expect(selected()).toEqual(['全部题库'])
    fireEvent.click(screen.getByRole('option', { name: '数学' }))
    fireEvent.click(screen.getByRole('option', { name: '物理' }))
    expect(selected()).toEqual(expect.arrayContaining(['数学', '物理']))
    expect(selected()).toHaveLength(2)
    fireEvent.keyDown(selector, { key: 'Escape' })
    click('随机勾选')
    expect(screen.getByRole('checkbox', { name: '选择 物理题' })).toBeChecked()
    click('加入选中题目（1）')
    expect(within(screen.getByRole('table', { name: '已选题目' })).getAllByRole('row')).toHaveLength(3)
  })
})
