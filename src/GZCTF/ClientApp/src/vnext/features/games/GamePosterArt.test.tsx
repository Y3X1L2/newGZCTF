import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { GamePoster, GamePosterArt } from './GamePosterArt'

describe('GamePosterArt', () => {
  it('uses a bracket before and during a game and a score curve after it ends', () => {
    const { container } = render(
      <>
        <GamePosterArt seed={0} status="ongoing" />
        <GamePosterArt seed={1} status="upcoming" />
        <GamePosterArt seed={2} status="ended" />
      </>
    )
    const plates = [...container.querySelectorAll('[data-schematic-plate]')]
    expect(plates.map((plate) => plate.getAttribute('data-schematic-plate'))).toEqual(['bracket', 'bracket', 'scorecurve'])
    plates.forEach((plate) => expect(plate).toHaveAttribute('aria-hidden', 'true'))
    expect(new Set(plates.map((plate) => plate.querySelector('pattern')?.id)).size).toBe(3)
  })

  it('uses a real poster when supplied and recovers when the upload changes', () => {
    const { container, rerender } = render(<GamePoster seed={0} src="/one" status="ongoing" />)
    fireEvent.error(screen.getByRole('img'))
    expect(container.querySelector('[data-schematic-plate="bracket"]')).not.toBeNull()
    rerender(<GamePoster seed={0} src="/two" status="ended" />)
    expect(screen.getByRole('img')).toHaveAttribute('src', '/two')
    fireEvent.error(screen.getByRole('img'))
    expect(container.querySelector('[data-schematic-plate="scorecurve"]')).not.toBeNull()
  })
})
