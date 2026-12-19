import { ChevronDown, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { SearchInput } from './Toolbar'
import styles from './KnowledgeSearch.module.css'

export type KnowledgePoint = { name: string; detail?: string }

export function KnowledgeSearch({
  label, placeholder, query, selected, options, loading, onSearch, onSelect, onClear, shape,
}: {
  label: string
  placeholder: string
  query: string
  selected: string
  options: KnowledgePoint[]
  loading: boolean
  onSearch: (value: string) => void
  onSelect: (name: string) => void
  onClear: () => void
  shape?: 'pill' | 'rounded'
}) {
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()
  const [lookup, setLookup] = useState<{ value: string; browse: boolean } | null>(null)
  const pendingFocus = useRef<'first' | 'last' | null>(null)
  // 搜索先更新输入框，再更新地址和服务端结果，期间不能选到上一次的联想项。
  const keyword = query.trim().toLowerCase()
  const open = Boolean(lookup) && !selected
  const matches = open && lookup?.value === query
    ? options.filter(({ name }) => name.toLowerCase().includes(keyword))
    : []
  const expanded = open && (lookup?.browse || matches.length > 0)
  const close = () => {
    pendingFocus.current = null
    setLookup(null)
  }
  const tagLabel = selected || '知识点'
  const focusSearch = () => root.current?.querySelector('input')?.focus()

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  useEffect(() => {
    if (!pendingFocus.current || !expanded || !matches.length) return
    const selector = pendingFocus.current === 'first' ? 'button' : 'button:last-child'
    pendingFocus.current = null
    panel.current?.querySelector<HTMLButtonElement>(selector)?.focus()
  })

  return (
    <div
      className={styles.lookup}
      ref={root}
      onBlur={(event) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close()
      }}
      onKeyDown={(event) => {
        if (event.nativeEvent.isComposing) return
        if (event.key === 'Escape' && open) {
          event.preventDefault()
          close()
          focusSearch()
        }
        if (selected || !['ArrowDown', 'ArrowUp'].includes(event.key)) return
        event.preventDefault()
        const up = event.key === 'ArrowUp'
        const target = event.target
        if (target instanceof HTMLButtonElement && panel.current?.contains(target)) {
          const next = up ? target.previousElementSibling : target.nextElementSibling
          if (next instanceof HTMLButtonElement) next.focus()
          else if (up) focusSearch()
        } else {
          pendingFocus.current = up ? 'last' : 'first'
          setLookup({ value: target instanceof HTMLInputElement ? target.value : query, browse: true })
        }
      }}
    >
      <SearchInput
        className={styles.search}
        shape={shape}
        label={label}
        placeholder={selected ? '在结果中搜索' : placeholder}
        value={query}
        onValueChange={(value) => {
          pendingFocus.current = null
          setLookup(value.trim() && !selected ? { value, browse: false } : null)
          onSearch(value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) close()
        }}
      />
      <button
        className={styles.trigger}
        type="button"
        aria-label={selected ? '移除筛选 · ' + tagLabel : '知识点'}
        aria-controls={selected ? undefined : id}
        aria-expanded={selected ? undefined : expanded}
        title={tagLabel}
        onClick={() => {
          if (selected) onClear()
          if (selected || expanded) close()
          else setLookup({ value: query, browse: true })
          focusSearch()
        }}
      >
        <span className={styles.caption}>{tagLabel}</span>
        {selected ? <X size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
      </button>
      <div className={styles.panel} id={id} hidden={!expanded}>
        <div className={styles.heading}>知识点索引 · {matches.length}</div>
        <div className={styles.options} ref={panel} key={keyword}>
          {expanded && matches.map(({ name, detail }) => (
            <button
              className={styles.option}
              key={name}
              tabIndex={-1}
              onClick={() => {
                close()
                focusSearch()
                onSelect(name)
              }}
              type="button"
            >
              <span>{name}</span>
              {detail && <span className={styles.meta}>{detail}</span>}
            </button>
          ))}
          {!matches.length && <span className={styles.heading}>{loading ? '正在读取…' : '没有匹配的知识点'}</span>}
        </div>
      </div>
    </div>
  )
}
