import { describe, expect, it } from 'vitest'
import { Role } from '@Api'
import { adminRoleLabel, groupOptions, assignableRoles, isStudentRole } from './userPresentation'

describe('user presentation', () => {
  it('maps roles and group identities to filter options', () => {
    expect(adminRoleLabel(Role.SuperAdmin)).toBe('超级管理员')
    expect(adminRoleLabel(Role.Banned)).toBe('已停用')
    expect(groupOptions([{ id: 1, name: '实验组' }, {}, { id: 2 }])).toEqual([
      { value: '1', label: '实验组' }, { value: '2', label: '学员组 #2' },
    ])
    expect(isStudentRole(Role.Student)).toBe(true)
  })

  it('limits role assignment to the actor capability', () => {
    expect(assignableRoles(Role.Admin)).toEqual([Role.Student, Role.Teacher, Role.Banned])
    expect(assignableRoles(Role.SuperAdmin)).toContain(Role.SuperAdmin)
    expect(assignableRoles(Role.Teacher)).toEqual([])
  })
})
