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
}

/** 영향 관계인데 설명이 비어 있으면 "이름만 언급된 영향"이다. 설명을 쓰면 개별 카드로 올라간다. */
export const isInfluenceMention = (relation: Pick<Relation, 'kind' | 'note'>) =>
  (relation.kind === 'influenced-by' || relation.kind === 'influenced') && !relation.note.trim()

/** 밴드 자신의 관계만 읽는다 — 모든 관계는 양쪽에 기록되므로(audit:relations) 반대편을 찾을 필요가 없다.
 *  "같은 장면"·"닮은 소리"는 계보에 넣지 않는다(plan 결정 3.1). 강한 관계 먼저, 같으면 결성이 이른 순. */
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
  return { roots: detailed(roots), branches: detailed(branches), otherRoots: mentioned(roots), otherBranches: mentioned(branches), members: pick('member-link') }
}

export const hasLineage = (lineage: Lineage) => lineage.roots.length + lineage.branches.length + lineage.otherRoots.length + lineage.otherBranches.length + lineage.members.length > 0
