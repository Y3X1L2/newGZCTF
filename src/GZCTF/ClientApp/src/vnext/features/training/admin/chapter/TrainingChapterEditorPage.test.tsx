import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TrainingCourseVideoProvider } from '@Api'
import { trainingAdminApi } from '../../api/trainingAdminApi'
import type { ManagedCourse } from '../../course/courseRoutes'
import { TrainingChapterEditorPage } from './TrainingChapterEditorPage'

const chapter = {
  id: 2,
  courseId: 5,
  title: '未发布的讲义',
  content: '正文',
  order: 2,
  isPublished: false,
  videoProvider: TrainingCourseVideoProvider.LocalFile,
  videoFileUrl: '/assets/video',
}
const initialCourse = { id: 5, canEdit: true, chapters: [chapter] }

function editor(course: ManagedCourse, refresh: () => Promise<unknown>) {
  return (
    <MemoryRouter initialEntries={['/admin/courses/5/chapters/2']}>
      <Routes>
        <Route path="/admin/courses/:courseId" element={<Outlet context={{ course, refresh }} />}>
          <Route path="chapters/:chapterId" element={<TrainingChapterEditorPage />} />
          <Route path="chapters" element={<span>返回目录</span>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

afterEach(() => vi.restoreAllMocks())

describe('章节管理', () => {
  it('从管理详情恢复章节，不触发学员阅读，改名后保留原视频', async () => {
    const save = vi.spyOn(trainingAdminApi, 'updateChapter').mockResolvedValue()
    const refresh = vi.fn().mockResolvedValue(undefined)
    const view = render(editor(initialCourse, refresh))
    expect(screen.getByText('不重新选择则保留现有视频。')).toBeVisible()
    fireEvent.change(screen.getByDisplayValue(chapter.title), { target: { value: '新讲义' } })
    view.rerender(editor({ ...initialCourse, chapters: [{ ...chapter, title: '服务端更新' }] }, refresh))
    fireEvent.click(screen.getByRole('button', { name: '保存章节' }))
    expect(await screen.findByText('返回目录')).toBeVisible()
    expect(save).toHaveBeenCalledWith(
      5,
      2,
      expect.objectContaining({
        title: '新讲义',
        content: '正文',
        isPublished: false,
        videoProvider: TrainingCourseVideoProvider.LocalFile,
        videoFileHash: null,
      })
    )
    expect(refresh).toHaveBeenCalledOnce()
  })

  it('找不到章节时不允许保存，刷新管理详情后恢复', async () => {
    const refresh = vi.fn().mockResolvedValue(undefined)
    const view = render(editor({ ...initialCourse, chapters: [] }, refresh))
    expect(screen.queryByRole('button', { name: '保存章节' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '刷新课程' }))
    await waitFor(() => expect(refresh).toHaveBeenCalledOnce())
    view.rerender(editor(initialCourse, refresh))
    expect(screen.getByDisplayValue(chapter.title)).toBeVisible()
  })
})
