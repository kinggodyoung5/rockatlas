import { mkdir, readFile, readdir, rm, unlink, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { buildSearchIndex } from '../src/lib/searchIndex.ts'
import { encodeBandIndex } from '../src/lib/bandIndexCodec.ts'
import { bandPageHtml, genrePageHtml, robotsTxt, sitemapXml, type SiteConfig } from './lib/staticPages.ts'

type JsonRecord = Record<string, any>
type Catalog = { schemaVersion: number; updatedAt: string; bands: JsonRecord[] }

const root = resolve('.')
const catalogPath = resolve(root, 'src/data/catalog.json')
const generatedDir = resolve(root, 'src/data/generated')
const detailDir = resolve(root, 'public/data/bands')
const shareDir = resolve(root, 'public/bands')
const genreDir = resolve(root, 'public/genres')
// 사이트 공개 주소는 site.config.json 한 곳에서 (plan P6-2). index.html도 같은 값을 쓴다(vite.config.ts).
const siteConfig = JSON.parse(await readFile(resolve(root, 'site.config.json'), 'utf8')) as SiteConfig

async function removeStaleJson(directory: string, allowedNames: Set<string>) {
  await mkdir(directory, { recursive: true })
  for (const name of await readdir(directory)) {
    if (name.endsWith('.json') && !allowedNames.has(name)) await unlink(resolve(directory, name))
  }
}

async function removeStaleShareDirectories(directory: string, allowedIds: Set<string>) {
  await mkdir(directory, { recursive: true })
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.name) && !allowedIds.has(entry.name)) {
      await rm(resolve(directory, entry.name), { recursive: true })
    }
  }
}

const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as Catalog
const publicBands = catalog.bands.filter((band) => band.reviewStatus !== 'draft')
const taxonomy = JSON.parse(await readFile(resolve(root, 'src/data/taxonomy.v2.json'), 'utf8'))
const genreById = new Map<string, JsonRecord>(taxonomy.genres.map((genre: JsonRecord) => [genre.id, genre]))
const subgenreName = (id: string) => taxonomy.subgenres.find((item: JsonRecord) => item.id === id)?.name ?? id
const bandById = new Map(publicBands.map((band) => [String(band.id), band]))

await mkdir(generatedDir, { recursive: true })
await removeStaleJson(detailDir, new Set(publicBands.map((band) => `${band.id}.json`)))
await removeStaleShareDirectories(shareDir, new Set(publicBands.map((band) => String(band.id))))
await removeStaleShareDirectories(genreDir, new Set(taxonomy.genres.map((genre: JsonRecord) => genre.id)))

// 목록 인덱스는 압축 형식으로 (plan P6-1, src/lib/bandIndexCodec.ts). 무드 순서는 taxonomy의 order를 따른다.
const moodOrder = [...taxonomy.moods].sort((a: JsonRecord, b: JsonRecord) => a.order - b.order).map((mood: JsonRecord) => mood.id)
await writeFile(
  resolve(generatedDir, 'public-band-index.json'),
  `${JSON.stringify(encodeBandIndex(publicBands as never, moodOrder, { schemaVersion: catalog.schemaVersion, updatedAt: catalog.updatedAt }))}\n`,
  'utf8',
)

// 밴드 상세 JSON(앱용)과 정적 밴드 페이지(검색엔진·공유용, plan P6-2)
await Promise.all(publicBands.flatMap((band) => {
  const id = String(band.id)
  const genre = band.taxonomyV2 ? genreById.get(band.taxonomyV2.primaryGenreId) : undefined
  const html = bandPageHtml(band, { config: siteConfig, bandById, genreName: genre?.displayName ?? genre?.name, genreColor: genre?.color, subgenreNames: (band.taxonomyV2?.subgenreIds ?? []).map(subgenreName) })
  return [
    writeFile(resolve(detailDir, `${id}.json`), `${JSON.stringify(band)}\n`, 'utf8'),
    mkdir(resolve(shareDir, id), { recursive: true }).then(() => writeFile(resolve(shareDir, id, 'index.html'), html, 'utf8')),
  ]
}))

// 장르 페이지 13개
await Promise.all(taxonomy.genres.map(async (genre: JsonRecord) => {
  const bands = publicBands.filter((band) => band.taxonomyV2?.primaryGenreId === genre.id).sort((a, b) => String(a.name).localeCompare(String(b.name), 'en'))
  await mkdir(resolve(genreDir, genre.id), { recursive: true })
  await writeFile(resolve(genreDir, genre.id, 'index.html'), genrePageHtml(genre, bands, { config: siteConfig, subgenreName }), 'utf8')
}))

// sitemap.xml · robots.txt
const sitemapEntries = [
  { path: '', lastmod: catalog.updatedAt },
  ...taxonomy.genres.map((genre: JsonRecord) => ({ path: `genres/${encodeURIComponent(genre.id)}/`, lastmod: catalog.updatedAt })),
  ...publicBands.map((band) => ({ path: `bands/${encodeURIComponent(String(band.id))}/`, lastmod: String(band.reviewedAt ?? catalog.updatedAt) })),
]
await writeFile(resolve(root, 'public/sitemap.xml'), sitemapXml(siteConfig, sitemapEntries), 'utf8')
await writeFile(resolve(root, 'public/robots.txt'), robotsTxt(siteConfig), 'utf8')

// 통합 검색 인덱스 (plan P5-3): 한글 밴드명은 Wikidata 라벨을 수동 보정으로 덮어쓴다.
const readNames = async (path: string) => JSON.parse(await readFile(resolve(root, path), 'utf8')) as Record<string, string>
const koreanNames = { ...(await readNames('scripts/data/korean-names-wikidata.json')), ...(await readNames('scripts/data/korean-names-manual.json')) }
const searchIndex = buildSearchIndex({ bands: publicBands as never, koreanNames, genres: taxonomy.genres, subgenres: taxonomy.subgenres, moods: taxonomy.moods })
await writeFile(resolve(root, 'public/data/search-index.json'), `${JSON.stringify(searchIndex)}\n`, 'utf8')

console.log(`공개 데이터 생성 완료 · 목록 ${publicBands.length}개 · 상세 ${publicBands.length}개 · 밴드 페이지 ${publicBands.length}개 · 장르 페이지 ${taxonomy.genres.length}개 · sitemap ${sitemapEntries.length}개 주소 · 검색 항목 ${searchIndex.length}개`)
