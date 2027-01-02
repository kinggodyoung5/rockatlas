/**
 * 전체 밴드 품질 점검 (npm run audit:quality)
 *
 * 운영자가 페이지를 읽다가 찾은 오류를 "유형"으로 바꿔 308팀 전체에 한 번에 돌린다.
 * 새 유형의 오류를 발견하면 그 밴드만 고치지 말고 여기에 검사를 하나 더한다.
 *
 * - block: 0건이어야 한다. `quality.test.ts`가 테스트에서 확인하므로 어기면 배포되지 않는다.
 *   확인해 보니 문제가 아니면 scripts/data/quality-exceptions.json에 "검사:열쇠": "이유"로 적는다.
 * - review: 자료를 더 찾아야 채울 수 있는 빈칸 목록. 배포를 막지는 않는다.
 *
 * 옵션: --all 전부 출력 · --only=검사이름 · --band=밴드id
 */
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { Band } from '../src/types/music.ts'
import { buildLineage, shownBandIds } from '../src/lib/lineage.ts'

export interface Finding { check: string; level: 'block' | 'review'; bands: string[]; key: string; message: string }

const normalizeName = (name: string) => name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/["'“”‘’.]/g, '').trim()
const yearsIn = (text = '') => [...text.matchAll(/(?:19|20)\d{2}/g)].map((match) => Number(match[0]))
const pairKey = (left: string, right: string) => [left, right].sort().join('|')
/** 여러 밴드에 돌려 쓴 틀을 찾으려고 이름·숫자·따옴표 안을 지운다. */
const skeleton = (text: string, names: string[]) => {
  let value = text
  for (const name of names) value = value.split(name).join('○')
  return value.replace(/'[^']+'|"[^"]+"/g, '□').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim()
}

export const checkTitles: Record<string, string> = {
  'member-link-missing': '같은 사람이 거친 두 밴드인데 멤버 연결이 없음',
  'template-text': '여러 밴드에 돌려 쓴 틀 문장',
  'influence-loop': '두 밴드가 서로 영향을 줬다고 적힘',
  'cover-only': '남의 곡을 연주했다는 것만으로 영향을 준 밴드에 넣음',
  'influence-too-early': '영향을 준 밴드가 받은 밴드보다 10년 넘게 늦게 결성됨',
  'track-year': '대표곡 연도가 결성 전',
  'track-album': '대표곡 연도가 실린 음반 연도와 2년 이상 다름',
  'timeline-year': '연표 연도가 결성보다 10년 넘게 이름',
  'mention-unlinked': '글에 다른 밴드가 나오는데 이어진 밴드 화면에 없음',
  'mentor-unmarked': '발굴·계약·스승 이야기가 있는데 영향을 준 밴드에 없음',
  'no-influence': '영향 관계가 하나도 없음',
  'names-only': '영향 관계가 이름뿐이고 설명이 없음',
  'thin-page': '비어 있는 항목이 있음',
}

/** 밴드 이름이지만 글에서는 대개 다른 뜻(지명·사람·장르·제목)으로 쓰이는 말. 이 이름들은 자동으로 찾지 못한다. */
const ambiguousNames = new Set(['키스', '유럽', '데스', '보스턴', '트래비스', '스미스', '예스', '크림', '익스트림', '진저', '고스트', '퀸', '저니', '스팅', '벡', '툴', '라이드', '트레인', '러시', '디오', '스웨이드', '디스트럭션', '후', '필링', '스크립트', 'Kiss', 'Europe', 'Death', 'Boston', 'Travis', 'Yes', 'Cream', 'Extreme', 'Ghost', 'Queen', 'Journey', 'Sting', 'Beck', 'Tool', 'Ride', 'Train', 'Rush', 'Destruction'])
const koreanNames: Record<string, string> = Object.assign({}, ...['wikidata', 'manual'].map((name) => JSON.parse(readFileSync(`scripts/data/korean-names-${name}.json`, 'utf8'))))
/** 다른 밴드가 길을 열어 준 이야기 — 투어·친분과 달리 "영향을 준 밴드"에 있어야 한다. */
const mentorWords = /발굴|발탁|눈여겨|스승|멘토|음반사|계약한 첫|데뷔의 계기|이끌어 준/
/** 선배의 곡은 누구나 연주한다. 본인의 말이나, 그 곡들로 밴드를 시작했다는 이야기가 있어야 영향이다. */
const coverWords = /커버|다시 (?:부|불)|(?:곡|노래)[을를들].*연주|'을 연주|'를 연주|헌정/
const influenceWords = /영향|영감|영웅|팬이|본보기|좋아|출발|시작|배웠|익혔|경의|날마다|헌정 밴드|끌[렸어]|들으며 자/

export function auditQuality(bands: Band[], decisions: Array<{ pairKey: string; person: string }>): Finding[] {
  const findings: Finding[] = []
  const byId = new Map(bands.map((band) => [band.id, band]))
  const add = (check: string, level: Finding['level'], ids: string[], detail: string, message: string) => findings.push({ check, level, bands: ids, key: `${check}:${detail}`, message })
  const koreanName = (band: Band) => koreanNames[band.id]
  const namesOf = (band: Band) => [band.name, koreanName(band)].filter((name): name is string => Boolean(name) && name!.replace(/\s/g, '').length >= 2 && !ambiguousNames.has(name!))

  const bandRecord = Object.fromEntries(byId)
  // 밴드 이름을 찾는 식은 밴드마다 한 번만 만든다.
  const escaped = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = new Map(bands.filter((band) => namesOf(band).length).map((other) => [other.id, new RegExp(namesOf(other).map((value) => `(?<![가-힣A-Za-z])${escaped(value)}${/[A-Za-z]$/.test(value) ? '(?![A-Za-z])' : ''}`).join('|'))]))

  // 1. 멤버가 겹치는 밴드
  const decided = new Set(decisions.map((item) => `${item.pairKey}|${normalizeName(item.person)}`))
  const people = new Map<string, Array<{ id: string; name: string }>>()
  for (const band of bands) for (const member of band.members) {
    const key = normalizeName(member.name)
    people.set(key, [...(people.get(key) ?? []), { id: band.id, name: member.name }])
  }
  for (const [person, places] of people) for (let i = 0; i < places.length; i++) for (let j = i + 1; j < places.length; j++) {
    const [left, right] = [places[i], places[j]]
    if (left.id === right.id || decided.has(`${pairKey(left.id, right.id)}|${person}`)) continue
    if (byId.get(left.id)!.relations.some((relation) => relation.targetBandId === right.id && relation.kind === 'member-link')) continue
    add('member-link-missing', 'block', [left.id, right.id], `${pairKey(left.id, right.id)}|${person}`, `${left.name}: ${byId.get(left.id)!.name} · ${byId.get(right.id)!.name}`)
  }

  // 2. 틀 문장: 이름과 숫자만 바꿔 서로 다른 쌍 세 곳 이상에서 쓴 관계 설명
  const templates = new Map<string, Map<string, string>>()
  for (const band of bands) for (const relation of band.relations) {
    const target = byId.get(relation.targetBandId)
    if (!target || !relation.note.trim()) continue
    const names = [band.name, target.name, koreanName(band), koreanName(target)].filter((name): name is string => Boolean(name)).sort((left, right) => right.length - left.length)
    const shape = skeleton(relation.note, names)
    const uses = templates.get(shape) ?? new Map<string, string>()
    uses.set(pairKey(band.id, target.id), relation.note)
    templates.set(shape, uses)
  }
  for (const [shape, uses] of templates) if (uses.size >= 3) add('template-text', 'block', [...uses.keys()].flatMap((key) => key.split('|')), shape, `${uses.size}쌍: ${[...uses.values()][0]}`)

  for (const band of bands) {
    // 3·4. 영향 방향
    for (const relation of band.relations.filter((item) => item.kind === 'influenced-by')) {
      const giver = byId.get(relation.targetBandId)
      if (!giver) continue
      if (coverWords.test(relation.note) && !influenceWords.test(relation.note)) add('cover-only', 'block', [band.id, giver.id], `${band.id}<${giver.id}`, `${band.name} ← ${giver.name}: ${relation.note}`)
      if (band.id < giver.id && giver.relations.some((item) => item.kind === 'influenced-by' && item.targetBandId === band.id)) add('influence-loop', 'block', [band.id, giver.id], pairKey(band.id, giver.id), `${band.name} ↔ ${giver.name}`)
      if (giver.formed - band.formed > 10) add('influence-too-early', 'block', [band.id, giver.id], `${band.id}<${giver.id}`, `${giver.name}(${giver.formed}) → ${band.name}(${band.formed}): ${relation.note || '이름만'}`)
    }
    // 5·6. 대표곡
    for (const track of band.tracks) {
      if (track.year && track.year < band.formed) add('track-year', 'block', [band.id], `${band.id}/${track.id}`, `${band.name} — ${track.title} (${track.year}, 결성 ${band.formed})`)
      // 같은 제목의 음반이 여럿이면(셀프 타이틀 등) 연도가 가장 가까운 것과 견준다.
      const album = (band.albums ?? []).filter((item) => track.album && normalizeName(item.title).startsWith(normalizeName(track.album))).sort((left, right) => Math.abs(left.year - (track.year ?? 0)) - Math.abs(right.year - (track.year ?? 0)))[0]
      if (album && track.year && Math.abs(album.year - track.year) > 1) add('track-album', 'block', [band.id], `${band.id}/${track.id}`, `${band.name} — ${track.title} ${track.year} / ${album.title} ${album.year}`)
    }
    // 7. 연표
    for (const item of band.milestones ?? []) if (item.year < band.formed - 10) add('timeline-year', 'block', [band.id], `${band.id}/${item.year}`, `${band.name} — ${item.year}: ${item.text}`)
    // 8. 글에서 언급한 밴드가 화면에 나오는지, 길을 열어 준 밴드가 영향으로 적혔는지
    const text = [band.summary, band.style, ...(band.trivia ?? []).map((item) => item.text), ...(band.milestones ?? []).map((item) => item.text), ...band.tracks.map((track) => track.guide ?? '')].join('\n')
    const lines = text.split(/\n|(?<=다\.)\s/)
    const shown = shownBandIds(buildLineage(band, bandRecord))
    for (const other of bands) {
      if (other.id === band.id) continue
      const pattern = patterns.get(other.id)
      const line = pattern && lines.find((item) => pattern.test(item))?.trim()
      if (line && !shown.has(other.id)) add('mention-unlinked', 'block', [band.id, other.id], `${band.id}>${other.id}`, `${band.name} 글에 ${other.name}: ${line}`)
      const related = band.relations.filter((relation) => relation.targetBandId === other.id)
      if (related.some((relation) => relation.kind === 'influenced-by' || relation.kind === 'influenced')) continue
      const mentor = [line ?? '', ...related.map((relation) => relation.note)].find((item) => mentorWords.test(item))
      if (mentor) add('mentor-unmarked', 'block', [band.id, other.id], pairKey(band.id, other.id), `${band.name} – ${other.name}: ${mentor}`)
    }
    // 9~11. 빈 항목
    const influences = band.relations.filter((relation) => relation.kind === 'influenced' || relation.kind === 'influenced-by')
    if (!influences.length) add('no-influence', 'review', [band.id], band.id, band.name)
    else if (!influences.some((relation) => relation.note.trim())) add('names-only', 'review', [band.id], band.id, `${band.name} (${influences.length}팀)`)
    const blanks = [!band.relations.length && '이어진 밴드', !band.trivia?.length && '그거 아세요?', !band.milestones?.length && '연표 사건', !band.albums?.length && '음반', band.tracks.length < 3 && '대표곡 3곡 미만', band.tracks.some((track) => !track.guide?.trim()) && '곡 설명', !band.image && '사진'].filter(Boolean)
    if (blanks.length) add('thin-page', 'review', [band.id], band.id, `${band.name}: ${blanks.join(', ')}`)
  }
  return findings
}

export function loadQualityInput() {
  const json = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
  return {
    bands: json('src/data/catalog.json').bands as Band[],
    decisions: json('src/data/member-link-decisions.json').decisions as Array<{ pairKey: string; person: string }>,
    exceptions: json('scripts/data/quality-exceptions.json') as Record<string, string>,
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { bands, decisions, exceptions } = loadQualityInput()
  const option = (name: string) => process.argv.find((item) => item.startsWith(`--${name}=`))?.split('=')[1]
  const found = auditQuality(bands, decisions)
  const open = found.filter((item) => !exceptions[item.key] && (!option('only') || item.check === option('only')) && (!option('band') || item.bands.includes(option('band')!)))
  console.log(`ROCK ATLAS 품질 점검 · ${bands.length}팀\n`)
  for (const [check, title] of Object.entries(checkTitles)) {
    const items = open.filter((item) => item.check === check)
    if (option('only') && option('only') !== check) continue
    console.log(`${items.length ? (items[0].level === 'block' ? '✗' : '△') : '✓'} ${title} — ${items.length}건 [${check}]`)
    const shown = process.argv.includes('--all') || option('only') || option('band') ? items : items.slice(0, 5)
    for (const item of shown) console.log(`    ${item.message}${item.level === 'block' ? `\n      예외 열쇠: ${item.key}` : ''}`)
    if (items.length > shown.length) console.log(`    … ${items.length - shown.length}건 더 (--only=${check})`)
  }
  const stale = Object.keys(exceptions).filter((key) => !found.some((item) => item.key === key))
  if (stale.length) console.log(`\n더는 필요 없는 예외 ${stale.length}건: ${stale.join(', ')}`)
  if (open.some((item) => item.level === 'block')) process.exitCode = 1
}
