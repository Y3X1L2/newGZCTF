import {
  Activity, BookOpenCheck, Boxes, CircleGauge, FileClock, GraduationCap, Dumbbell, ListTodo,
  Network, Server, Settings2, ShieldCheck, Trophy, Users, UserRoundCheck, type LucideIcon,
} from 'lucide-react'

export interface AdminLink {
  label: string
  route: string
  icon: LucideIcon
  aliases?: string[]
  /** 同一路径下按查询参数切换的目录项，由页面指定选中状态。 */
  current?: boolean
  count?: number
  countKind?: 'total' | 'pending'
}

interface AdminModule {
  label: string
  title: string
  items: AdminLink[]
}

// 每组第一项就是顶栏的落点。赛事模块在赛程目录与单场菜单之间切换。
export const adminNavigation: AdminModule[] = [
  {
    label: '概览',
    title: '运行概览',
    items: [{ label: '运行概览', route: '/admin/dashboard', icon: CircleGauge }],
  },
  {
    label: '赛事',
    title: '赛事管理',
    items: [{ label: '赛事管理', route: '/admin/games', icon: Trophy }],
  },
  {
    label: '教学',
    title: '教学与题库',
    items: [
      { label: '练习题库', route: '/admin/exercises', icon: Dumbbell },
      { label: '理论题库', route: '/admin/theory-bank', icon: BookOpenCheck },
      { label: '课程管理', route: '/admin/courses', icon: GraduationCap },
    ],
  },
  {
    label: '组织',
    title: '成员与组织',
    items: [
      { label: '用户管理', route: '/admin/users', icon: Users },
      { label: '战队管理', route: '/admin/teams', icon: ShieldCheck },
      { label: '学员组', route: '/admin/student-groups', icon: UserRoundCheck },
    ],
  },
  {
    label: '资源',
    title: '环境与资源',
    items: [
      { label: '环境模板', route: '/admin/images', icon: Boxes },
      { label: '组网环境', route: '/admin/teamlab', icon: Network },
      { label: '运行实例', route: '/admin/instances', icon: Activity },
    ],
  },
  {
    label: '系统',
    title: '系统与运维',
    items: [
      { label: '节点管理', route: '/admin/nodes', icon: Server },
      { label: '部署队列', route: '/admin/queue', icon: ListTodo },
      { label: '系统日志', route: '/admin/logs', icon: FileClock },
      { label: '系统设置', route: '/admin/system', icon: Settings2 },
    ],
  },
]
