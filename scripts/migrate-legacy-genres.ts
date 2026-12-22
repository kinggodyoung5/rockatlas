/**
 * 구 8장르 체계 제거 (plan P6-4). 일회용.
 *   - eraTags[].subgenres(한글 이름) → eraTags[].subgenreIds, eraTags[].genreIds 삭제
 *   - band.primaryGenre / genreIds / subgenres 삭제 (taxonomyV2가 대신한다)
 * 풀리지 않는 이름이 하나라도 있으면 아무것도 쓰지 않고 멈춘다.
 *   node --experimental-strip-types scripts/migrate-legacy-genres.ts [--write]
 */
import { readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createSubgenreResolver } from '../src/lib/subgenreNames.ts'

type Json = Record<string, any>
const write = process.argv.includes('--write')
const catalogPath = resolve('src/data/catalog.json')
const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as Json
const taxonomy = JSON.parse(await readFile(resolve('src/data/taxonomy.v2.json'), 'utf8')) as Json
const resolveSubgenre = createSubgenreResolver(taxonomy.subgenres)

const unresolved: string[] = []
let tags = 0
for (const band of catalog.bands as Json[]) {
  if (!band.taxonomyV2) unresolved.push(`${band.id}: taxonomyV2 없음`)
  band.eraTags = (band.eraTags as Json[]).map((tag) => {
    const ids: string[] = []
    for (const name of tag.subgenres ?? []) {
      const id = resolveSubgenre(name)
      if (!id) unresolved.push(`${band.id}/${tag.era}: "${name}"`)
      else if (!ids.includes(id)) ids.push(id)
    }
    tags += 1
    return { era: tag.era, subgenreIds: ids, ...(tag.note ? { note: tag.note } : {}) }
  })
  delete band.primaryGenre
  delete band.genreIds
  delete band.subgenres
}
if (unresolved.length) {
  console.error(`풀리지 않은 항목 ${unresolved.length}건 — 쓰지 않음\n- ${unresolved.join('\n- ')}`)
  process.exit(1)
}
console.log(`시대 태그 ${tags}개를 세부장르 id로, 밴드 ${catalog.bands.length}팀에서 구 장르 필드 제거${write ? '' : ' (미리보기, --write로 저장)'}`)
if (write) {
  catalog.updatedAt = new Date().toISOString()
  await writeFile(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8')
}
