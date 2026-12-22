import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import type { Band } from '../types/music'
import { decodeBandIndex, encodeBandIndex } from './bandIndexCodec'

const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8')) as { bands: Band[] }
const taxonomy = JSON.parse(readFileSync('src/data/taxonomy.v2.json', 'utf8')) as { moods: Array<{ id: string; order: number }> }
const moodOrder = [...taxonomy.moods].sort((a, b) => a.order - b.order).map((mood) => mood.id)
const published = catalog.bands.filter((band) => band.reviewStatus === 'published')
const decoded = decodeBandIndex(encodeBandIndex(published, moodOrder, { schemaVersion: 1, updatedAt: '' }))

describe('목록 인덱스 압축 (P6-1)', () => {
  it('목록 화면이 읽는 값은 원본과 같게 되살린다', () => {
    published.forEach((band, index) => {
      const back = decoded[index]
      expect(back.id).toBe(band.id)
      expect(back.taxonomyV2?.moodScores).toEqual(Object.fromEntries(Object.entries(band.taxonomyV2!.moodScores).filter(([, score]) => score)))
      expect(back.taxonomyV2?.subgenreIds).toEqual(band.taxonomyV2?.subgenreIds)
      expect(back.relations.map((relation) => [relation.targetBandId, relation.kind, relation.linkType])).toEqual(band.relations.map((relation) => [relation.targetBandId, relation.kind, relation.linkType]))
      expect(back.members.map((member) => member.name)).toEqual([...new Set(band.members.map((member) => member.name))])
      expect(back.eraTags.map((tag) => tag.era)).toEqual([...new Set(band.eraTags.map((tag) => tag.era))])
      if (band.image.originalUrl?.startsWith('https://upload.wikimedia.org/') || band.image.originalUrl?.startsWith('https://commons.wikimedia.org/')) expect(back.image.originalUrl).toBe(band.image.originalUrl)
      else expect(back.image.displayUrl).toBe(band.image.displayUrl)
    })
  })
})
