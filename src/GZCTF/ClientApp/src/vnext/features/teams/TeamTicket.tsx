import { ArrowUpRight, ChevronDown, Flag } from 'lucide-react'
import { useId, useState } from 'react'
import { Link } from 'react-router'
import { PosterImage } from '../../shared'
import { PodiumCrest } from '../../shared/art/FieldMarks'
import { localDateKey } from '../../shared/dates'
import { formatGameTime, gameSerial } from '../games/gameCatalog'
import styles from './TeamTicket.module.css'
import type { TeamMatch } from './teamStatistics'

export function TeamTicket({ match }: { match: TeamMatch }) {
  const { game, rank, ended, records, score, solved, firsts, division, categories } = match
  const [open, setOpen] = useState(false)
  const id = useId()
  const directions = categories.map(([category, count]) => category + ' ' + count).join(' · ')
  const podium = ended && (rank === 1 || rank === 2 || rank === 3) ? rank : null
  const standing = rank > 0 ? (ended ? '总排名第 ' : '暂列第 ') + rank + ' 名' : '暂无排名'
  const name = game.title || '赛事 #' + game.id
  return (
    <article className={styles.ticket} aria-label={name}>
      <div className={styles.paper}>
        <div className={styles.seal}>
          <PosterImage
            src={game.poster}
            alt=""
            fallback={
              podium ? (
                <PodiumCrest rank={podium} className={styles.crest} />
              ) : (
                <Flag aria-hidden className={styles.flag} strokeWidth={1} />
              )
            }
          />
        </div>
        <div className={styles.copy}>
          <div className={styles.date}>
            {localDateKey(new Date(game.start)).replaceAll('-', '.')}
            {division && ' · ' + division}
            {!ended && ' · 进行中'}
          </div>
          <h3 className={styles.title}>{name}</h3>
          <div className={styles.rank}>{standing}</div>
          <div className={styles.actions}>
            {records.length > 0 && (
              <button
                type="button"
                className={styles.action}
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen(!open)}
              >
                解题记录 <ChevronDown className={styles.chevron} size={15} aria-hidden />
              </button>
            )}
            <Link className={styles.action} to={`/games/${game.id}/scoreboard`}>
              积分榜 <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
        <div className={styles.stub}>
          <div>
            <strong className={styles.score}>{score.toLocaleString('zh-CN')}</strong> 分
          </div>
          <span>
            解出 {solved} 题 · {firsts} 次一血
          </span>
          <span className={styles.serial}>{gameSerial(game.id)}</span>
        </div>
      </div>
      <div id={id} className={styles.fold} data-open={open} aria-hidden={!open} inert={!open}>
        <div className={styles.clip}>
          {directions && <div className={styles.categories}>{directions}</div>}
          <ol className={styles.log} aria-label="解题记录">
            {records.map(({ id, flagId, userName, score, title, time, category, part, first }) => (
              <li key={id + '-' + flagId} className={styles.row}>
                <span className={styles.date}>{time > 0 ? formatGameTime(time) : '—'}</span>
                <span>{userName || '本队'}</span>
                <span>
                  {title}
                  {part && ' · ' + part} {first && <span className={styles.first}>一血</span>}
                </span>
                <span className={styles.date}>{category}</span>
                <span className={styles.points}>
                  {score > 0 && '+'}
                  {score}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </article>
  )
}
