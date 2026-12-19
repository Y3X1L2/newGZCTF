import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { ChallengeDossier } from './ChallengeDossier'

function Scene({ onClose }: { onClose: () => void }) {
  const card = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  return (
    <>
      <button ref={card} onClick={() => setOpen(true)}>
        路由校读
      </button>
      <ChallengeDossier
        open={open}
        onClose={() => {
          onClose()
          setOpen(false)
        }}
        onAfterClose={() => card.current?.focus()}
        category={open ? 'Web' : undefined}
        points={open ? 250 : undefined}
        title={open ? '路由校读' : '赛题卷宗'}
      >
        {open && <p>核对报文。</p>}
      </ChallengeDossier>
    </>
  )
}

describe('公文卷宗', () => {
  it('退出保留原始纸页与模态约束，原位收拢后归还焦点', async () => {
    const close = vi.fn()
    render(<Scene onClose={close} />)
    const card = screen.getByRole('button', { name: '路由校读' })
    fireEvent.click(card)
    const paper = screen.getByRole('dialog', { name: '路由校读' })
    expect(within(paper).getByLabelText('分值 250')).toHaveTextContent('250')
    expect(paper.querySelector('[data-line-stamp="md"]')).toBeInTheDocument()
    expect(paper.querySelector('[data-field-mark="decoded"]')).toBeNull()
    expect(within(paper).getByRole('button', { name: '关闭' })).toHaveFocus()
    fireEvent(paper, new Event('cancel', { cancelable: true }))
    expect(paper).toHaveAttribute('data-exiting')
    expect(paper).toHaveAttribute('open')
    expect(within(paper).getByText('核对报文。')).toBeInTheDocument()
    expect(within(paper).getByText('路由校读')).toBeInTheDocument()
    fireEvent(paper, new Event('cancel', { cancelable: true }))
    expect(close).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(card).toHaveFocus()
  })

  it('退出期间重新打开会取消退出，不抢回卡片焦点', async () => {
    const close = vi.fn()
    render(<Scene onClose={close} />)
    const card = screen.getByRole('button', { name: '路由校读' })
    fireEvent.click(card)
    const paper = screen.getByRole('dialog')
    fireEvent.click(within(paper).getByRole('button', { name: '关闭' }))
    // A history-forward navigation can restore the dossier while its exit animation is running.
    fireEvent.click(card)
    await waitFor(() => expect(paper).not.toHaveAttribute('data-exiting'))
    expect(paper).toHaveAttribute('open')
    expect(within(paper).getByText('核对报文。')).toBeInTheDocument()
    fireEvent.click(paper)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(card).toHaveFocus()
  })
})
