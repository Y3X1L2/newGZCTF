import DOMPurify, { Config } from 'dompurify'
import { Marked } from 'marked'
import { useMemo, type ReactElement, type ReactNode } from 'react'
import styles from './MarkdownContent.module.css'

const markdownSanitizeOptions: Config = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'meta', 'link', 'base'],
  FORBID_ATTR: ['style'],
  ALLOW_DATA_ATTR: false,
  ADD_ATTR: ['target'],
}

function slugify(value: string) {
  return value
    .trim()
    .toLocaleLowerCase('zh-CN')
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

function prepareHtml(html: string) {
  const outline: MarkdownOutlineItem[] = []
  if (typeof document === 'undefined') return { html: '', outline }

  const template = document.createElement('template')
  template.innerHTML = DOMPurify.sanitize(html, markdownSanitizeOptions)
  template.content.querySelectorAll<HTMLAnchorElement>('a[target="_blank"]').forEach((element) => {
    element.setAttribute('rel', 'noreferrer noopener')
  })

  const ids = new Set<string>()
  template.content.querySelectorAll<HTMLElement>('h2, h3').forEach((heading) => {
    const label = heading.textContent?.trim() ?? ''
    const base = slugify(label) || 'section'
    let id = base
    for (let suffix = 2; ids.has(id); suffix++) id = `${base}-${suffix}`
    ids.add(id)
    heading.id = id
    if (label) outline.push({ id, label, level: heading.tagName === 'H2' ? 2 : 3 })
  })

  return { html: template.innerHTML, outline }
}

export function sanitizeMarkdownHtml(html: string) {
  return prepareHtml(html).html
}

export interface MarkdownOutlineItem {
  id: string
  label: string
  level: 2 | 3
}

const parser = new Marked({ breaks: true, gfm: true, silent: true })

function readMarkdown(source: string) {
  return prepareHtml(String(parser.parse(source)))
}

export function markdownOutline(source: string): MarkdownOutlineItem[] {
  return readMarkdown(source).outline
}

export function MarkdownContent({
  source,
  className,
  compactHeadings = false,
  renderLayout,
}: {
  source: string
  className?: string
  compactHeadings?: boolean
  renderLayout?: (body: ReactElement, outline: MarkdownOutlineItem[]) => ReactNode
}) {
  const { html, outline } = useMemo(() => readMarkdown(source || '暂无内容。'), [source])
  const body = (
    <div
      className={`${styles.markdown} ${className ?? ''}`}
      data-compact-headings={compactHeadings || undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
  return renderLayout ? renderLayout(body, outline) : body
}
