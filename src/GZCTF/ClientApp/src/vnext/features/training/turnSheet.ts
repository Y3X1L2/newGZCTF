// 用视口坐标裁切两张静态快照，长短不一的讲义都保持原字号和滚动位置。
// 两侧目录各自合成，不参与裁切。折痕和纸边共享同一条路径。
export function turnSheet(page: HTMLElement, previous: boolean, origin: DOMRect) {
  const { left, right, top, bottom, width } = page.getBoundingClientRect()
  const tilt = Math.min(48, width * .06)
  const depth = Math.min(56, width * .08)
  const edge = [right + tilt, right - width * .12, left + width * .5, left + width * .12, left - tilt]
  if (previous) edge.reverse()
  const root = document.documentElement
  // 与书签共享时长和缓动，避免改动一处后翻页和章号错拍。
  const style = getComputedStyle(root)
  const timing: KeyframeAnimationOptions = {
    duration: Number(style.getPropertyValue('--yn-book-ms')),
    easing: style.getPropertyValue('--yn-book-easing').trim(),
    fill: 'both',
  }
  const upper = previous ? 'new' : 'old'
  const leaf = root.animate(edge.map(x => ({
    clipPath: `polygon(0 0, ${x + tilt}px 0, ${x - tilt}px 100%, 0 100%)`,
  })), { ...timing, pseudoElement: `::view-transition-${upper}(root)` })
  const skew = -Math.atan(2 * tilt / window.innerHeight)
  const start = Math.min(top, origin.top)
  const end = Math.max(0, window.innerHeight - Math.max(bottom, origin.bottom))
  const scales = [0, .75, 1, .75, 0]
  const fold = edge.map((x, index) => ({
    transform: `translateX(${x - depth / 2}px) skewX(${skew}rad) scaleX(${scales[index]})`,
    width: `${depth}px`,
    clipPath: `inset(max(var(--yn-context-height), ${start}px) 0 ${end}px)`,
  }))

  // 部分浏览器无法合成折痕。即使只创建了第一层动画，也要释放根节点上的裁切。
  try {
    const crease = root.animate(fold, { ...timing, pseudoElement: '::view-transition-group(yn-fold)' })
    return () => {
      leaf.cancel()
      crease.cancel()
    }
  } catch (error) {
    leaf.cancel()
    throw error
  }
}
