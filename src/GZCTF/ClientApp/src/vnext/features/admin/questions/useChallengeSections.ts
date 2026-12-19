import type { ChallengeType } from '@Api'
import { useAdminSection } from '../shared/AdminSections'
import { challengeSections, type ChallengeSection } from './challengeModel'
import { isContainerChallenge } from './challengeOptions'

export function useChallengeSections(scope: 'game' | 'exercise', type?: ChallengeType) {
  const sections = challengeSections.filter(({ id }) => {
    if (id === 'scoring') return scope === 'game'
    if (id === 'environment') return isContainerChallenge(type)
    return true
  })
  const { section, select } = useAdminSection(sections, 'basic', 'section')
  function selectSection(next: ChallengeSection) {
    select(next === 'basic' ? null : next)
    if (scope === 'exercise') window.scrollTo({ top: 0 })
  }
  return { sections, section, selectSection }
}
