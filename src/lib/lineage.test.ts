import { describe, expect, it } from 'vitest'
import { publicBandById } from '../data/publicBands'
import { readFileSync } from 'node:fs'
import { buildLineage, hasLineage } from './lineage'
import type { Band } from '../types/music'

const detail = (id: string) => JSON.parse(readFileSync(`src/data/catalog.json`, 'utf8')).bands.find((band: Band) => band.id === id) as Band

describe('계보 (plan P7-1)', () => {
  it('Metallica: 영향을 준 밴드 왼쪽, 영향을 받은 밴드 오른쪽, Megadeth는 Dave Mustaine 멤버 연결', () => {
    const lineage = buildLineage(detail('metallica'), publicBandById)
    const roots = lineage.roots.map((item) => item.band.id)
    const branches = lineage.branches.map((item) => item.band.id)
    expect(roots).toEqual(expect.arrayContaining(['black-sabbath', 'iron-maiden']))
    expect(branches).toEqual(expect.arrayContaining(['trivium', 'avenged-sevenfold']))
    const megadeth = lineage.members.find((item) => item.band.id === 'megadeth')
    expect(megadeth?.relation.people).toContain('Dave Mustaine')
    // 같은 장면·닮은 소리로만 이어진 밴드는 계보에 넣지 않는다
    const relations = detail('metallica').relations
    const lineageIds = new Set(relations.filter((relation) => ['influenced-by', 'influenced', 'member-link'].includes(relation.kind)).map((relation) => relation.targetBandId))
    const otherOnly = relations.map((relation) => relation.targetBandId).filter((id) => !lineageIds.has(id))
    expect(otherOnly.length).toBeGreaterThan(0)
    for (const id of otherOnly) expect([...roots, ...branches]).not.toContain(id)
  })

  it('강한 관계가 먼저 온다', () => {
    const { roots } = buildLineage(detail('metallica'), publicBandById)
    for (let index = 1; index < roots.length; index++) expect(roots[index - 1].relation.strength).toBeGreaterThanOrEqual(roots[index].relation.strength)
  })

  it('영향·멤버 관계가 없으면 계보가 없다', () => {
    const band = { ...detail('metallica'), relations: detail('metallica').relations.filter((relation) => relation.kind === 'shared-scene') }
    expect(hasLineage(buildLineage(band, publicBandById))).toBe(false)
  })
})
