import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { NodeRegistrationDialog } from './NodeRegistrationDialog'

const register = vi.hoisted(() => vi.fn())
vi.mock('../api', () => ({ nodeAdminApi: { register } }))

it('does not report a failed registration as a newly added node', async () => {
  register.mockResolvedValueOnce({ success: false, message: '注册未完成' })
  const completed = vi.fn()
  render(<NodeRegistrationDialog open onCompleted={completed} onClose={vi.fn()} />)
  expect(screen.getByRole('button', { name: '下一步' })).toBeDisabled()
  for (const label of [/服务器地址/, /SSH 用户名/, /SSH 密码/]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value: 'test' } })
  }
  for (let step = 0; step < 3; step++) fireEvent.click(screen.getByRole('button', { name: '下一步' }))
  fireEvent.click(screen.getByRole('button', { name: '开始部署' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('注册未完成')
  expect(screen.queryByText(/已注册/)).toBeNull()
  expect(completed).not.toHaveBeenCalled()
})
