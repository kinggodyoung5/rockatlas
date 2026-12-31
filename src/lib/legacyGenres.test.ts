import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { taxonomyGenres } from '../data/taxonomy'
import { hasLegacyFormat, taxonomyByLegacyGenre } from './legacyGenres'

describe('옛 장르 체계', () => {
  it('옛 장르 값은 모두 지금 있는 장르로 바뀐다', () => {
    const ids = new Set<string>(taxonomyGenres.map((genre) => genre.id))
    expect(Object.values(taxonomyByLegacyGenre).filter((id) => !ids.has(id))).toEqual([])
  })

  it('옛 형식을 알아보고, 지금 카탈로그는 통과시킨다', () => {
    expect(hasLegacyFormat([{ id: 'a', primaryGenre: 'hard-rock' }])).toBe(true)
    expect(hasLegacyFormat([{ id: 'a', eraTags: [{ era: '1980s', genreIds: [] }] }])).toBe(true)
    expect(hasLegacyFormat([{ id: 'a', relations: [{ kind: 'evolution' }] }])).toBe(true)
    expect(hasLegacyFormat(JSON.parse(readFileSync('src/data/catalog.json', 'utf8')).bands)).toBe(false)
  })
})
