import { describe, expect, it } from 'vitest'
import { publicBandById } from '../data/publicBands'
import { readFileSync } from 'node:fs'
import { buildLineage, hasLineage, shownBandIds } from './lineage'
import type { Band } from '../types/music'

const detail = (id: string) => JSON.parse(readFileSync(`src/data/catalog.json`, 'utf8')).bands.find((band: Band) => band.id === id) as Band

describe('계보 (plan P7-1)', () => {
  it('Metallica: 영향을 준 밴드 왼쪽, 영향을 받은 밴드 오른쪽, Megadeth는 Dave Mustaine 멤버 연결', () => {
    const lineage = buildLineage(detail('metallica'), publicBandById)
    const roots = [...lineage.roots, ...lineage.otherRoots].map((item) => item.band.id)
    const branches = [...lineage.branches, ...lineage.otherBranches].map((item) => item.band.id)
    expect(roots).toEqual(expect.arrayContaining(['black-sabbath', 'iron-maiden']))
    expect(branches).toEqual(expect.arrayContaining(['trivium', 'avenged-sevenfold']))
    const megadeth = lineage.members.find((item) => item.band.id === 'megadeth')
    expect(megadeth?.relation.people).toContain('Dave Mustaine')
    // 함께 활동·닮은 소리로만 이어진 밴드는 영향 칸에 섞이지 않고 아래 칸에 나온다
    const relations = detail('metallica').relations
    const lineageIds = new Set(relations.filter((relation) => ['influenced-by', 'influenced', 'member-link'].includes(relation.kind)).map((relation) => relation.targetBandId))
    const otherOnly = relations.map((relation) => relation.targetBandId).filter((id) => !lineageIds.has(id))
    expect(otherOnly.length).toBeGreaterThan(0)
    for (const id of otherOnly) expect([...roots, ...branches]).not.toContain(id)
    expect([...lineage.scene, ...lineage.alike].map((item) => item.band.id)).toEqual(expect.arrayContaining(otherOnly))
  })

  it('기록된 관계는 종류와 상관없이 모두 계보 화면에 나온다', () => {
    const bands = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')).bands as Band[]
    const hidden = bands.flatMap((band) => {
      const shown = shownBandIds(buildLineage(band, publicBandById))
      return band.relations.filter((relation) => publicBandById[relation.targetBandId] && !shown.has(relation.targetBandId)).map((relation) => `${band.id}>${relation.targetBandId}`)
    })
    expect(hidden).toEqual([])
  })

  it('강한 관계가 먼저 온다', () => {
    const { roots } = buildLineage(detail('metallica'), publicBandById)
    for (let index = 1; index < roots.length; index++) expect(roots[index - 1].relation.strength).toBeGreaterThanOrEqual(roots[index].relation.strength)
  })

  it('설명이 없는 영향 관계는 카드가 아니라 이름 목록으로 간다', () => {
    const band = detail('metallica')
    const lineage = buildLineage(band, publicBandById)
    for (const item of [...lineage.roots, ...lineage.branches]) expect(item.relation.note.trim()).not.toBe('')
    for (const item of [...lineage.otherRoots, ...lineage.otherBranches]) expect(item.relation.note.trim()).toBe('')
    const first = lineage.roots[0].band.id
    const blanked = { ...band, relations: band.relations.map((relation) => relation.targetBandId === first && relation.kind === 'influenced-by' ? { ...relation, note: '' } : relation) }
    const next = buildLineage(blanked, publicBandById)
    expect(next.roots.map((item) => item.band.id)).not.toContain(first)
    expect(next.otherRoots.map((item) => item.band.id)).toContain(first)
  })

  it('이름만 언급된 관계만 있어도 계보가 보인다', () => {
    const band = { ...detail('metallica'), relations: [{ targetBandId: 'slayer', kind: 'influenced' as const, strength: 1 as const, note: '', reviewStatus: 'reviewed' as const }] }
    expect(hasLineage(buildLineage(band, publicBandById))).toBe(true)
  })

  it('영향·멤버 관계가 없으면 계보가 없다', () => {
    const band = { ...detail('metallica'), relations: detail('metallica').relations.filter((relation) => relation.kind === 'shared-scene') }
    expect(hasLineage(buildLineage(band, publicBandById))).toBe(false)
  })
})
