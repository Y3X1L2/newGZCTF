import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { PopoverSelect } from './PopoverSelect'

function Picker() {
  const [value, change] = useState('ink')
  return (
    <>
      <PopoverSelect
        label="装帧"
        value={value}
        onChange={change}
        options={[
          { value: '', label: '全部' },
          { value: 'ink', label: '墨稿' },
          { value: 'proof', label: '校样' },
        ]}
      />
      <button>别处</button>
    </>
  )
}
describe('PopoverSelect', () => {
  it('arrows preview, Enter commits and Escape cancels the next selection', () => {
    render(<Picker />)
    const trigger = screen.getByRole('combobox', { name: '装帧' })
    trigger.focus()
    const press = (key: string) => fireEvent.keyDown(trigger, { key })
    press('ArrowDown')
    expect(screen.getByRole('option', { name: '墨稿' })).toHaveAttribute('aria-selected', 'true')
    press('ArrowDown')
    expect(trigger).toHaveAttribute('aria-activedescendant', screen.getByRole('option', { name: '校样' }).id)
    press('Enter')
    expect(trigger).toHaveTextContent('校样')
    press(' ')
    press('Home')
    press('Escape')
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveTextContent('校样')
    expect(screen.queryByRole('listbox')).toBeNull()
    press('Home')
    press(' ')
    expect(trigger).toHaveTextContent('全部')
  })
  it('keeps the outer padding visible at both ends of a scrollable menu', () => {
    render(<Picker />)
    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)
    const panel = screen.getByRole('listbox')
    Object.defineProperties(panel, { scrollHeight: { value: 116 }, clientHeight: { value: 72 } })
    Object.defineProperty(panel.children[0], 'offsetTop', { value: 4 })
    fireEvent.keyDown(trigger, { key: 'End' })
    expect(panel.scrollTop).toEqual(44)
    fireEvent.keyDown(trigger, { key: 'Home' })
    expect(panel.scrollTop).toEqual(0)
  })

  it('click selects, while an outside click or Tab dismisses', () => {
    render(<Picker />)
    const trigger = screen.getByRole('combobox')
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('option', { name: '全部' }))
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveTextContent('全部')
    fireEvent.click(trigger)
    fireEvent.pointerDown(screen.getByRole('button', { name: '别处' }))
    expect(screen.queryByRole('listbox')).toBeNull()
    fireEvent.click(trigger)
    fireEvent.keyDown(trigger, { key: 'Tab' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})
