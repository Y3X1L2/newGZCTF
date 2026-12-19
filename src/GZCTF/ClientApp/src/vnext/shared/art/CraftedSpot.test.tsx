import { act, fireEvent, render } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CraftedSpot, type CraftedSpotKind } from './CraftedSpot'

const initialUrl = window.location.href

afterEach(() => {
  window.history.replaceState(null, '', initialUrl)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(SVGElement.prototype, 'animate')
})

function browserMotion(path: string) {
  window.history.replaceState(null, '', path)
  const callbacks = new Map<Element, (visible: boolean) => void>()
  vi.stubGlobal('IntersectionObserver', class {
    constructor(private readonly notify: (entries: Partial<IntersectionObserverEntry>[]) => void) {}
    private target?: Element
    observe(target: Element) {
      this.target = target
      callbacks.set(target, (visible) => this.notify([{
        isIntersecting: visible,
        intersectionRect: new DOMRect(0, 0, visible ? 56 : 0, visible ? 56 : 0),
      }]))
    }
    disconnect() { if (this.target) callbacks.delete(this.target) }
  })
  const animate = vi.fn(() => ({ cancel: vi.fn() }))
  Object.defineProperty(SVGElement.prototype, 'animate', { configurable: true, value: animate })
  const intersect = (svg: Element, visible = true) => act(() => callbacks.get(svg)?.(visible))
  return { animate, intersect }
}

describe('CraftedSpot', () => {
  it('renders five completed, non-scaling sketches with a single wash and normalized drawing paths', () => {
    const kinds: CraftedSpotKind[] = ['writing-note', 'paper-plane', 'node-cursor', 'unlock-key', 'scan-sheet']
    for (const kind of kinds) {
      const { container, unmount } = render(<CraftedSpot kind={kind} />)
      const svg = container.querySelector('svg')!
      expect(svg).toHaveAttribute('aria-hidden', 'true')
      expect(svg.querySelectorAll('[class*="tone"]')).toHaveLength(1)
      for (const shape of svg.querySelectorAll('path, circle')) {
        if (shape.closest('mask')) expect(shape).not.toHaveAttribute('vector-effect')
        else expect(shape).toHaveAttribute('vector-effect', 'non-scaling-stroke')
      }
      for (const path of svg.querySelectorAll('[stroke-dasharray]')) {
        expect(path).toHaveAttribute('pathLength', '1')
      }
      unmount()
    }
  })

  it('plays once per pathname and kind across hover, focus, duplicate panels, filters and return visits', () => {
    const { animate, intersect } = browserMotion('/practice')
    const panel = (
      <StrictMode>
        <CraftedSpot kind="scan-sheet" /><CraftedSpot kind="scan-sheet" /><button>筛选</button>
      </StrictMode>
    )
    const first = render(panel)
    const [hidden, shown] = first.container.querySelectorAll('svg')
    intersect(hidden, false)
    expect(animate).not.toHaveBeenCalled()
    intersect(shown)
    intersect(hidden)
    fireEvent.pointerLeave(shown)
    fireEvent.pointerEnter(shown)
    fireEvent.focusIn(first.getByRole('button'))
    expect(animate).toHaveBeenCalledTimes(2)
    first.unmount()

    window.history.replaceState(null, '', '/practice?q=tag#grid')
    const filtered = render(<CraftedSpot kind="scan-sheet" />)
    intersect(filtered.container.querySelector('svg')!)
    expect(animate).toHaveBeenCalledTimes(2)

    filtered.rerender(<CraftedSpot kind="unlock-key" />)
    intersect(filtered.container.querySelector('svg')!)
    expect(animate).toHaveBeenCalledTimes(4)
    window.history.replaceState(null, '', '/posts')
    filtered.rerender(<CraftedSpot kind="scan-sheet" />)
    intersect(filtered.container.querySelector('svg')!)
    expect(animate).toHaveBeenCalledTimes(6)
    window.history.replaceState(null, '', '/practice')
    filtered.rerender(<CraftedSpot kind="scan-sheet" />)
    intersect(filtered.container.querySelector('svg')!)
    expect(animate).toHaveBeenCalledTimes(6)
  })

  it('waits for viewport and tab visibility without consuming an unseen key', () => {
    const { animate, intersect } = browserMotion('/teams')
    const tab = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    const hidden = render(<CraftedSpot kind="paper-plane" />)
    intersect(hidden.container.querySelector('svg')!, false)
    hidden.unmount()
    const page = render(<CraftedSpot kind="paper-plane" />)
    const svg = page.container.querySelector('svg')!
    intersect(svg)
    expect(animate).not.toHaveBeenCalled()
    tab.mockReturnValue(false)
    fireEvent(document, new Event('visibilitychange'))
    expect(animate).toHaveBeenCalledTimes(2)
    fireEvent(document, new Event('visibilitychange'))
    expect(animate).toHaveBeenCalledTimes(2)
  })

  it('shows the resting pose with reduced motion and cancels if the preference changes mid-scene', () => {
    const { animate, intersect } = browserMotion('/reduce')
    const media = Object.assign(new EventTarget(), { matches: true })
    vi.spyOn(window, 'matchMedia').mockReturnValue(media as MediaQueryList & EventTarget)
    const reduced = render(<CraftedSpot kind="paper-plane" />)
    intersect(reduced.container.querySelector('svg')!)
    expect(animate).not.toHaveBeenCalled()
    reduced.unmount()
    media.matches = false
    const normal = render(<CraftedSpot kind="paper-plane" />)
    intersect(normal.container.querySelector('svg')!)
    expect(animate).toHaveBeenCalledTimes(2)
    media.matches = true
    media.dispatchEvent(new Event('change'))
    expect(animate.mock.results.every(result => result.value.cancel.mock.calls.length === 1)).toBe(true)
  })
})
