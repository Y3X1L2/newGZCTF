import { Role, type StudentGroupBriefModel } from '@Api'

export function adminRoleLabel(role?: Role | null) {
  if (role === Role.SuperAdmin) return '超级管理员'
  if (role === Role.Admin) return '管理员'
  if (role === Role.Teacher) return '教师'
  if (role === Role.Banned) return '已停用'
  return '学员'
}

export const adminRoles = [Role.Student, Role.Teacher, Role.Admin, Role.SuperAdmin, Role.Banned]

export function assignableRoles(actorRole?: Role | null) {
  if (actorRole === Role.SuperAdmin) return adminRoles
  if (actorRole === Role.Admin) return [Role.Student, Role.Teacher, Role.Banned]
  return []
}

export function isStudentRole(role?: Role | null) {
  return role === Role.Student
}

export function groupOptions(groups: StudentGroupBriefModel[]) {
  return groups.flatMap((group) =>
    group.id ? [{ value: String(group.id), label: group.name || '学员组 #' + group.id }] : []
  )
}
