import { render } from '@testing-library/react'
import { expect, it } from 'vitest'
import { LineStamp } from './LineStamp'

it('uses the same subject ink at both sizes, with a neutral fallback for an unknown category', () => {
  const { container, rerender } = render(<LineStamp category=" PPC " />)
  const stamp = container.querySelector('[data-line-stamp]')!
  expect(stamp).toHaveAttribute('data-line-stamp', 'md')
  expect(stamp).toHaveAttribute('aria-hidden', 'true')
  expect(stamp.querySelector('[data-palette=sky] [data-line-spot=ppc]')).toBeInTheDocument()
  rerender(<LineStamp category="ppc" size="sm" />)
  expect(stamp).toHaveAttribute('data-line-stamp', 'sm')
  expect(stamp.querySelector('[data-line-spot=ppc]')).toBeInTheDocument()
  rerender(<LineStamp category="legacy" />)
  expect(stamp.querySelector('[data-palette=sand] [data-line-spot=misc]')).toBeInTheDocument()
})
