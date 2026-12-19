import { Check, Copy, Download, ExternalLink } from 'lucide-react'
import { useEffect, useState } from 'react'
import { ActionButton, InlineFeedback } from '../../shared/Interaction'
import { IconButton } from '../../shared/Toolbar'
import { externalEntryHref, safeResourceHref } from '../../shared/urls'
import styles from './InstanceConnection.module.css'
import { downloadRdpFile } from './rdp'
import type { InstancePanelProps, InstancePresentation } from './types'

function ConnectionField({
  label,
  value,
  href,
  presentation,
}: {
  label: string
  value: string
  href?: string | null
  presentation?: InstancePresentation
}) {
  const [result, setResult] = useState<{ copied: boolean } | null>(null)
  useEffect(() => {
    if (!result) return
    const timer = window.setTimeout(() => setResult(null), 2400)
    return () => window.clearTimeout(timer)
  }, [result])

  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setResult({ copied: true })
    } catch {
      setResult({ copied: false })
    }
  }

  return (
    <div className={styles.field} data-layout={presentation}>
      <span className={styles.label}>{label}</span>
      <code className={styles.value} title={presentation === 'practice' ? value : undefined}>
        {value}
      </code>
      <div className={styles.tools}>
        {presentation === 'workbench' ? (
          <ActionButton
            icon={result?.copied ? <Check size={14} /> : <Copy size={14} />}
            onClick={copy}
            size="sm"
            type="button"
          >
            复制地址
          </ActionButton>
        ) : (
          <IconButton label={`复制${label}`} onClick={copy} size="sm" tone="ghost">
            {result?.copied ? <Check size={16} /> : <Copy size={16} />}
          </IconButton>
        )}
        {href && (
          <a
            aria-label="打开实例入口"
            className={styles.openLink}
            href={href}
            rel="noreferrer noopener"
            target="_blank"
            title="打开实例入口"
          >
            <ExternalLink size={16} />
          </a>
        )}
      </div>
      <span className={styles.copyStatus} role="status">
        {result && (result.copied ? `${label}已复制` : '复制失败，可选中上方内容手动复制。')}
      </span>
    </div>
  )
}

export function InstanceConnection({ controller, presentation }: InstancePanelProps) {
  const vm = controller.kind === 'windows' ? controller.vmStatus : null
  if (vm?.rdpHost && vm.rdpPort && vm.rdpUsername && vm.rdpPassword) {
    const { rdpHost, rdpPort, rdpUsername, rdpPassword } = vm
    const url = safeResourceHref(vm.rdpUrl)
    return (
      <div className={styles.connections}>
        <ConnectionField label="连接地址" value={`${rdpHost}:${rdpPort}`} presentation={presentation} />
        <ConnectionField label="用户名" value={rdpUsername} />
        <ConnectionField label="密码" value={rdpPassword} />
        <div className={styles.actions}>
          {url && (
            <a className={styles.desktopLink} href={url} rel="noreferrer noopener" target="_blank">
              <ExternalLink size={15} />
              浏览器远程桌面
            </a>
          )}
          <ActionButton
            icon={<Download size={15} />}
            onClick={() => downloadRdpFile(rdpHost, rdpPort, rdpUsername)}
            shape="pill"
            type="button"
          >
            下载 RDP
          </ActionButton>
        </div>
      </div>
    )
  }
  if (!controller.entry) return <InlineFeedback>实例已运行，访问入口正在准备。</InlineFeedback>
  const href = controller.kind === 'docker' ? externalEntryHref(controller.entry) : null
  return <ConnectionField label="实例入口" value={controller.entry} href={href} presentation={presentation} />
}
