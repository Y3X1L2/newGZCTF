import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { StudentGroupManagerRole } from '@Api'
import { StudentGroupDetailDrawer } from './StudentGroupEditors'

vi.mock('./useAdminStudentGroups', () => ({
  useAdminStudentGroup: () => ({
    data: {
      id: 1,
      name: '测试组',
      members: [{ studentId: 'student', userName: '砚青' }],
      managers: [
        { teacherId: 'owner', userName: '苏砚', roleInGroup: StudentGroupManagerRole.Owner },
        { teacherId: 'assistant', userName: '林知远', roleInGroup: StudentGroupManagerRole.Assistant },
      ],
    },
  }),
}))

function openGroup(isArchived: boolean) {
  render(
    <StudentGroupDetailDrawer
      group={{ id: 1, name: '测试组', isArchived }}
      onClose={vi.fn()}
      onUpdated={vi.fn()}
      onRequestArchive={vi.fn()}
    />
  )
}

describe('学员组详情', () => {
  it('保留负责人，只允许移除协作教师', () => {
    openGroup(false)
    fireEvent.click(screen.getByRole('button', { name: '负责教师' }))
    expect(screen.getByRole('row', { name: /苏砚/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: '移除教师 苏砚' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '移除教师 林知远' })).toBeEnabled()
  })

  it('已归档组可查看成员和资料，不能编辑', () => {
    openGroup(true)
    expect(screen.getByRole('row', { name: /砚青/ })).toBeVisible()
    expect(screen.queryByRole('button', { name: /添加|移除/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '负责教师' }))
    expect(screen.queryByRole('button', { name: /添加|移除/ })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '基本信息' }))
    expect(screen.getByDisplayValue('测试组')).toBeDisabled()
    expect(screen.queryByRole('button', { name: '保存修改' })).not.toBeInTheDocument()
  })
})
