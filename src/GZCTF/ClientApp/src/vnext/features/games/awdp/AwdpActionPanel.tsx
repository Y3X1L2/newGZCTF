import { FileUp, Flag, ShieldCheck } from 'lucide-react'
import { FormEvent, useEffect, useState } from 'react'
import { FileField, SelectField, TextField } from '../../../shared/FormControls'
import { ActionButton } from '../../../shared/Interaction'
import { AwdpPatchState, AwdpPhase, defenseMeta, patchMeta } from '../../awdp/awdpDomain'
import styles from './AwdpWorkspace.module.css'

export function AwdpActionPanel({
  phase,
  patchStatus,
  operation,
  onSubmitFlag,
  onSubmitPatch,
}: {
  phase: AwdpPhase
  patchStatus: AwdpPatchState[]
  operation: string | null
  onSubmitFlag: (flag: string) => Promise<boolean>
  onSubmitPatch: (serviceId: number, file: File) => Promise<boolean>
}) {
  const [flag, setFlag] = useState('')
  const [serviceId, setServiceId] = useState(0)
  const [file, setFile] = useState<File | null>(null)

  useEffect(() => {
    if (!patchStatus.some((item) => item.serviceId === serviceId)) setServiceId(patchStatus[0]?.serviceId ?? 0)
  }, [patchStatus, serviceId])

  const submitFlag = async (event: FormEvent) => {
    event.preventDefault()
    if (await onSubmitFlag(flag)) setFlag('')
  }
  const submitPatch = async (event: FormEvent) => {
    event.preventDefault()
    if (file && (await onSubmitPatch(serviceId, file))) {
      setFile(null)
    }
  }
  const currentPatch = patchStatus.find((item) => item.serviceId === serviceId)
  const defense = defenseMeta(currentPatch?.defenseStatus ?? null)
  const result = patchMeta(currentPatch?.lastPatchResult ?? null)

  return (
    <section className={styles.actionPanel}>
      <header>
        <span>PHASE ACTION</span>
        <h2>{phase === 'attack' ? '提交攻击 Flag' : phase === 'patch' ? '上传服务补丁' : '阶段操作不可用'}</h2>
      </header>
      {phase === 'attack' ? (
        <form className={styles.actionForm} onSubmit={submitFlag}>
          <TextField
            label="攻击 Flag"
            autoComplete="off"
            onValueChange={setFlag}
            placeholder="flag{...}"
            type="password"
            value={flag}
          />
          <ActionButton loading={operation === 'flag'}
            disabled={!flag.trim() || operation === 'flag'}
            icon={<Flag size={16} />}
            tone="primary"
            type="submit"
          >
            {operation === 'flag' ? '正在判定' : '提交 Flag'}
          </ActionButton>
        </form>
      ) : phase === 'patch' ? (
        <form className={styles.patchForm} onSubmit={submitPatch}>
          <SelectField label="本队服务" onValueChange={(value) => setServiceId(Number(value))} value={serviceId}>
            {patchStatus.map((item) => (
              <option key={item.serviceId} value={item.serviceId}>{item.serviceName}</option>
            ))}
          </SelectField>
          <FileField
            label="补丁包（.tgz / .tar.gz）"
            accept=".tgz,.tar.gz,application/gzip"
            file={file}
            onChange={setFile}
          />
          <ActionButton loading={operation === `patch:${serviceId}`}
            disabled={!serviceId || !file || operation === `patch:${serviceId}`}
            icon={<FileUp size={16} />}
            tone="primary"
            type="submit"
          >
            {operation === `patch:${serviceId}` ? '正在验证' : '上传并验证'}
          </ActionButton>
          <div className={styles.patchSummary}>
            <ShieldCheck size={16} />
            <span>
              <strong data-tone={defense.tone}>{defense.label}</strong>
              <small data-tone={result.tone}>{result.label}</small>
            </span>
          </div>
        </form>
      ) : (
        <p className={styles.readOnlyNotice}>当前阶段不可操作。</p>
      )}
    </section>
  )
}
