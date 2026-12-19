import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DataState, PosterImage } from './Primitives'
import { SchematicPlate, type SchematicKind } from './art/SchematicPlate'
import { coursePoster } from './art/coursePoster'

describe('editorial placeholders', () => {
  it('binds textbook diagrams in a fixed-width spine and preserves separate full-bleed game posters', () => {
    const diagrams: Array<[SchematicKind, string[]]> = [
      ['residues', ['S-BOX', 'P-BOX', 'P(1010) = 1001']],
      ['requests', ['GET /notes', 'Cookie: sid', '200 OK', 'session']],
      ['bytes', ['offset', 'PNG · 8 B', 'SP']],
      ['timeline', ['Ethernet', 'IPv4', 'UDP', 'Δt']],
      ['topology', ['subnet A', 'subnet B', '192.0.2.0/24']],
      ['circuit', ['fit(x)', 'y / count', 't / min']],
      ['sampling', ['sample / clk', '0xB2']],
      ['bracket', ['R1', 'R2', 'final']],
      ['scorecurve', ['pts', '200', '6 h']],
    ]
    // A recent project and its catalogue card can show the same cover together.
    const copies = [...diagrams, diagrams[0]]
    const { container } = render(<>{copies.map(([kind], i) => <SchematicPlate key={i} kind={kind} />)}</>)
    const plates = container.querySelectorAll('[data-schematic-plate]')
    expect(plates).toHaveLength(copies.length)
    const ids = new Set<string>()
    for (const [i, plate] of plates.entries()) {
      const spine = plate.querySelector('[data-book-spine]')
      if (['bracket', 'scorecurve'].includes(copies[i][0])) {
        expect(spine).toBeNull()
        expect(plate).toHaveAttribute('viewBox', '0 0 400 320')
      } else {
        expect(spine?.firstElementChild).toHaveAttribute('width', '18')
        expect(plate.querySelector('svg')).toHaveAttribute('viewBox', '0 0 400 250')
        expect(plate.querySelector('svg')).toHaveAttribute('preserveAspectRatio', 'xMidYMid slice')
      }
      expect(plate).toHaveAttribute('aria-hidden', 'true')
      for (const mark of copies[i][1]) expect(plate).toHaveTextContent(mark)
      for (const node of plate.querySelectorAll('[id]')) {
        expect(ids.has(node.id)).toBe(false)
        ids.add(node.id)
      }
      const textures = Array.from(plate.querySelectorAll('[fill]'), node => node.getAttribute('fill')!)
        .filter(fill => fill.startsWith('url(#'))
      expect(textures.length).toBeGreaterThan(0)
      for (const fill of textures) {
        const id = fill.slice(5, -1)
        expect(plate.querySelector(`pattern[id="${id}"]`)).not.toBeNull()
      }
    }
  })

  it('uses the first recognised tag, then the course title, then a stable rotation', () => {
    expect(coursePoster(['基础', '二进制逆向'], 'Web', 0)).toBe('bytes')
    expect(coursePoster(['密码学'], '逆向', 7)).toBe('residues')
    expect(coursePoster(['专题'], 'HTTP 协议观察', 7)).toBe('requests')
    expect(coursePoster(null, '日志取证', 11)).toBe('timeline')
    expect(coursePoster([], 'OSINT 入门', 0)).toBe('topology')
    expect(coursePoster([], 'AI 初步', 1)).toBe('circuit')
    expect(coursePoster(['数据素养', '图表阅读'], '数据图表的阅读方法', 2)).toBe('circuit')
    expect(coursePoster(['数字信号'], '信号与编码实验手记', 1)).toBe('sampling')
    const variants = Array.from({ length: 6 }, (_, seed) => coursePoster(null, '', seed))
    expect(new Set(variants).size).toBe(6)
    expect(coursePoster([], '选修课', 7)).toBe(variants[1])
  })

  it('retains uploaded art, falls back on error and retries a different URL', () => {
    const { container, rerender } = render(<PosterImage alt="课程封面" src="/one" tags={['取证']} />)
    fireEvent.error(screen.getByAltText('课程封面'))
    expect(container.querySelector('[data-schematic-plate="timeline"]')).not.toBeNull()
    rerender(<PosterImage alt="课程封面" src="/two" />)
    expect(screen.getByAltText('课程封面')).toHaveAttribute('src', '/two')
  })

  it('keeps state art decorative and shows loading separately', () => {
    const { container, rerender } = render(<DataState spot="unlock-key" title="登录后查看" />)
    expect(container.querySelector('[data-crafted-spot="unlock-key"]')).toHaveAttribute('aria-hidden', 'true')
    rerender(<DataState loading />)
    expect(container.querySelector('[data-crafted-spot]')).toBeNull()
    expect(screen.getByRole('status')).toBeInTheDocument()
  })
})
