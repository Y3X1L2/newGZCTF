import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ContainerEntryStatus } from '@Api'
import { FlagSubmission } from './FlagSubmission'
import { InstanceControl } from './InstanceControl'
import { RuntimeInstanceController } from './types'

function controller(overrides: Partial<RuntimeInstanceController> = {}): RuntimeInstanceController {
  return {
    kind: 'docker',
    phase: 'idle',
    entry: null,
    entryStatus: null,
    entryReadyAt: null,
    entryError: null,
    closeTime: null,
    vmStatus: null,
    error: null,
    busy: false,
    create: vi.fn().mockResolvedValue(undefined),
    extend: vi.fn().mockResolvedValue(undefined),
    destroy: vi.fn().mockResolvedValue(undefined),
    refresh: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  }
}

describe('challenge runtime contract', () => {
  it('keeps destruction visibly pending and prevents conflicting runtime actions', () => {
    render(<InstanceControl controller={controller({ phase: 'stopping', busy: true, entry: 'example.test:8080' })} />)
    expect(screen.getByRole('button', { name: '正在销毁' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '正在销毁' })).toHaveAttribute('aria-busy', 'true')
    expect(screen.getByRole('button', { name: '延长时间' })).toBeDisabled()
    expect(screen.getByText('正在销毁实例，完成后访问入口会关闭。')).toBeInTheDocument()
  })

  it('invokes the shared instance controller without feature-specific dependencies', async () => {
    const runtime = controller()
    const user = userEvent.setup()
    render(<InstanceControl controller={runtime} />)

    await user.click(screen.getByRole('button', { name: '创建实例' }))
    expect(runtime.create).toHaveBeenCalledOnce()
  })

  it('makes a dossier address copyable and asks before replacing the team instance', async () => {
    const user = userEvent.setup()
    const runtime = controller({ phase: 'running', entry: 'example.test:8080', reset: vi.fn().mockResolvedValue(undefined) })
    render(<InstanceControl controller={runtime} presentation="workbench" />)
    const copy = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: '复制地址' }))
    expect(copy).toHaveBeenCalledWith(runtime.entry)
    const reset = screen.getByRole('button', { name: '重置' })
    await user.click(reset)
    expect(runtime.reset).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: '取消' }))
    expect(runtime.reset).not.toHaveBeenCalled()
    await user.click(reset)
    await user.click(screen.getByRole('button', { name: '确认重置' }))
    expect(runtime.reset).toHaveBeenCalledOnce()
  })

  it('normalizes a bare host entry and exposes a safe open action', () => {
    render(<InstanceControl controller={controller({ phase: 'running', entry: '10.24.0.30:32768' })} />)

    expect(screen.getByRole('link', { name: '打开实例入口' })).toHaveAttribute('href', 'http://10.24.0.30:32768')
  })

  it('holds the public entry action until the gateway confirms the route', () => {
    render(
      <InstanceControl
        controller={controller({
          phase: 'provisioning',
          entry: null,
          entryStatus: ContainerEntryStatus.Pending,
          closeTime: Date.now() + 60_000,
        })}
      />
    )

    expect(screen.getByText('正在准备运行环境')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '打开实例入口' })).not.toBeInTheDocument()
  })

  it('offers refresh and destroy when the gateway rejects the current route', () => {
    render(
      <InstanceControl
        controller={controller({
          phase: 'failed',
          entryStatus: ContainerEntryStatus.Error,
          entryError: 'Public gateway reload failed.',
          error: '公网入口发布失败。',
          closeTime: Date.now() + 60_000,
        })}
      />
    )

    expect(screen.getByRole('button', { name: '刷新状态' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '销毁实例' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '重新创建' })).not.toBeInTheDocument()
  })

  it('练习入口失败且租期仍存在时，只提供刷新和销毁', () => {
    const runtime = controller({ phase: 'failed', closeTime: Date.now() + 60_000, error: '入口未就绪' })
    render(<InstanceControl controller={runtime} presentation="practice" />)
    expect(screen.getByRole('button', { name: '刷新状态' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '销毁实例' })).toBeEnabled()
    expect(screen.queryByRole('button', { name: /开启/ })).toBeNull()
  })

  it('offers recreation when deployment failed before a runtime existed', () => {
    render(
      <InstanceControl
        controller={controller({
          phase: 'failed',
          entryStatus: ContainerEntryStatus.Error,
          entryError: '题目镜像暂不可用，请联系管理员。',
          error: '题目镜像暂不可用，请联系管理员。',
        })}
      />
    )

    expect(screen.getByRole('button', { name: '重新创建' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '销毁实例' })).not.toBeInTheDocument()
  })

  it('shows an unsafe entry as text without rendering an executable link', () => {
    render(<InstanceControl controller={controller({ phase: 'running', entry: 'javascript:alert(1)' })} />)

    expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '打开实例入口' })).not.toBeInTheDocument()
  })

  it('shows browser and native RDP access from the shared Windows runtime contract', () => {
    render(
      <InstanceControl
        controller={controller({
          kind: 'windows',
          phase: 'running',
          entry: '10.24.0.30:46001',
          vmStatus: {
            rdpHost: '10.24.0.30',
            rdpPort: 46001,
            rdpUsername: 'player',
            rdpPassword: 'fixed-password',
            rdpUrl: '/guacamole/#/client/connection',
          },
        })}
      />
    )

    expect(screen.getByText('10.24.0.30:46001')).toBeInTheDocument()
    expect(screen.getByText('player')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '浏览器远程桌面' })).toHaveAttribute(
      'href',
      '/guacamole/#/client/connection'
    )
    expect(screen.getByRole('button', { name: '下载 RDP' })).toBeInTheDocument()
  })

  it('announces copy success and denied clipboard access without echoing connection data', async () => {
    const user = userEvent.setup()
    const copy = vi.spyOn(navigator.clipboard, 'writeText')
    const entry = 'https://example.test/'
    render(<InstanceControl controller={controller({ phase: 'running', entry })} />)
    const button = screen.getByRole('button', { name: '复制实例入口' })

    await user.click(button)
    expect(copy).toHaveBeenCalledWith(entry)
    expect(screen.getByRole('status')).toHaveTextContent('实例入口已复制')
    copy.mockRejectedValueOnce(new Error('denied'))
    await user.click(button)
    expect(screen.getByRole('status')).toHaveTextContent('复制失败')
    expect(screen.getByRole('status')).not.toHaveTextContent(entry)
  })

  it('distinguishes selected and solved steps and supports keyboard step selection', async () => {
    const user = userEvent.setup()
    const change = vi.fn()
    render(
      <FlagSubmission
        activeFlagId={2}
        challenge={{ flags: [{ id: 1 }, { id: 2 }, { id: 3 }] }}
        disabledReason={null}
        feedback={null}
        onFlagChange={change}
        onSubmit={vi.fn()}
        onValueChange={vi.fn()}
        pending={false}
        solved={false}
        solvedFlagIds={new Set([1])}
        value=""
      />
    )
    expect(screen.getByRole('button', { name: 'Flag 1，已解出' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Flag 2', pressed: true })).toBeEnabled()
    await user.tab()
    await user.tab()
    expect(screen.getByRole('button', { name: 'Flag 3', pressed: false })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(change).toHaveBeenCalledWith(3)
  })

  it('submits a trimmed non-empty Flag through the shared form contract', async () => {
    const onSubmit = vi.fn()
    const onValueChange = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(
      <FlagSubmission
        activeFlagId={1}
        challenge={{ attempts: 0, flags: [{ id: 1 }] }}
        disabledReason={null}
        feedback={null}
        onFlagChange={() => undefined}
        onSubmit={onSubmit}
        onValueChange={onValueChange}
        pending={false}
        solved={false}
        solvedFlagIds={new Set()}
        value=""
      />
    )

    expect(screen.getByRole('button', { name: '提交' })).toBeDisabled()
    rerender(
      <FlagSubmission
        activeFlagId={1}
        challenge={{ attempts: 0, flags: [{ id: 1 }] }}
        disabledReason={null}
        feedback={null}
        onFlagChange={() => undefined}
        onSubmit={onSubmit}
        onValueChange={onValueChange}
        pending={false}
        solved={false}
        solvedFlagIds={new Set()}
        value="flag{shared-runtime}"
      />
    )
    await user.click(screen.getByRole('button', { name: '提交' }))
    expect(onSubmit).toHaveBeenCalledOnce()
  })
})
