import type { Band, Relation } from '../types/music'

/** 계보 보기(plan P7-1)의 한 칸: 연결된 밴드와 그 관계. */
export interface LineageItem {
  band: Band
  relation: Relation
}

export interface Lineage {
  /** 이 밴드가 영향을 받은 밴드 */
  roots: LineageItem[]
  /** 이 밴드에게 영향을 받은 밴드 */
  branches: LineageItem[]
  /** 같은 멤버가 거친 밴드 */
  members: LineageItem[]
}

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
  return { roots: pick('influenced-by'), branches: pick('influenced'), members: pick('member-link') }
}

export const hasLineage = (lineage: Lineage) => lineage.roots.length + lineage.branches.length + lineage.members.length > 0
