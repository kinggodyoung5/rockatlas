import publicCatalog from './generated/public-band-index.json' with { type: 'json' }
import type { Band } from '../types/music'
import { decodeBandIndex, type CompactBandIndex } from '../lib/bandIndexCodec'

// 인덱스는 압축 형식으로 번들에 들어가고, 여기서 목록 화면용 Band로 되살린다 (plan P6-1).
const compactIndex = publicCatalog as unknown as CompactBandIndex
export const publicCatalogFile = { schemaVersion: compactIndex.schemaVersion, updatedAt: compactIndex.updatedAt }
export const publicBands: Band[] = decodeBandIndex(compactIndex)
export const publicBandById = Object.fromEntries(publicBands.map((band) => [band.id, band])) as Record<string, Band>

const detailCache = new Map<string, Promise<Band>>()

export function loadPublicBand(id: string) {
  const cached = detailCache.get(id)
  if (cached) return cached
  const request = fetch(`./data/bands/${encodeURIComponent(id)}.json`)
    .then(async (response) => {
      if (!response.ok) throw new Error(`밴드 상세 정보를 불러오지 못했습니다. (${response.status})`)
      return response.json() as Promise<Band>
    })
    .catch((error) => {
      detailCache.delete(id)
      throw error
    })
  detailCache.set(id, request)
  return request
}
