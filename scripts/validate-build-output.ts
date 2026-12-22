import { access, readdir, readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'

type Catalog = { bands: Array<{ id: string; name: string; reviewStatus: string }> }

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

const catalog = JSON.parse(await readFile(resolve('src/data/catalog.json'), 'utf8')) as Catalog
const publicBands = catalog.bands.filter((band) => band.reviewStatus !== 'draft')
const indexHtml = await readFile(resolve('dist/index.html'), 'utf8')
const errors: string[] = []

if (/modulepreload[^>]+catalog-data/i.test(indexHtml)) {
  errors.push('메인 HTML이 전체 catalog-data 청크를 다시 선로딩합니다.')
}
if (!indexHtml.includes('assets/social/rock-atlas-share-v1.jpg')) {
  errors.push('메인 공유 이미지 메타데이터가 빌드 결과에 없습니다.')
}

// 첫 화면 용량 상한 (plan P6-1): 메인 코드 400 KB, 목록 인덱스 350 KB. 넘으면 무엇이 늘었는지 먼저 본다.
const sizeLimits: Array<[RegExp, number, string]> = [[/^index-.*\.js$/, 400_000, '메인 코드'], [/^band-index-.*\.js$/, 350_000, '목록 인덱스']]
const sizeReport: string[] = []
for (const file of await readdir(resolve('dist/assets'))) {
  for (const [pattern, limit, label] of sizeLimits) {
    if (!pattern.test(file)) continue
    const size = (await stat(resolve('dist/assets', file))).size
    sizeReport.push(`${label} ${Math.round(size / 1024)} KB`)
    if (size > limit) errors.push(`${label}(${file})가 ${Math.round(size / 1024)} KB로 상한 ${Math.round(limit / 1024)} KB를 넘습니다.`)
  }
}

for (const band of publicBands) {
  try {
    await access(resolve('dist/data/bands', `${band.id}.json`))
  } catch {
    errors.push(`${band.name}: 상세 JSON이 없습니다.`)
  }

  try {
    const shareHtml = await readFile(resolve('dist/bands', band.id, 'index.html'), 'utf8')
    const expectedTitle = `${escapeHtml(band.name)} — ROCK ATLAS`
    const expectedPath = `/bands/${encodeURIComponent(band.id)}/`
    if (!shareHtml.includes(expectedTitle) || !shareHtml.includes(expectedPath)) {
      errors.push(`${band.name}: 공유 페이지 메타데이터가 올바르지 않습니다.`)
    }
    // 검색엔진이 읽을 본문과 구조화 데이터가 있어야 하고, 자동 이동은 없어야 한다 (plan P6-2).
    if (!shareHtml.includes('"@type":"MusicGroup"')) errors.push(`${band.name}: 공유 페이지에 MusicGroup 구조화 데이터가 없습니다.`)
    if (/http-equiv="refresh"|location\.replace/.test(shareHtml)) errors.push(`${band.name}: 공유 페이지가 자동 이동합니다.`)
  } catch {
    errors.push(`${band.name}: 공유 HTML이 없습니다.`)
  }
}

const sitemap = await readFile(resolve('dist/sitemap.xml'), 'utf8').catch(() => '')
const missingFromSitemap = publicBands.filter((band) => !sitemap.includes(`/bands/${encodeURIComponent(band.id)}/</loc>`))
if (!sitemap) errors.push('sitemap.xml이 빌드 결과에 없습니다.')
else if (missingFromSitemap.length) errors.push(`sitemap.xml에 빠진 밴드 ${missingFromSitemap.length}팀: ${missingFromSitemap.slice(0, 5).map((band) => band.id).join(', ')}`)

if (errors.length) {
  console.error(`공개 빌드 검증 실패 ${errors.length}건\n- ${errors.slice(0, 20).join('\n- ')}`)
  process.exitCode = 1
} else {
  console.log(
    `공개 빌드 검증 통과 · 상세 JSON ${publicBands.length}개 · 공유 페이지 ${publicBands.length}개 · 메인 전체 카탈로그 선로딩 없음 · ${sizeReport.join(' · ')}`,
  )
}
