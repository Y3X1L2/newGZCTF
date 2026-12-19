import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes, useLocation } from 'react-router'
import { expect, it, vi } from 'vitest'
import { AdminTheoryResultsPage } from './AdminTheoryResultsPage'

const request = vi.hoisted(() => vi.fn())
vi.mock('./useTheoryAdmin', () => ({ useTheoryResults: request, useTheoryPaper: () => ({}) }))

function Results() {
  return <><output>{useLocation().search}</output><AdminTheoryResultsPage /></>
}

function view() {
  return (
    <MemoryRouter initialEntries={['/theory-results?page=2']}>
      <Routes>
        <Route element={<Outlet context={{ game: { gameType: 'Mixed', id: 4 } }} />}>
          <Route path="/theory-results" element={<Results />} />
        </Route>
      </Routes>
    </MemoryRouter>
  )
}

it('等待答卷加载后保留深链接页码，搜索时回到第一页', () => {
  request.mockReturnValue({ isLoading: true })
  const { rerender } = render(view())
  expect(screen.getByText('?page=2')).toBeInTheDocument()

  const submissions = Array.from({ length: 31 }, (_, index) => ({ id: index + 1, userName: '考生' + (index + 1) }))
  request.mockReturnValue({ results: { submissions, scoreboard: [] } })
  rerender(view())
  expect(screen.getByText('考生31')).toBeVisible()
  expect(screen.queryByText('考生1')).toBeNull()

  fireEvent.change(screen.getByRole('searchbox', { name: '搜索理论答卷' }), { target: { value: '考生20' } })
  expect(screen.getByText('考生20')).toBeVisible()
  expect(screen.queryByText('考生31')).toBeNull()
  expect(screen.getByText(/^\?q=/)).not.toHaveTextContent('page=')
})
