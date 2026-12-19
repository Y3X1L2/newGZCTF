import { SectionHeader, SurfaceCard } from '../../shared'
import { GrowthPlot } from '../../shared/GrowthPlot'
import layout from './UserProfilePage.module.css'
import type { UserProfileTrendPoint } from './api/userProfileApi'

export function ProfileGrowthChart({ trend, failed = false }: { trend?: UserProfileTrendPoint[]; failed?: boolean }) {
  return (
    <SurfaceCard>
      <SectionHeader title="个人解题成长趋势" description="最近一年" />
      {trend?.length ? (
        <GrowthPlot trend={trend} />
      ) : (
        <p className={layout.panelStatus} role="status">
          {failed ? '成长趋势暂时无法读取。' : trend ? '当前时间窗还没有个人解题趋势。' : '正在读取成长趋势…'}
        </p>
      )}
    </SurfaceCard>
  )
}
