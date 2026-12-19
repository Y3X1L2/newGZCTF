import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ImageActionDialog } from './ImageActionDialog'

vi.mock('./useAdminImages', () => ({ useDockerRegistry: () => ({ registry: null }) }))

function select(label: string, name: string) {
  fireEvent.click(screen.getByRole('combobox', { name: label }))
  fireEvent.click(screen.getByRole('option', { name }))
}

describe('添加模板', () => {
  it('切换虚拟机文件类型后必须重新选择文件', () => {
    render(<ImageActionDialog onClose={vi.fn()} onCompleted={vi.fn()} />)
    select('添加方式', '上传 VM 镜像')
    const upload = screen.getByRole('button', { name: '上传模板' })
    expect(upload).toBeDisabled()
    fireEvent.change(screen.getByLabelText('VM 压缩包'), { target: { files: [new File(['a'], 'sample.zip')] } })
    expect(upload).toBeEnabled()
    select('上传类型', '原始磁盘镜像')
    expect(upload).toBeDisabled()
    expect(screen.getByLabelText('原始磁盘镜像')).toHaveAttribute('accept', '.qcow2,.ova,.vmdk')
  })

  it('切换添加方式时不会把镜像引用带入文件路径', () => {
    render(<ImageActionDialog onClose={vi.fn()} onCompleted={vi.fn()} />)
    fireEvent.change(screen.getByLabelText(/镜像引用/), { target: { value: 'reference' } })
    select('添加方式', '从服务器导入')
    expect(screen.getByLabelText(/服务器文件路径/)).toHaveValue('')
    expect(screen.getByRole('button', { name: '导入模板' })).toBeDisabled()
  })
})
