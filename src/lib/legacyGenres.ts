import type { GenreTaxonomyId } from '../types/taxonomy'

/**
 * 예전 8장르 값 → 지금의 대표 장르. 카탈로그에서는 2026-12-22에 지웠고(plan P6-4),
 * 붙여 넣는 JSON·CSV가 옛 값을 보내도 받아 주려고 이 표 하나만 남긴다.
 */
export const taxonomyByLegacyGenre: Record<string, GenreTaxonomyId> = {
  'classic-rock': 'classic-roots-rock',
  'hard-rock': 'hard-glam-rock',
  'progressive-art': 'progressive-art-psychedelic',
  'punk-rock': 'punk-emo',
  'alternative-indie': 'alternative-grunge',
  'britpop-indie': 'indie-britpop-garage',
  'heavy-metal': 'traditional-power-thrash-metal',
  'extreme-metal': 'extreme-metal',
}

/** 옛 장르 필드나 없어진 'evolution' 관계가 남은 카탈로그인지. 되돌리기 기록에는 이런 것이 남아 있어 그대로 복구하면 화면이 깨진다. */
export function hasLegacyFormat(bands: ReadonlyArray<object>): boolean {
  return bands.some((value) => {
    const band = value as { eraTags?: unknown; relations?: unknown }
    const items = (list: unknown) => (Array.isArray(list) ? list : []) as Array<Record<string, unknown> | null>
    return ['primaryGenre', 'genreIds', 'subgenres'].some((field) => field in band)
      || items(band.eraTags).some((tag) => tag && ('genreIds' in tag || 'subgenres' in tag))
      || items(band.relations).some((relation) => relation?.kind === 'evolution')
  })
}
