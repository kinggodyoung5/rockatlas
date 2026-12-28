import { readFile } from 'node:fs/promises'

interface TaxonomyItem { id: string; order?: number; name?: string; englishName?: string; aliases?: string[] }
interface GenreItem extends TaxonomyItem { subgenreIds: string[]; quickMoodIds: string[]; featuredBandIds?: string[]; starterBandIds?: string[]; keyAlbums?: Array<{ bandId: string; title: string; year: number }>; sources?: Array<{ url: string }> }
interface TaxonomyFile {
  schemaVersion: number
  genres: GenreItem[]
  subgenres: Array<TaxonomyItem & { exampleBandIds?: string[] }>
  moods: Array<TaxonomyItem & { groupId: string }>
  moodPresets?: Array<{ id: string; name: string; moodIds: string[]; excludeMoodIds?: string[] }>
}
interface BandTaxonomyV2 {
  primaryGenreId: string
  secondaryGenreIds: string[]
  subgenreIds: string[]
  moodScores: Record<string, number>
  reviewStatus: string
}
interface CatalogFile { bands: Array<{ id: string; taxonomyV2?: BandTaxonomyV2; tracks?: Array<{ id: string; title: string }> }> }

const source = new URL('../src/data/taxonomy.v2.json', import.meta.url)
const taxonomy = JSON.parse(await readFile(source, 'utf8')) as TaxonomyFile
const catalogSource = new URL('../src/data/catalog.json', import.meta.url)
const catalog = JSON.parse(await readFile(catalogSource, 'utf8')) as CatalogFile
const errors: string[] = []

function unique(items: TaxonomyItem[], label: string) {
  const ids = items.map((item) => item.id)
  if (new Set(ids).size !== ids.length) errors.push(`${label} ID가 중복되었습니다.`)
}

unique(taxonomy.genres, '장르')
unique(taxonomy.subgenres, '세부 장르')
unique(taxonomy.moods, '분위기')

if (taxonomy.schemaVersion !== 2) errors.push('taxonomy schemaVersion은 2여야 합니다.')
if (taxonomy.genres.length !== 13) errors.push(`상위 장르는 13개여야 합니다. 현재 ${taxonomy.genres.length}개입니다.`)
if (taxonomy.moods.length !== 24) errors.push(`분위기는 24개여야 합니다. 현재 ${taxonomy.moods.length}개입니다.`)

const genreOrders = taxonomy.genres.map((genre) => genre.order)
if (new Set(genreOrders).size !== genreOrders.length) errors.push('장르 order가 중복되었습니다.')
const moodOrders = taxonomy.moods.map((mood) => mood.order)
if (new Set(moodOrders).size !== moodOrders.length) errors.push('분위기 order가 중복되었습니다.')

const subgenreIds = new Set(taxonomy.subgenres.map((item) => item.id))
const moodIds = new Set(taxonomy.moods.map((item) => item.id))
for (const genre of taxonomy.genres) {
  for (const id of genre.subgenreIds) if (!subgenreIds.has(id)) errors.push(`${genre.id}: 존재하지 않는 세부 장르 ${id}`)
  for (const id of genre.quickMoodIds) if (!moodIds.has(id)) errors.push(`${genre.id}: 존재하지 않는 분위기 ${id}`)
}

// 장르 해설·용어 사전이 가리키는 밴드는 실제로 있어야 한다 (plan P4-5).
const knownBandIds = new Set(catalog.bands.map((band) => band.id))
for (const genre of taxonomy.genres) {
  for (const id of [...(genre.featuredBandIds ?? []), ...(genre.starterBandIds ?? []), ...(genre.keyAlbums ?? []).map((album) => album.bandId)]) if (!knownBandIds.has(id)) errors.push(`${genre.id}: 존재하지 않는 밴드 ${id}`)
  for (const source of genre.sources ?? []) if (!source.url?.startsWith('https://')) errors.push(`${genre.id}: 해설 출처는 https 주소여야 합니다.`)
}
for (const subgenre of taxonomy.subgenres) for (const id of subgenre.exampleBandIds ?? []) if (!knownBandIds.has(id)) errors.push(`${subgenre.id}: 존재하지 않는 대표 밴드 ${id}`)

const presetIds = (taxonomy.moodPresets ?? []).map((preset) => preset.id)
if (new Set(presetIds).size !== presetIds.length) errors.push('추천 조합 ID가 중복되었습니다.')
for (const preset of taxonomy.moodPresets ?? []) {
  if (!preset.name?.trim()) errors.push(`${preset.id}: 추천 조합 이름이 비었습니다.`)
  if (preset.moodIds.length < 1 || preset.moodIds.length > 3) errors.push(`${preset.id}: 추천 조합 무드는 1~3개여야 합니다.`)
  for (const id of [...preset.moodIds, ...(preset.excludeMoodIds ?? [])]) if (!moodIds.has(id)) errors.push(`${preset.id}: 존재하지 않는 분위기 ${id}`)
  for (const id of preset.excludeMoodIds ?? []) if (preset.moodIds.includes(id)) errors.push(`${preset.id}: 고른 무드를 동시에 뺄 수 없습니다 (${id})`)
}

const normalizeLabel = (value: string) => value.toLocaleLowerCase().normalize('NFKC').replace(/락/g, '록').replace(/&/g, 'and').replace(/[^a-z0-9가-힣]+/g, '')
const aliasOwners = new Map<string, string>()
const parentCount = new Map(taxonomy.subgenres.map((item) => [item.id, 0]))
for (const genre of taxonomy.genres) {
  for (const id of genre.subgenreIds) parentCount.set(id, (parentCount.get(id) ?? 0) + 1)
}
for (const subgenre of taxonomy.subgenres) {
  if (parentCount.get(subgenre.id) !== 1) errors.push(`${subgenre.id}: 상위 장르 배정은 정확히 1개여야 합니다. 현재 ${parentCount.get(subgenre.id) ?? 0}개입니다.`)
  for (const label of [subgenre.id, subgenre.name ?? '', subgenre.englishName ?? '', ...(subgenre.aliases ?? [])]) {
    const key = normalizeLabel(label)
    if (!key) continue
    const owner = aliasOwners.get(key)
    if (owner && owner !== subgenre.id) errors.push(`${subgenre.id}: 별칭 '${label}'이 ${owner}와 충돌합니다.`)
    else aliasOwners.set(key, subgenre.id)
  }
}

const groups = new Set(taxonomy.moods.map((mood) => mood.groupId))
if (groups.size !== 4) errors.push(`분위기 그룹은 4개여야 합니다. 현재 ${groups.size}개입니다.`)

const genreIds = new Set(taxonomy.genres.map((item) => item.id))
let migratedBands = 0
for (const band of catalog.bands) {
  const draft = band.taxonomyV2
  if (!draft) continue
  migratedBands += 1
  if (!genreIds.has(draft.primaryGenreId)) errors.push(`${band.id}: 잘못된 v2 대표 장르 ${draft.primaryGenreId}`)
  if (new Set(draft.secondaryGenreIds).size !== draft.secondaryGenreIds.length) errors.push(`${band.id}: v2 보조 장르 중복`)
  if (draft.secondaryGenreIds.includes(draft.primaryGenreId)) errors.push(`${band.id}: 대표 장르가 보조 장르에도 포함됨`)
  for (const id of draft.secondaryGenreIds) if (!genreIds.has(id)) errors.push(`${band.id}: 잘못된 v2 보조 장르 ${id}`)
  for (const id of draft.subgenreIds) if (!subgenreIds.has(id)) errors.push(`${band.id}: 잘못된 v2 세부 장르 ${id}`)
  for (const [id, score] of Object.entries(draft.moodScores)) {
    if (!moodIds.has(id)) errors.push(`${band.id}: 잘못된 v2 분위기 ${id}`)
    if (!Number.isInteger(score) || score < 0 || score > 5) errors.push(`${band.id}: 분위기 점수 범위 오류 ${id}=${score}`)
  }
  if (!['draft', 'reviewed'].includes(draft.reviewStatus)) errors.push(`${band.id}: 잘못된 taxonomy 검수 상태`)
}

// 세부 장르 설명(src/data/subgenreGuide.json): 용어 사전·장르 페이지에 보인다.
interface GuideEntry { description?: string; aside?: string; listen?: Array<{ bandId: string; trackId: string; title: string }>; sources?: Array<{ label?: string; url?: string }>; reviewStatus?: string }
const guide = JSON.parse(await readFile(new URL('../src/data/subgenreGuide.json', import.meta.url), 'utf8')) as { entries: Record<string, GuideEntry> }
const bandsById = new Map(catalog.bands.map((band) => [band.id, band]))
for (const [id, entry] of Object.entries(guide.entries)) {
  if (!subgenreIds.has(id)) errors.push(`세부 장르 설명: 존재하지 않는 세부 장르 ${id}`)
  if (!entry.description?.trim()) errors.push(`세부 장르 설명 ${id}: 기본 설명 누락`)
  if (!entry.sources?.length || entry.sources.some((item) => !item.url?.startsWith('https://') || !item.label)) errors.push(`세부 장르 설명 ${id}: 출처 누락·형식 오류`)
  if (!['draft', 'reviewed'].includes(entry.reviewStatus ?? '')) errors.push(`세부 장르 설명 ${id}: 잘못된 검수 상태`)
  for (const item of entry.listen ?? []) {
    const track = bandsById.get(item.bandId)?.tracks?.find((candidate) => candidate.id === item.trackId)
    if (!track) errors.push(`세부 장르 설명 ${id}: 들어 볼 곡 ${item.bandId}/${item.trackId} 없음`)
    else if (track.title !== item.title) errors.push(`세부 장르 설명 ${id}: 곡 제목 불일치 ${item.bandId}/${item.trackId} "${item.title}" ≠ "${track.title}"`)
    else if (!bandsById.get(item.bandId)?.taxonomyV2?.subgenreIds.includes(id)) errors.push(`세부 장르 설명 ${id}: 들어 볼 곡의 밴드 ${item.bandId}에 이 세부 장르 태그가 없음`)
  }
}

console.log('ROCK ATLAS taxonomy v2 검사')
console.log(`상위 장르 ${taxonomy.genres.length} · 세부 장르 ${taxonomy.subgenres.length} · 분위기 ${taxonomy.moods.length} · 그룹 ${groups.size}`)
console.log(`taxonomy v2 밴드 ${migratedBands}/${catalog.bands.length}`)
console.log(`세부 장르 설명 ${Object.keys(guide.entries).length}개`)
if (errors.length) {
  for (const error of errors) console.error(`오류: ${error}`)
  process.exitCode = 1
} else {
  console.log('taxonomy 오류 없음')
}
