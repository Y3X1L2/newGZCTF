import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import { DiscreteFilter } from './DiscreteFilter'
import { ToolbarDisclosure } from './ToolbarDisclosure'
import {
  DataTable,
  EditorialPlate,
  FileField,
  HairlineItem,
  HairlineList,
  NumericField,
  PageHeader,
  SearchInput,
  SelectControl,
  TextField,
  SpecItem,
  SpecStrip,
} from './index'

describe('unified shared UI kit', () => {
  it('keeps empty and intermediate decimal drafts in a text field', async () => {
    const user = userEvent.setup()
    function Score() {
      const [value, setValue] = useState('0.25')
      return <NumericField decimal label="最低得分率" onValueChange={setValue} value={value} />
    }
    render(<Score />)
    const input = screen.getByRole('textbox', { name: '最低得分率' })
    expect(input).toHaveAttribute('inputmode', 'decimal')
    await user.clear(input)
    expect(input).toHaveValue('')
    await user.type(input, '0.')
    expect(input).toHaveValue('0.')
    await user.type(input, '.３5')
    expect(input).toHaveValue('0.35')
  })

  it('allows choosing the same file again and follows the parent when cleared', async () => {
    const user = userEvent.setup()
    const file = new File(['preview'], 'preview.zip')
    const select = vi.fn()
    const field = (value: File | null) => <FileField label="本地文件" file={value} onChange={select} />
    const view = render(field(null))
    const input = screen.getByLabelText('本地文件')
    await user.upload(input, file)
    view.rerender(field(file))
    expect(input).toHaveAccessibleDescription(file.name)
    await user.upload(input, file)
    expect(select).toHaveBeenCalledTimes(2)
    view.rerender(field(null))
    expect(screen.queryByText(file.name)).toBeNull()
  })

  it('renders PageHeader with optional eyebrow', () => {
    const { rerender } = render(<PageHeader description="平台说明" title="平台公告" />)
    expect(screen.getByRole('heading', { name: '平台公告' })).toBeVisible()
    expect(screen.queryByText('NOTICE ARCHIVE')).toBeNull()

    rerender(<PageHeader eyebrow="ARCHIVE" title="平台公告" />)
    expect(screen.getByText('ARCHIVE')).toBeVisible()
  })

  it('supports controlled SearchInput and clear action', () => {
    const onValueChange = vi.fn()
    render(<SearchInput label="搜索题目" onValueChange={onValueChange} value="heap" />)

    const input = screen.getByRole('searchbox', { name: '搜索题目' })
    expect(input).toHaveValue('heap')
    fireEvent.click(screen.getByRole('button', { name: '清空搜索题目' }))
    expect(onValueChange).toHaveBeenCalledWith('')
    expect(input).toHaveFocus()
  })

  it('选词时保留本地拼音，仅将确认的完整文本交给搜索，并接受外部重置', () => {
    const search = vi.fn()
    const { rerender } = render(<SearchInput label="搜索题目" value="时钟" onValueChange={search} />)
    const input = screen.getByRole('searchbox')
    fireEvent.compositionStart(input)
    for (const value of ['时钟j', '时钟jiao', '时钟校对']) {
      fireEvent.input(input, { target: { value }, isComposing: true })
      expect(input).toHaveValue(value)
    }
    expect(search).not.toHaveBeenCalled()
    fireEvent.compositionEnd(input, { data: '校对' })
    expect(search).toHaveBeenCalledExactlyOnceWith('时钟校对')
    rerender(<SearchInput label="搜索题目" value="时钟校对" onValueChange={search} />)
    fireEvent.compositionStart(input)
    fireEvent.input(input, { target: { value: '时钟校对a' } })
    fireEvent.input(input, { target: { value: '时钟校对' } })
    fireEvent.compositionEnd(input, { data: '' })
    expect(search).toHaveBeenCalledTimes(1)
    rerender(<SearchInput label="搜索题目" value="" onValueChange={search} />)
    expect(input).toHaveValue('')
  })

  it('keeps required labels readable and native select keyboard semantics', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(
      <>
        <TextField required label="用户名" />
        <SelectControl aria-label="状态" onChange={change}>
          <option value="all">全部</option>
          <option value="open">进行中</option>
        </SelectControl>
      </>
    )
    const input = screen.getByRole('textbox', { name: '用户名' })
    expect(input).toBeRequired()
    const select = screen.getByRole('combobox', { name: '状态' })
    await user.tab()
    expect(input).toHaveFocus()
    await user.tab()
    expect(select).toHaveFocus()
    await user.selectOptions(select, 'open')
    expect(select).toHaveValue('open')
    expect(change).toHaveBeenCalledOnce()
  })

  it('propagates discrete stops, announces the new value and resets to the first stop', () => {
    function FilterExample() {
      const [index, setIndex] = useState(1)
      return (
        <DiscreteFilter
          fieldLabel="显示密度"
          index={index}
          label="密度"
          onSelect={setIndex}
          options={['默认', '紧凑', '舒展']}
        />
      )
    }
    render(<FilterExample />)

    const trigger = screen.getByRole('button', { name: '密度 紧凑' })
    const slider = screen.getByRole('slider', { name: '显示密度', hidden: true })
    expect(slider.closest('[popover]')?.id).toBe(trigger.getAttribute('popovertarget'))
    expect(slider).toHaveAttribute('max', '2')
    expect(slider).toHaveAttribute('step', '1')

    fireEvent.change(slider, { target: { value: '2' } })
    expect(slider).toHaveAttribute('aria-valuetext', '舒展')
    expect(trigger).toHaveAccessibleName('密度 舒展')
    fireEvent.click(screen.getByRole('button', { name: '重置密度', hidden: true }))
    expect(slider).toHaveValue('0')
    expect(trigger).toHaveAccessibleName('密度 默认')
  })

  it('opens a toolbar disclosure by keyboard and returns focus to its trigger on Escape or action', async () => {
    const user = userEvent.setup()
    const onOpen = vi.fn()
    render(
      <ToolbarDisclosure heading="用户资料" icon={null} label="账户菜单" onOpen={onOpen}>
        {(close) => <button onClick={close}>完成</button>}
      </ToolbarDisclosure>
    )
    const trigger = screen.getByRole('button', { name: '账户菜单' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: '完成' })).toBeNull()
    await user.tab()
    await user.keyboard('{Enter}')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('用户资料')).toBeVisible()
    await user.tab()
    expect(screen.getByRole('button', { name: '完成' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger)
    await user.click(screen.getByRole('button', { name: '完成' }))
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(onOpen).toHaveBeenCalledTimes(2)
  })

  it('dismisses a toolbar disclosure on outside pointer or focus without stealing that focus', async () => {
    const user = userEvent.setup()
    render(
      <>
        <ToolbarDisclosure icon={null} label="通知">
          {() => <a href="/notifications">全部通知</a>}
        </ToolbarDisclosure>
        <button>稍后处理</button>
      </>
    )
    const trigger = screen.getByRole('button', { name: '通知' })
    const outside = screen.getByRole('button', { name: '稍后处理' })
    await user.click(trigger)
    fireEvent.pointerDown(document.body)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger)
    await user.tab()
    expect(screen.getByRole('link', { name: '全部通知' })).toHaveFocus()
    await user.tab()
    expect(outside).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('renders SpecStrip metrics and HairlineList sibling-dimming metadata', () => {
    render(
      <MemoryRouter>
        <SpecStrip density="comfortable">
          <SpecItem label="赛制" tone="accent" value="团队赛" />
          <SpecItem detail="活跃队伍" label="已报名" value={42} />
        </SpecStrip>
        <HairlineList aria-label="公告目录" dimSiblings>
          <HairlineItem meta="2026-11-27" summary="发布摘要" title="比赛开启公告" to="/posts/1" />
        </HairlineList>
      </MemoryRouter>
    )

    expect(screen.getByText('团队赛')).toBeVisible()
    expect(screen.getByText('42')).toBeVisible()
    const list = screen.getByRole('list', { name: '公告目录' })
    expect(list).toHaveAttribute('data-dim-siblings', 'true')
    expect(screen.getByRole('link', { name: /比赛开启公告/ })).toHaveAttribute('href', '/posts/1')
  })

  it('renders DataTable and EditorialPlate slot with static override', () => {
    render(
      <>
        <DataTable
          caption="节点表"
          columns={[{ id: 'name', header: '名称', render: (row: { id: number; name: string }) => row.name }]}
          rowClassName={(row) => row.id === 1 ? 'current-node' : undefined}
          rowKey={(row) => row.id}
          rows={[{ id: 1, name: 'node-alpha' }, { id: 2, name: 'node-beta' }]}
        />
        <EditorialPlate alt="训练配图" slot="module-training" staticSrc="/cover.webp" />
      </>
    )

    expect(screen.getByRole('row', { name: 'node-alpha' })).toHaveClass('current-node')
    expect(screen.getByRole('row', { name: 'node-beta' })).not.toHaveClass('current-node')
    expect(screen.getByRole('img', { name: '训练配图' })).toHaveAttribute('src', '/cover.webp')
  })
})
