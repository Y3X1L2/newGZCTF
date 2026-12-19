type Page = 'catalog' | 'course' | 'chapter'

export function trainingPageFor(path: string) {
  const match = /^\/training(?:\/courses\/(\d+)(?:\/chapters\/(\d+))?)?\/?$/.exec(path)
  if (!match) return
  const [, course, chapter] = match
  const page: Page = chapter ? 'chapter' : course ? 'course' : 'catalog'
  return { page, course, chapter }
}

export function bookMotion(from: string, to: string) {
  const a = trainingPageFor(from)
  const b = trainingPageFor(to)
  if (!a || !b) return
  if (a.course && b.course && a.course !== b.course) return
  if (a.page === 'chapter' && b.page === 'chapter' && a.chapter !== b.chapter) {
    return { direction: 'turn', target: `[data-sheet="${b.chapter}"]` } as const
  }
  if (a.page === b.page || (a.page !== 'course' && b.page !== 'course')) return
  const chapter = a.chapter ?? b.chapter
  if (chapter) {
    return { direction: 'reading', returning: b.page === 'course', target: `[data-chapter-mark="${chapter}"]` } as const
  }
  return { direction: 'cover', returning: b.page === 'catalog', target: `[data-course-cover="${a.course ?? b.course}"]` } as const
}
