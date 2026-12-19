import { Clock3, Monitor, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useId, useState } from 'react'
import { ActionButton, InlineFeedback, VNextConfirmDialog } from '../../shared/Interaction'
import { SectionHeader, StatusBadge } from '../../shared/Primitives'
import { InstanceConnection } from './InstanceConnection'
import styles from './InstanceControl.module.css'
import { InstanceSetup } from './InstanceSetup'
import type { InstancePanelProps, InstancePresentation, RuntimeInstanceController, RuntimeInstancePhase } from './types'

export const phaseLabels: Record<RuntimeInstancePhase, string> = {
  idle: '未创建',
  queued: '调度排队',
  provisioning: '正在准备',
  running: '运行中',
  extending: '正在延期',
  stopping: '正在销毁',
  failed: '状态异常',
}

export function RemainingTime({ target, ticking }: { target: number | null; ticking: boolean }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!target || !ticking) return
    setNow(Date.now())
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [target, ticking])
  if (!target) return <>--:--:--</>
  const seconds = Math.max(0, Math.floor((target - now) / 1000))
  return (
    <>
      {[Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((n) => String(n).padStart(2, '0'))
        .join(':')}
    </>
  )
}

function InstanceSession({ controller, presentation }: InstancePanelProps) {
  const [confirmReset, setConfirmReset] = useState(false)
  const { phase, kind, busy, vmStatus } = controller
  const practice = presentation === 'practice'
  const running = phase !== 'stopping'
  const stage = vmStatus?.stageMessage
  return (
    <>
      <dl className={styles.metrics}>
        <div className={styles.metric}>
          <dt className={styles.metricLabel}>剩余时间</dt>
          <dd className={styles.metricValue}>
            {kind === 'docker' ? <RemainingTime target={controller.closeTime} ticking={running} /> : '由平台管理'}
          </dd>
        </div>
        {stage && (
          <div className={styles.metric}>
            <dt className={styles.metricLabel}>部署阶段</dt>
            <dd className={styles.stageTitle}>{stage}</dd>
          </div>
        )}
      </dl>
      {(!practice || running) && <InstanceConnection controller={controller} presentation={presentation} />}
      <div className={styles.actions}>
        {kind === 'docker' && (
          <ActionButton
            disabled={phase !== 'running' || busy}
            size={practice ? 'sm' : undefined}
            loading={phase === 'extending'}
            loadingLabel="正在延期"
            icon={!practice && <Clock3 size={15} />}
            onClick={controller.extend}
            shape="pill"
            type="button"
          >
            {presentation === 'workbench' ? '续期' : '延长时间'}
          </ActionButton>
        )}
        {controller.reset && (
          <ActionButton
            disabled={busy || !running}
            icon={<RotateCcw size={15} />}
            onClick={() => setConfirmReset(true)}
            shape="pill"
            type="button"
          >
            重置
          </ActionButton>
        )}
        <ActionButton
          disabled={busy}
          size={practice ? 'sm' : undefined}
          loading={phase === 'stopping'}
          loadingLabel="正在销毁"
          icon={!practice && <Trash2 size={15} />}
          onClick={controller.destroy}
          shape="pill"
          tone="danger"
          type="button"
        >
          销毁实例
        </ActionButton>
      </div>
      {confirmReset && controller.reset && (
        <VNextConfirmDialog
          confirmLabel="确认重置"
          message="将销毁本队当前实例并重新创建。当前实例中的文件与操作记录会丢失。"
          onClose={() => setConfirmReset(false)}
          onConfirm={controller.reset}
          open
          title="重置实例"
        />
      )}
    </>
  )
}

export function InstanceControl({
  controller,
  presentation = 'default',
}: {
  controller: RuntimeInstanceController
  presentation?: InstancePresentation
}) {
  const titleId = useId()
  const { kind, phase, error } = controller
  if (kind === 'none') return null

  const practice = presentation === 'practice'
  const standby = practice && phase === 'idle' && !error
  const running = phase === 'running' || phase === 'extending'
  const status = practice && phase === 'idle' ? '待确认' : phaseLabels[phase]
  const title = kind === 'windows' ? 'Windows 靶机' : 'Docker 实例'
  const tone = running ? 'success' : phase === 'failed' ? 'warning' : 'neutral'

  return (
    <section
      aria-labelledby={titleId}
      className={styles.section}
      data-presentation={presentation}
      data-standby={standby || undefined}
    >
      <SectionHeader
        title={
          <span className={practice ? styles.practiceTitle : undefined} id={titleId}>
            {practice && <Monitor size={16} aria-hidden />}
            {practice ? '练习靶机' : title}
          </span>
        }
        actions={
          !standby && (
            <StatusBadge tone={tone}>{practice ? <span aria-live="polite">{status}</span> : status}</StatusBadge>
          )
        }
      />
      {error && <InlineFeedback tone="danger">{error}</InlineFeedback>}
      {phase === 'stopping' && <InlineFeedback>正在销毁实例，完成后访问入口会关闭。</InlineFeedback>}

      {running || phase === 'stopping' ? (
        <InstanceSession controller={controller} presentation={presentation} />
      ) : (
        <InstanceSetup controller={controller} presentation={presentation} />
      )}
    </section>
  )
}
