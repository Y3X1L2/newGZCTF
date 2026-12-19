import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { LINE_SPOT_ICONS, type LineSpotName } from './lineSpotIcons'
import { LineSpot, LineSpotTile } from './spot'

describe('LineSpot', () => {
  it('renders each printed mark as static decorative ink with one area of shading or hatching', () => {
    for (const icon of Object.keys(LINE_SPOT_ICONS) as LineSpotName[]) {
      const { container, unmount } = render(<LineSpot icon={icon} />)
      const svg = container.querySelector('svg')!
      expect(svg).toHaveAttribute('viewBox', '0 0 64 64')
      expect(svg).toHaveAttribute('aria-hidden', 'true')
      expect(svg).toHaveAttribute('focusable', 'false')
      expect(svg.querySelectorAll('[class*="lineTone"], [class*="lineHatch"]')).toHaveLength(1)
      expect(svg.querySelector('filter, animate, animateTransform, [data-motion]')).toBeNull()
      unmount()
    }
  })

  it('preserves static ink when a small tile changes its mineral palette', () => {
    const { container, rerender } = render(<LineSpotTile icon="web" palette="sage" />)
    const mark = container.querySelector('[data-line-spot="web"]')
    rerender(<LineSpotTile icon="web" palette="sand" />)
    expect(container.querySelector('[data-palette="sand"] [data-line-spot="web"]')).toBe(mark)
  })
})
