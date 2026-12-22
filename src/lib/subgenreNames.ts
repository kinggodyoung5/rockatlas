/**
 * 세부장르 이름(한글·영문·별칭) → 세부장르 id (plan P6-4). 시대 태그를 이름 문자열 대신 id로 저장하게 되면서
 * 마이그레이션과 밴드 입력(Gemini JSON 등)에서 같은 규칙으로 이름을 풀기 위해 둔다. 타입만 가져와 Node에서도 쓴다.
 */
import type { TaxonomySubgenre } from '../types/taxonomy'

export const normalizeSubgenreLabel = (value: string) => value.toLocaleLowerCase().normalize('NFKC').replace(/락/g, '록').replace(/&/g, 'and').replace(/[^a-z0-9가-힣]+/g, '')

/** taxonomy에 별칭으로 넣기엔 애매한 옛 표기. 2026-12-22 마이그레이션 때 밴드별 v2 세부장르 안에서 판정했다. */
export const legacySubgenreAliases: Record<string, string> = {
  헤비메탈: 'traditional-heavy-metal',
  실험록: 'experimental-rock',
  팝: 'pop-rock',
  팝메탈: 'alternative-metal',
  모던메탈: 'alternative-metal',
  익스트림메탈: 'thrash-metal',
  록: 'alternative-rock',
}

export function createSubgenreResolver(subgenres: Pick<TaxonomySubgenre, 'id' | 'name' | 'englishName' | 'aliases'>[]) {
  const byLabel = new Map<string, string>()
  for (const subgenre of subgenres) for (const label of [subgenre.id, subgenre.name, subgenre.englishName, ...(subgenre.aliases ?? [])]) byLabel.set(normalizeSubgenreLabel(label), subgenre.id)
  const known = new Set(subgenres.map((subgenre) => subgenre.id))
  return (label: string): string | undefined => {
    const key = normalizeSubgenreLabel(label)
    const legacy = legacySubgenreAliases[key]
    return byLabel.get(key) ?? (legacy && known.has(legacy) ? legacy : undefined)
  }
}
