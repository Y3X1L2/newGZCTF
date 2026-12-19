import type { CraftedSpotKind } from './CraftedSpot'

const durations: Record<CraftedSpotKind, number> = {
  'writing-note': 750,
  'paper-plane': 700,
  'node-cursor': 740,
  'unlock-key': 700,
  'scan-sheet': 720,
}

const draw: Keyframe[] = [{ strokeDashoffset: '1' }, { strokeDashoffset: '0' }]
const easeOut = 'cubic-bezier(.22,.61,.36,1)'

/** Every scene is drawn in its resting pose. Animations temporarily override that pose. */
export function animateCraftedScene(svg: SVGSVGElement, kind: CraftedSpotKind): Animation[] {
  const animations: Animation[] = []
  function play(part: string, frames: Keyframe[], easing = 'linear') {
    for (const item of svg.querySelectorAll<SVGElement>(`[data-motion="${part}"]`)) {
      animations.push(item.animate(frames, { duration: durations[kind], easing }))
    }
  }

  switch (kind) {
    case 'writing-note': {
      const word = svg.querySelector<SVGPathElement>('[data-motion="ink"]')!
      const length = word.getTotalLength()
      const translate = (x: number, y: number) => `translate(${x}px, ${y}px)`
      const pen: Keyframe[] = [{ offset: 0, transform: translate(18, 37.5) }]
      // Sample the actual lettering at constant arc length so even backstrokes keep the nib on the wet edge.
      for (let i = 0; i <= 48; i++) {
        const { x, y } = word.getPointAtLength((i / 48) * length)
        pen.push({ offset: 0.1 + (i / 48) * 0.76, transform: translate(x, y) })
      }
      pen.push({ offset: 1, transform: translate(40, 32) })
      play('pen', pen)
      play('ink', [
        { offset: 0, strokeDashoffset: '1' }, { offset: 0.1, strokeDashoffset: '1' },
        { offset: 0.86, strokeDashoffset: '0' }, { offset: 1, strokeDashoffset: '0' },
      ])
      break
    }
    case 'paper-plane':
      play('plane', [
        { transform: 'translate(-14px, 9px) rotate(-6deg)', transformOrigin: '32px 31px' },
        { offset: 0.6, transform: 'translate(-5px, 1.3px) rotate(-2deg)', transformOrigin: '32px 31px' },
        { transform: 'none', transformOrigin: '32px 31px' },
      ], easeOut)
      play('wake', draw, easeOut)
      break
    case 'node-cursor':
      play('cursor', [
        { transform: 'translate(9px, 9px)', transformOrigin: '23.2px 23.4px' },
        { offset: 0.33, transform: 'translate(0, 0)', transformOrigin: '23.2px 23.4px' },
        { offset: 0.45, transform: 'scale(.93)', transformOrigin: '23.2px 23.4px' },
        { offset: 0.61, transform: 'none', transformOrigin: '23.2px 23.4px' },
        { transform: 'none', transformOrigin: '23.2px 23.4px' },
      ])
      play('node', [{ opacity: 0 }, { offset: 0.45, opacity: 0 }, { opacity: 0.15 }])
      play('link', [draw[0], { ...draw[0], offset: 0.45 }, draw[1]])
      break
    case 'unlock-key':
      play('key', [
        { transform: 'translate(4.5px, -1.2px) rotate(5deg)', transformOrigin: '23px 37.3px' },
        { offset: 0.36, transform: 'translate(0, 0) rotate(3deg)', transformOrigin: '23px 37.3px' },
        { offset: 0.48, transform: 'rotate(-3deg)', transformOrigin: '23px 37.3px' },
        { offset: 0.63, transform: 'none', transformOrigin: '23px 37.3px' },
        { transform: 'none', transformOrigin: '23px 37.3px' },
      ])
      play('shackle', [
        { transform: 'translateY(3.5px)' }, { offset: 0.48, transform: 'translateY(3.5px)' },
        { offset: 0.75, transform: 'translateY(-.65px)' }, { transform: 'none' },
      ])
      break
    case 'scan-sheet':
      play('text', [{ opacity: 0 }, { offset: 0.38, opacity: 1 }, { opacity: 1 }])
      play('lens', [
        { transform: 'translate(-9px, 1px) rotate(-5deg)', transformOrigin: '37px 36px' },
        { offset: 0.48, transform: 'translate(-3px, -4px) rotate(-1deg)', transformOrigin: '37px 36px' },
        { transform: 'none', transformOrigin: '37px 36px' },
      ], 'ease-in-out')
      break
  }
  return animations
}
