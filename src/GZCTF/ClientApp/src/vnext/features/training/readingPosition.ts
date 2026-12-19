export interface ReadingPosition {
  chapterId: number
  visitedAt: number
}

function positionKey(accountId: string, courseId: number) {
  return `yinyu.training.reading-position:${encodeURIComponent(accountId)}:${courseId}`
}

export function readPosition(accountId: string | undefined, courseId: number | undefined): ReadingPosition | null {
  if (!accountId || !courseId) return null
  try {
    const raw = window.localStorage.getItem(positionKey(accountId, courseId))
    if (!raw) return null
    const item = JSON.parse(raw) as ReadingPosition | null
    if (
      !item ||
      !Number.isSafeInteger(item.chapterId) ||
      item.chapterId <= 0 ||
      !Number.isSafeInteger(item.visitedAt) ||
      item.visitedAt <= 0
    )
      return null
    return { chapterId: item.chapterId, visitedAt: item.visitedAt }
  } catch {
    return null
  }
}

export function rememberPosition(accountId: string, courseId: number, chapterId: number) {
  try {
    window.localStorage.setItem(positionKey(accountId, courseId), JSON.stringify({ chapterId, visitedAt: Date.now() }))
  } catch {
    // Reading remains available in browsers that disable local storage.
  }
}
