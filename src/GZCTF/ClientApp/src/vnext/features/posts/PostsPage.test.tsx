import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PostDetailPage } from './PostDetailPage'
import { PostsPage } from './PostsPage'

const hooks = vi.hoisted(() => ({ usePosts: vi.fn(), usePost: vi.fn() }))
vi.mock('./postsApi', () => hooks)
vi.mock('../../shared/useVNextPageTitle', () => ({ useVNextPageTitle: () => undefined }))

const sample = Array.from({ length: 13 }, (_, i) => ({
  id: String(i),
  title: `公告 ${i}`,
  time: i,
  isPinned: i === 2,
  summary: '测试摘要',
  tags: i < 3 ? ['秋季'] : [],
}))

function catalog(entry = '/posts') {
  return (
    <MemoryRouter initialEntries={[entry]}>
      <PostsPage />
    </MemoryRouter>
  )
}

afterEach(() => vi.restoreAllMocks())

describe('公告目录与正文', () => {
  it('按标签和置顶状态组合筛选，清空关键词后保留置顶条件', () => {
    hooks.usePosts.mockReturnValue({ data: sample })
    render(catalog())
    const search = screen.getByRole('searchbox', { name: '搜索公告' })
    expect(screen.getByRole('heading', { level: 1, name: '平台公告' }).closest('header')).toBeNull()
    expect(search.closest('section')).toContainElement(screen.getByText('共 13 条公告'))
    fireEvent.change(search, { target: { value: ' 秋季 ' } })
    expect(search).toHaveValue(' 秋季 ')
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    const pinned = screen.getByRole('button', { name: '只看置顶' })
    fireEvent.click(pinned)
    expect(pinned).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('link', { name: /公告 2/ })).toHaveAttribute('href', '/posts/2')
    fireEvent.click(screen.getByRole('button', { name: '清空搜索公告' }))
    expect(screen.getByText('匹配 1 条 · 共 13 条公告')).toBeVisible()
  })

  it('异步加载保留书签中的页码，翻页尊重减动效设置', () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      media: query,
      matches: true,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent: () => false,
    }))
    hooks.usePosts.mockReturnValue({ data: undefined })
    const view = render(catalog('/posts?page=2'))
    expect(screen.getByText('公告加载中')).toBeVisible()
    hooks.usePosts.mockReturnValue({ data: sample })
    view.rerender(catalog('/posts?page=2'))
    expect(screen.getByRole('button', { name: '下一页' })).toBeDisabled()
    expect(screen.getByRole('link', { name: /公告 0/ })).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: '上一页' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(12)
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: 'instant' })
  })

  it('目录锚点来自净化后的真实标题，并处理重复标题、行内格式和代码围栏', () => {
    const content = [
      '## **开场**',
      '### 开场',
      '### 开场-2',
      '```text',
      '## 不是标题',
      '```',
      '## [备注](/posts)',
    ].join('\n\n')
    hooks.usePost.mockReturnValue({ data: { ...sample[0], content } })
    render(
      <MemoryRouter initialEntries={['/posts/0']}>
        <Routes>
          <Route path="/posts/:postId" element={<PostDetailPage />} />
        </Routes>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByText('本文目录'))
    const nav = within(screen.getByRole('navigation', { name: '本文目录' }))
    const targets = nav.getAllByRole('link').map((link) => link.getAttribute('href')?.slice(1))
    const headings = within(screen.getByRole('article')).getAllByRole('heading')
    expect(targets).toEqual(['开场', '开场-2', '开场-2-2', '备注'])
    expect(headings.map((heading) => heading.id)).toEqual(targets)
    expect(nav.queryByText('不是标题')).toBeNull()
  })
})
