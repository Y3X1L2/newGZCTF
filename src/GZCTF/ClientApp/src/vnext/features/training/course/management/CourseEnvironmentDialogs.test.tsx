import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { courseEnvironmentApi } from '../../api/courseEnvironmentApi'
import { EnvironmentTemplateDialog } from './CourseEnvironmentDialogs'

vi.mock('../../api/courseEnvironmentApi', () => ({
  courseEnvironmentApi: { registerDocker: vi.fn() },
}))

it('课程模板提交失败时保留输入并在弹窗内提示，重试成功后才通知列表', async () => {
  const register = vi.mocked(courseEnvironmentApi.registerDocker)
  register.mockRejectedValueOnce(new Error('请检查镜像地址')).mockResolvedValueOnce(undefined)
  const onSaved = vi.fn()
  const onClose = vi.fn()
  render(<EnvironmentTemplateDialog courseId={5} dialog="register" onSaved={onSaved} onClose={onClose} />)
  const dialog = within(screen.getByRole('dialog'))
  const submit = dialog.getByRole('button', { name: '注册并拉取' })
  expect(submit).toBeDisabled()
  const input = dialog.getByRole('textbox', { name: /镜像地址/ })
  fireEvent.change(dialog.getByRole('textbox', { name: /显示名称/ }), { target: { value: ' 课程模板 ' } })
  fireEvent.change(input, { target: { value: 'example.invalid/template' } })
  fireEvent.click(submit)
  expect(await dialog.findByRole('alert')).toHaveTextContent('请检查镜像地址')
  expect(input).toHaveValue('example.invalid/template')
  expect(onSaved).not.toHaveBeenCalled()
  expect(onClose).not.toHaveBeenCalled()
  fireEvent.change(input, { target: { value: 'example.invalid/course' } })
  fireEvent.click(submit)
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1))
  expect(register).toHaveBeenLastCalledWith(5, {
    name: '课程模板',
    registryUrl: 'example.invalid/course',
    registryAuth: null,
  })
  expect(dialog.queryByRole('alert')).toBeNull()
})
