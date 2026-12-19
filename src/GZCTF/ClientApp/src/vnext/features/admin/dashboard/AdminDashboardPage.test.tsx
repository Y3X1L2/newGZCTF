import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { SWRConfig } from 'swr'
import { describe, expect, it, vi } from 'vitest'
import { nodeAdminApi } from '../api'
import { nodeMetricHistoryApi } from '../api/nodeMetricHistoryApi'
import { AdminDashboardPage } from './AdminDashboardPage'

vi.mock('../api', () => ({
  nodeAdminApi: { list: vi.fn().mockResolvedValue([]) },
  imageTemplateAdminApi: { list: async () => ({ items: [], total: 0 }) },
  instanceAdminApi: {
    inventory: async () => ({ source: 'node-resources', items: [], loadedNodeIds: [], totalNodes: 0 }),
    legacyInventory: async () => ({ source: 'legacy-containers', items: [], loadedNodeIds: [], totalNodes: 0 }),
  },
  deploymentQueueAdminApi: { list: async () => ({ items: [] }) },
}))
vi.mock('../api/nodeMetricHistoryApi', () => ({
  nodeMetricHistoryApi: { history: vi.fn().mockResolvedValue({ points: [] }) },
}))

function mount() {
  return render(
    <MemoryRouter>
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <AdminDashboardPage />
      </SWRConfig>
    </MemoryRouter>
  )
}

describe('运行概览', () => {
  it('保留筛选链接，切换时段后刷新当前趋势', async () => {
    mount()
    expect(screen.getByText('正在读取节点…')).toBeInTheDocument()
    expect(await screen.findByText('暂无注册节点')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: '需要处理' })).not.toBeInTheDocument()
    expect(screen.queryByText('异常镜像 0')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '查看日志' })).toHaveAttribute('href', '/admin/logs?level=Error')
    fireEvent.click(screen.getByRole('button', { name: '近 7 天' }))
    await waitFor(() => expect(nodeMetricHistoryApi.history).toHaveBeenLastCalledWith('7d', undefined))
    await screen.findByText('该时段暂无负载记录')
    vi.mocked(nodeMetricHistoryApi.history).mockClear()
    fireEvent.click(screen.getByRole('button', { name: '刷新概览' }))
    await waitFor(() => expect(nodeMetricHistoryApi.history).toHaveBeenCalledWith('7d', undefined))
  })

  it('节点失败时区分读数缺失和空列表，保留其他数据', async () => {
    vi.mocked(nodeAdminApi.list).mockRejectedValueOnce(new Error('unavailable'))
    mount()
    expect(await screen.findByText('仅统计传统容器')).toBeInTheDocument()
    expect(screen.getByText('节点读取失败，请刷新概览重试。')).toBeInTheDocument()
    expect(screen.getByText('暂无实时读数')).toBeInTheDocument()
    expect(screen.getByText('暂无部署任务')).toBeInTheDocument()
    expect(screen.queryByText('暂无注册节点')).not.toBeInTheDocument()
  })
})
