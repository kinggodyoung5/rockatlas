import type { Band, PendingRelation, Relation, RelationKind } from '../types/music'

export const inverseRelationKind = (kind: RelationKind): RelationKind =>
  kind === 'influenced-by' ? 'influenced' : kind === 'influenced' ? 'influenced-by' : kind

/** Placeholder notes an operator never actually wrote — reusing these on the mirrored side would just
 *  copy an empty sentence, so those fall back to a generic "auto-connected" note instead. */
const blankNotePlaceholders = new Set(['', '연결 이유를 입력하세요.', '외부 조사에서 제안된 관계 · 근거 확인 필요'])

/** The source band's own note usually explains the connection in a way that reads fine from either side
 *  ("두 밴드 모두 씬을 이끌었다" doesn't need a subject swap), so the mirror reuses it verbatim with a
 *  short attribution tag instead of a content-free "자동 생성" placeholder. Only falls back to the
 *  generic note when the source side never wrote a real reason. */
function mirroredNote(sourceNote: string, sourceBandName: string, kind: RelationKind): string {
  // 설명을 일부러 비운 영향 관계는 "이름만 언급된 밴드"이므로 반대쪽도 비워 둔다.
  if (!sourceNote.trim() && (kind === 'influenced-by' || kind === 'influenced')) return ''
  // The note is public text, so it must not carry an editing hint; the mirroredFrom field already marks
  // this side as auto-created for Studio.
  if (blankNotePlaceholders.has(sourceNote.trim())) return `${sourceBandName}와(과) 연결된 밴드다. (설명 보완 필요)`
  return sourceNote.trim()
}

export function resolvePendingRelations(bandsList: Band[], pendingList: PendingRelation[]) {
  let bands = bandsList
  const remaining: PendingRelation[] = []
  let resolvedCount = 0

  for (const pending of pendingList) {
    const source = bands.find((band) => band.id === pending.sourceBandId)
    const target = bands.find((band) => band.id === pending.targetBandId)
    if (!source || !target || pending.sourceBandId === pending.targetBandId) {
      remaining.push(pending)
      continue
    }

    if (!source.relations.some((relation) => relation.targetBandId === pending.targetBandId && relation.kind === pending.kind)) {
      const forward: Relation = {
        targetBandId: pending.targetBandId,
        kind: pending.kind,
        ...(pending.kind === 'member-link' ? { people: pending.people, linkType: pending.linkType } : {}),
        strength: pending.strength,
        note: pending.note,
        reviewStatus: 'draft',
      }
      bands = bands.map((band) => band.id === source.id ? { ...band, relations: [...band.relations, forward] } : band)
    }

    if (!target.relations.some((relation) => relation.targetBandId === pending.sourceBandId && relation.kind === inverseRelationKind(pending.kind))) {
      const mirrored: Relation = {
        targetBandId: pending.sourceBandId,
        kind: inverseRelationKind(pending.kind),
        ...(pending.kind === 'member-link' ? { people: pending.people, linkType: pending.linkType } : {}),
        strength: pending.strength,
        note: mirroredNote(pending.note, pending.sourceBandName, pending.kind),
        reviewStatus: 'draft',
        mirroredFrom: pending.sourceBandId,
      }
      bands = bands.map((band) => band.id === target.id ? { ...band, relations: [...band.relations, mirrored] } : band)
    }
    resolvedCount += 1
  }

  return { bands, remaining, resolvedCount }
}

/** A pair may hold several relations of different kinds (e.g. a member link and an influence), so every
 *  lookup on the other side matches the inverse kind too — never just the band id. */
export function syncMirroredRelation(
  bandsList: Band[],
  ownBandId: string,
  ownBandName: string,
  previous: Relation | undefined,
  next: Relation | undefined,
) {
  let bands = bandsList
  let changed = false

  if (previous) {
    const oldTarget = bands.find((band) => band.id === previous.targetBandId)
    if (oldTarget) {
      const filtered = oldTarget.relations.filter((relation) => !(relation.targetBandId === ownBandId && relation.mirroredFrom === ownBandId && relation.kind === inverseRelationKind(previous.kind)))
      if (filtered.length !== oldTarget.relations.length) {
        bands = bands.map((band) => band.id === oldTarget.id ? { ...band, relations: filtered } : band)
        changed = true
      }
    }
  }

  if (next && next.targetBandId !== ownBandId) {
    const newTarget = bands.find((band) => band.id === next.targetBandId)
    const nextKind = inverseRelationKind(next.kind)
    const covered = newTarget?.relations.some((relation) => relation.targetBandId === ownBandId && relation.kind === nextKind)
    // Changing the kind of an existing relation changes the same fact on the other side: convert the
    // hand-written counterpart instead of leaving it behind with the old kind.
    const counterpart = previous && previous.targetBandId === next.targetBandId && previous.kind !== next.kind
      ? newTarget?.relations.find((relation) => relation.targetBandId === ownBandId && relation.kind === inverseRelationKind(previous.kind))
      : undefined
    if (newTarget && !covered && counterpart) {
      const converted: Relation = { ...counterpart, kind: nextKind, reviewStatus: 'draft' }
      delete converted.people
      delete converted.linkType
      if (next.kind === 'member-link') Object.assign(converted, { people: next.people, linkType: next.linkType })
      bands = bands.map((band) => band.id === newTarget.id ? { ...band, relations: band.relations.map((relation) => relation === counterpart ? converted : relation) } : band)
      changed = true
    } else if (newTarget && !covered) {
      const mirrored: Relation = {
        targetBandId: ownBandId,
        kind: nextKind,
        strength: next.strength,
        note: mirroredNote(next.note, ownBandName, next.kind),
        // A member link is the same fact from both sides: copy who connects the bands and how.
        ...(next.kind === 'member-link' ? { people: next.people, linkType: next.linkType } : {}),
        reviewStatus: 'draft',
        mirroredFrom: ownBandId,
      }
      bands = bands.map((band) => band.id === newTarget.id ? { ...band, relations: [...band.relations, mirrored] } : band)
      changed = true
    }
  }

  return { bands, changed }
}
