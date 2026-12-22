import { describe, expect, it } from 'vitest'
import type { RelationKind } from '../types/music'
import { isMusicalRelation, relationEvidence, relationGroups, relationLabels } from './relationLabels'

describe('관계 표시 규칙', () => {
  it('모든 관계 종류는 이름이 있고, 정확히 한 묶음에 들어간다', () => {
    const kinds = Object.keys(relationLabels) as RelationKind[]
    for (const kind of kinds) expect(relationGroups.filter((group) => (group.kinds as readonly string[]).includes(kind)), kind).toHaveLength(1)
  })
  it('멤버 연결만 음악적 관계가 아니다', () => {
    expect((Object.keys(relationLabels) as RelationKind[]).filter((kind) => !isMusicalRelation({ kind }))).toEqual(['member-link'])
  })
  it('출처 URL이 있어야 "출처 확인"으로 센다', () => {
    expect(relationEvidence({ source: { label: 'x', url: 'https://en.wikipedia.org/wiki/X', publisher: 'Wikipedia' } })).toBe('sourced')
    expect(relationEvidence({ source: { label: 'x', url: '', publisher: 'Editorial' } })).toBe('editorial')
    expect(relationEvidence({})).toBe('editorial')
  })
})
