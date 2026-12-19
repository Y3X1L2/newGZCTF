import { PosterImage } from '../../shared/Primitives'
import type { GameListStatus } from './gameCatalog'

/** 赛前与赛中沿用同一棵晋级树；结赛后用积分阶梯图表达复盘。 */
export function GamePosterArt({ seed, src, status, title }: {
  seed: number
  src?: string | null
  status: GameListStatus
  title?: string | null
}) {
  return (
    <PosterImage
      alt={`${title || '赛事'}海报`}
      plate={status === 'ended' ? 'scorecurve' : 'bracket'}
      seed={seed}
      src={src}
    />
  )
}

export { GamePosterArt as GamePoster }
