import { useTranslation } from 'react-i18next'
import { DetailDrawer, EditorSection, StatusBadge } from '../../../shared'
import type { AdminLogEntry } from '../api'
import { AdminFact } from '../shared/AdminFact'
import layout from '../shared/EditorLayout.module.css'
import { formatAdminDate } from '../shared/adminFormat'
import styles from './AdminLogsPage.module.css'
import {
  adminLogActor,
  adminLogErrorCategory,
  adminLogHasDiagnostics,
  adminLogIp,
  adminLogNode,
  adminLogObject,
  adminLogResult,
  adminLogSeverity,
  adminLogTitle,
} from './adminLogPresentation'

export function AdminLogDrawer({ log, onClose }: { log: AdminLogEntry | null; onClose: () => void }) {
  const { t } = useTranslation('admin')
  const text = (key: string) => t(`logs.${key}`)
  const result = log ? adminLogResult(log, text) : null
  const level = log ? adminLogSeverity(log, text) : null
  const diagnostic = log ? adminLogHasDiagnostics(log) : false
  const title = log ? adminLogTitle(log, text) : text('detail_title')
  return (
    <DetailDrawer onClose={onClose} open={Boolean(log)} title={title}>
      {log ? (
        <div className={layout.stack}>
          <EditorSection
            title={adminLogObject(log, text) ?? text('summary')}
            actions={<StatusBadge tone={result?.tone}>{result?.label}</StatusBadge>}
          >
            <dl className={layout.facts}>
              <AdminFact label={text('time')} value={formatAdminDate(log.time)} />
              <AdminFact label={text('actor_label')} value={adminLogActor(log, text)} />
              {log.resourceType === 'worker-node' && log.workerNodeId && log.resourceId === log.workerNodeId ? null : (
                <AdminFact label={text('node')} value={adminLogNode(log, text)} wide />
              )}
              <AdminFact label={text('ip')} value={adminLogIp(log, text)} wide />
            </dl>
          </EditorSection>
          {diagnostic ? (
            <EditorSection title={text('diagnostics')}>
              <dl className={layout.facts}>
                <AdminFact
                  label={text('level_label')}
                  value={<StatusBadge tone={level?.tone}>{level?.label}</StatusBadge>}
                />
                <AdminFact label={text('error_category')} value={adminLogErrorCategory(log, text)} />
                <AdminFact label={text('error_code')} value={log.errorCode} />
                <AdminFact
                  label={text('retryable')}
                  value={log.retryable == null ? null : text(log.retryable ? 'yes' : 'no')}
                />
              </dl>
            </EditorSection>
          ) : null}
          {log.msg && log.msg.trim() !== title && (
            <div>
              <span className={layout.note}>{text('message')}</span>
              <pre className={styles.message}>{log.msg}</pre>
            </div>
          )}
          {log.detail && Object.keys(log.detail).length > 0 && (
            <div>
              <span className={layout.note}>{text('detail')}</span>
              <pre className={styles.message}>{JSON.stringify(log.detail, null, 2)}</pre>
            </div>
          )}
          <EditorSection title={text('technical')}>
            <dl className={layout.facts}>
              <AdminFact label={text('log_id')} value={log.id && log.id > 0 ? log.id : null} wide={diagnostic} />
              {!diagnostic ? <AdminFact label={text('level_label')} value={level?.label} /> : null}
              <AdminFact label={text('event_code')} value={log.eventCode} wide />
              <AdminFact label={text('source')} value={log.logger} wide />
              <AdminFact label={text('actor_id')} value={log.actorUserId} wide />
              <AdminFact label={text('resource_type')} value={log.resourceType} wide />
              <AdminFact label={text('resource_id')} value={log.resourceId} wide />
              {log.resourceType === 'worker-node' && log.resourceId === log.workerNodeId ? null : (
                <AdminFact label={text('node_id')} value={log.workerNodeId} wide />
              )}
              <AdminFact label={text('correlation_id')} value={log.correlationId} wide />
              <AdminFact label={text('ticket_id')} value={log.deploymentTicketId} wide />
              <AdminFact label={text('trace_id')} value={log.traceId} wide />
            </dl>
          </EditorSection>
        </div>
      ) : null}
    </DetailDrawer>
  )
}
