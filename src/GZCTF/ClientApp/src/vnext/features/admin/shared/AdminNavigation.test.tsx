import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { createMemoryRouter, Link, RouterProvider, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PageBackNav } from '../../../shared'
import { useAdminListBack } from './useAdminListNavigation'
import { AdminLeaveGuard, useUnsavedChangesWarning } from './useUnsavedChangesWarning'

function Editor() {
  const { pathname, search } = useLocation()
  const [text, setText] = useState('')
  const release = useUnsavedChangesWarning(Boolean(text))
  const { back, returnToList } = useAdminListBack('/admin/exercises')
  if (pathname !== '/admin/exercises' || !search.includes('edit=')) return <span>列表</span>
  return (
    <>
      <PageBackNav {...back} label="返回题库" />
      <input aria-label="题名" value={text} onChange={event => setText(event.target.value)} />
      <Link to="?edit=1&section=statement">题面</Link>
      <Link to="/admin/games">赛事</Link>
      <button onClick={() => { release(); returnToList() }}>保存成功</button>
    </>
  )
}

function setup() {
  const router = createMemoryRouter([
    { path: '*', element: <AdminLeaveGuard><Editor /></AdminLeaveGuard> },
  ], { initialEntries: ['/admin/exercises', '/admin/exercises?edit=1'] })
  render(<RouterProvider router={router} />)
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '临时题名' } })
  return router
}

describe('管理端离开确认', () => {
  it('多份草稿分别解除保护，最后一份保存后立即允许刷新', () => {
    function Drafts() {
      const saveChapter = useUnsavedChangesWarning(true)
      const saveQuiz = useUnsavedChangesWarning(true)
      return <>
        <button onClick={saveChapter}>保存章节</button>
        <button onClick={saveQuiz}>保存测验</button>
      </>
    }
    const router = createMemoryRouter([{ path: '*', element: <AdminLeaveGuard><Drafts /></AdminLeaveGuard> }])
    render(<RouterProvider router={router} />)
    const canUnload = () => window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    expect(canUnload()).toBe(false)
    fireEvent.click(screen.getByText('保存章节'))
    expect(canUnload()).toBe(false)
    fireEvent.click(screen.getByText('保存测验'))
    expect(canUnload()).toBe(true)
  })

  it('切换分区不拦截，取消返回保留草稿，确认后再离开', async () => {
    const router = setup()
    fireEvent.click(screen.getByText('题面'))
    expect(router.state.location.search).toBe('?edit=1&section=statement')
    fireEvent.click(screen.getByText('返回题库'))
    fireEvent.click(await screen.findByRole('button', { name: '取消' }))
    expect(screen.getByRole('textbox')).toHaveValue('临时题名')
    fireEvent.click(screen.getByText('赛事'))
    fireEvent.click(await screen.findByRole('button', { name: '放弃更改' }))
    expect(await screen.findByText('列表')).toBeVisible()
    expect(router.state.location.pathname).toBe('/admin/games')
  })

  it('浏览器后退同样受保护，保存成功则直接退出', async () => {
    const router = setup()
    await act(async () => { await router.navigate(-1) })
    fireEvent.click(await screen.findByRole('button', { name: '取消' }))
    fireEvent.click(screen.getByText('保存成功'))
    expect(await screen.findByText('列表')).toBeVisible()
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
