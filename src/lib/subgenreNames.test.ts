import { describe, expect, it } from 'vitest'
import { taxonomySubgenres } from '../data/taxonomy'
import { createSubgenreResolver } from './subgenreNames'
import { eraTagsToText, parseEraTags } from './studioBandUtils'
import { publicBands } from '../data/publicBands'
import { readFileSync } from 'node:fs'

const resolve = createSubgenreResolver(taxonomySubgenres)

describe('세부장르 이름 → id (P6-4)', () => {
  it('한글·영문·별칭·띄어쓰기·"락" 표기를 같은 id로', () => {
    expect(resolve('스래시 메탈')).toBe('thrash-metal')
    expect(resolve('Thrash Metal')).toBe('thrash-metal')
    expect(resolve('하드락')).toBe('hard-rock')
    expect(resolve('헤비메탈')).toBe('traditional-heavy-metal')
    expect(resolve('없는 장르')).toBeUndefined()
  })

  it('Studio 시대별 분류: 이름을 id로 풀고, 모르는 이름은 따로 돌려준다', () => {
    const { tags, unresolved } = parseEraTags('1980s | 스래시 메탈, Speed Metal, 없는 장르 | 초기\n1990s | 헤비메탈\n2050s | 록', resolve)
    expect(tags).toEqual([{ era: '1980s', subgenreIds: ['thrash-metal', 'speed-metal'], note: '초기' }, { era: '1990s', subgenreIds: ['traditional-heavy-metal'] }])
    expect(unresolved).toEqual(['없는 장르'])
    expect(eraTagsToText(tags, (id) => taxonomySubgenres.find((item) => item.id === id)?.name ?? id)).toContain('1980s | 스래시 메탈, 스피드 메탈 | 초기')
  })

  it('카탈로그에는 구 장르 필드가 없고, 시대 태그는 실제 세부장르 id만 쓴다', () => {
    const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')) as { bands: Array<Record<string, any>> }
    const ids = new Set(taxonomySubgenres.map((item) => item.id))
    for (const band of catalog.bands) {
      expect(['primaryGenre', 'genreIds', 'subgenres'].filter((field) => field in band), band.id).toEqual([])
      for (const tag of band.eraTags) for (const id of tag.subgenreIds) expect(ids.has(id), `${band.id}/${tag.era}/${id}`).toBe(true)
    }
    expect(publicBands.every((band) => band.taxonomyV2.primaryGenreId)).toBe(true)
  })
})
