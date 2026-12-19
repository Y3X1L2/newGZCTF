// 图版使用印刷油墨。界面状态和控件配色仍由各自的主题令牌负责。
export const press = {
  ink: 'var(--yn-art-ink)',
  paper: 'var(--yn-art-schematic-paper)',
  amber: 'var(--yn-art-plate-amber)',
  forest: 'var(--yn-art-plate-forest)',
  stone: 'var(--yn-art-plate-stone)',
  kraft: 'var(--yn-art-plate-kraft)',
  blue: 'var(--yn-art-plate-blue)',
  mint: 'var(--yn-art-plate-mint)',
  slate: 'var(--yn-art-plate-slate)',
  prussian: 'var(--yn-art-plate-prussian)',
  clay: 'var(--yn-art-plate-clay)',
  apricot: 'var(--yn-art-plate-apricot)',
} as const

export function PlateTextures({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={`${id}-dots`} patternUnits="userSpaceOnUse" width="6" height="6">
        <circle cx="1.5" cy="1.5" r="0.55" fill={press.ink} opacity=".38" />
      </pattern>
      <pattern id={`${id}-grid`} patternUnits="userSpaceOnUse" width="20" height="20" fill="none" stroke={press.ink}>
        <path d="M0 5H20M0 10H20M0 15H20M5 0V20M10 0V20M15 0V20" strokeWidth=".38" opacity=".21" />
        <path d="M20 0H0V20" strokeWidth=".85" opacity=".36" />
      </pattern>
      <pattern id={`${id}-hatch`} patternUnits="userSpaceOnUse" patternTransform="rotate(32)" width="4" height="4">
        <path d="M0 0V4" stroke={press.ink} strokeWidth=".85" />
      </pattern>
    </defs>
  )
}

export function texture(id: string, kind: 'dots' | 'grid' | 'hatch') {
  return `url(#${id}-${kind})`
}

/** 外层 SVG 使用 CSS 像素，横卡与目录中的布纹书脊都保持 18px。 */
export function BookSpine({ id, color }: { id: string; color: string }) {
  return (
    <g data-book-spine="" aria-hidden="true">
      <rect width="18" height="100%" fill={color} />
      <rect width="18" height="100%" fill={texture(id, 'hatch')} opacity=".26" />
      <rect x="3" width="1" height="100%" fill={press.paper} opacity=".34" />
      <rect x="14" width="1" height="100%" fill={press.ink} opacity=".45" />
      <rect x="17" width="1" height="100%" fill={press.ink} opacity=".3" />
    </g>
  )
}
