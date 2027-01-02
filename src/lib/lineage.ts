import type { Band, Relation } from '../types/music'

/** 계보 보기(plan P7-1)의 한 칸: 연결된 밴드와 그 관계. */
export interface LineageItem {
  band: Band
  relation: Relation
}

export interface Lineage {
  /** 이 밴드가 영향을 받은 밴드 — 무엇을 어떻게 받았는지 설명이 있는 것 */
  roots: LineageItem[]
  /** 이 밴드에게 영향을 받은 밴드 — 설명이 있는 것 */
  branches: LineageItem[]
  /** 인터뷰·목록에서 이름만 언급된 영향 관계. 이름만 모아 보여 준다("그 밖에 영향을 준 밴드"). */
  otherRoots: LineageItem[]
  otherBranches: LineageItem[]
  /** 같은 멤버가 거친 밴드 */
  members: LineageItem[]
  /** 투어·제작·같은 시기 활동으로 이어진 밴드 */
  scene: LineageItem[]
  /** 소리가 닮았다고 비교되는 밴드 */
  alike: LineageItem[]
}

/** 영향 관계인데 설명이 비어 있으면 "이름만 언급된 영향"이다. 설명을 쓰면 개별 카드로 올라간다. */
export const isInfluenceMention = (relation: Pick<Relation, 'kind' | 'note'>) =>
  (relation.kind === 'influenced-by' || relation.kind === 'influenced') && !relation.note.trim()

/** 밴드 자신의 관계만 읽는다 — 모든 관계는 양쪽에 기록되므로(audit:relations) 반대편을 찾을 필요가 없다.
 *  기록된 관계는 하나도 빠뜨리지 않는다. 예전에는 "같은 장면"·"닮은 소리"를 숨겨서(plan 결정 3.1) 소개글에 나온 밴드가
 *  화면에 없는 일이 생겼다. 영향이 아니므로 좌우 선에는 넣지 않고 아래에 따로 둔다. 강한 관계 먼저, 같으면 결성이 이른 순. */
export function buildLineage(band: Band, bandById: Record<string, Band | undefined>): Lineage {
  const pick = (kind: Relation['kind']) => {
    const seen = new Set<string>()
    return band.relations
      .filter((relation) => relation.kind === kind && relation.targetBandId !== band.id)
      .flatMap((relation) => {
        const target = bandById[relation.targetBandId]
        if (!target || seen.has(target.id)) return []
        seen.add(target.id)
        return [{ band: target, relation }]
      })
      .sort((left, right) => right.relation.strength - left.relation.strength || left.band.formed - right.band.formed || left.band.name.localeCompare(right.band.name))
  }
  const detailed = (items: LineageItem[]) => items.filter((item) => !isInfluenceMention(item.relation))
  const mentioned = (items: LineageItem[]) => items.filter((item) => isInfluenceMention(item.relation))
  const roots = pick('influenced-by')
  const branches = pick('influenced')
  return { roots: detailed(roots), branches: detailed(branches), otherRoots: mentioned(roots), otherBranches: mentioned(branches), members: pick('member-link'), scene: pick('shared-scene'), alike: pick('sounds-like') }
}

/** 계보 화면에 실제로 나오는 밴드의 id. 점검(audit:quality)은 데이터가 아니라 이것을 기준으로 본다. */
export const shownBandIds = (lineage: Lineage) => new Set(Object.values(lineage).flatMap((items: LineageItem[]) => items.map((item) => item.band.id)))

export const hasLineage = (lineage: Lineage) => lineage.roots.length + lineage.branches.length + lineage.otherRoots.length + lineage.otherBranches.length + lineage.members.length > 0
