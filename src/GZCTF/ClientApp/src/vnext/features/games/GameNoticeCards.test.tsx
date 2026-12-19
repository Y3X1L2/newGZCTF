import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { GameNotice, NoticeType } from '@Api'
import { GameNoticeCards } from './GameNoticeCards'

const notices = [
  { id: 2, type: NoticeType.Normal, values: ['理论考试和排行榜现已开放。'], time: Date.UTC(2026, 10, 14, 5, 19) },
  { id: 1, type: NoticeType.NewChallenge, values: ['星图校验'], time: Date.UTC(2026, 10, 14, 4, 19) },
] as GameNotice[]

describe('GameNoticeCards', () => {
  afterEach(() => vi.restoreAllMocks())

  it('opens a notice as a poster, traps Tab and returns focus after cancel or close', async () => {
    // jsdom has no layout. The shared-layout spring needs distinct source and destination boxes.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return this.closest('dialog') ? new DOMRect(120, 80, 560, 320) : new DOMRect(700, 500, 320, 76)
    })
    render(<GameNoticeCards notices={notices} />)

    fireEvent.click(screen.getByRole('button', { name: /新题目已开放：星图校验/ }))
    const dialog = screen.getByRole('dialog', { name: '比赛公告' })
    await waitFor(() => expect(within(dialog).getByText('新题目已开放：星图校验')).toBeVisible())
    expect(within(dialog).getByText(/赛题更新/)).toBeVisible()
    const closeButton = within(dialog).getByRole('button', { name: '关闭' })
    expect(closeButton).toHaveFocus()
    fireEvent.keyDown(closeButton, { key: 'Tab', shiftKey: true })
    expect(closeButton).toHaveFocus()
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: /新题目已开放：星图校验/ })).toHaveFocus()
    expect(document.body.style.overflow).not.toBe('hidden')

    fireEvent.click(screen.getByRole('button', { name: /理论考试和排行榜现已开放/ }))
    const nextDialog = screen.getByRole('dialog', { name: '比赛公告' })
    await waitFor(() => expect(within(nextDialog).getByText('理论考试和排行榜现已开放。')).toBeVisible())
    fireEvent.click(within(nextDialog).getByRole('button', { name: '关闭' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: /理论考试和排行榜现已开放/ })).toHaveFocus()
  })
})
