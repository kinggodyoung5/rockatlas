/**
 * 멤버 전수 대조: 카탈로그의 멤버를 영문 위키백과 정보상자와 비교한다.
 *
 *   npm run audit:members                 전체 (접속 제한 때문에 몇 분 걸린다)
 *   npm run audit:members -- --band=acdc  한 팀만
 *   npm run audit:members -- --cache=폴더  받은 원문을 폴더에 두고 다시 쓴다
 *
 * 찾는 것: 결성 연도 차이, 활동 중/종료 차이, 현재 멤버 누락, 현재/과거 상태 불일치, 과거 멤버 누락(참고), 문서에 이름이 없는 멤버.
 * 읽지 못한 팀은 "이상 없음"으로 넘기지 않고 "확인 못 함"으로 따로 알린다.
 * 확인을 마친 차이는 scripts/data/member-audit-exceptions.json 에 이유와 함께 적는다.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { bands } from '../src/data/bands.ts'
import { compareMembers, readFormedYears, readStillActive, readWikiMembers } from './lib/wikiMembers.ts'

const args = process.argv.slice(2)
const option = (name: string) => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3)
const cache = option('cache')
const only = option('band')
const exceptions = JSON.parse(readFileSync(new URL('./data/member-audit-exceptions.json', import.meta.url), 'utf8')) as Record<string, string>
const selected = only ? bands.filter((band) => band.id === only) : bands
if (!selected.length) { console.error(`밴드를 찾을 수 없습니다: ${only}`); process.exit(1) }
if (cache) mkdirSync(cache, { recursive: true })

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const raw = new Map<string, string>()
const unread: string[] = []

const pending: Array<{ id: string; title: string }> = []
for (const band of selected) {
  const file = cache && join(cache, `${band.id}.txt`)
  if (file && existsSync(file)) { raw.set(band.id, readFileSync(file, 'utf8')); continue }
  const url = band.sources.find((source) => /en\.wikipedia\.org\/wiki\//.test(source.url) && !/List_of/.test(source.url))?.url
  if (!url) { unread.push(`${band.id}: 위키백과 주소 없음`); continue }
  pending.push({ id: band.id, title: decodeURIComponent(url.split('/wiki/')[1].split('#')[0]).replace(/_/g, ' ') })
}

for (let attempts = 0; pending.length && attempts < 80; attempts += 1) {
  const part = pending.slice(0, 20)
  const query = new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', format: 'json', formatversion: '2', titles: part.map((item) => item.title).join('|') })
  const response = await fetch(`https://en.wikipedia.org/w/api.php?${query}`, { headers: { 'User-Agent': 'RockAtlasResearch/1.0 (personal music catalog research)' } })
  if (!response.ok) {
    await sleep(((Number(response.headers.get('retry-after')) || 15) + 2) * 1000)
    continue
  }
  const { query: result } = await response.json() as { query: { normalized?: Array<{ from: string; to: string }>; redirects?: Array<{ from: string; to: string }>; pages: Array<{ title: string; missing?: boolean; revisions?: Array<{ slots: { main: { content: string } } }> }> } }
  const moved = new Map([...(result.normalized ?? []), ...(result.redirects ?? [])].map((item) => [item.from, item.to]))
  for (const item of part) {
    let title = item.title
    for (let hop = 0; hop < 5 && moved.has(title); hop += 1) title = moved.get(title)!
    const page = result.pages.find((entry) => entry.title === title)
    const text = page?.revisions?.[0].slots.main.content
    if (text) {
      raw.set(item.id, text)
      if (cache) writeFileSync(join(cache, `${item.id}.txt`), text)
    } else if (page && !page.missing) continue
    else unread.push(`${item.id}: 문서 없음 (${item.title})`)
    pending.splice(pending.indexOf(item), 1)
  }
  if (pending.length) await sleep(5000)
}
for (const item of pending) unread.push(`${item.id}: 받지 못함`)

const problems: string[] = []
const notes: string[] = []
let checked = 0
let excused = 0
for (const band of selected) {
  const text = raw.get(band.id)
  if (!text) continue
  const wiki = readWikiMembers(text)
  const add = (key: string, message: string, list: string[]) => {
    if (exceptions[`${band.id}/${key}`]) excused += 1
    else list.push(`${band.id}: ${message}`)
  }
  if (!wiki.current && !wiki.past) add('*', '정보상자에서 멤버를 읽지 못함 — 직접 확인 필요', unread)
  else checked += 1
  if (wiki.pastElsewhere) add('past', '과거 멤버가 별도 목록 문서에 있음 — 직접 확인 필요', unread)
  const formed = readFormedYears(text)
  if (!formed.length) add('formed', '결성 연도를 읽지 못함 — 직접 확인 필요', unread)
  else if (!formed.includes(band.formed)) add('formed', `결성 연도: 위키백과 ${formed.join('·')}, 우리는 ${band.formed}`, problems)
  const active = readStillActive(text)
  const ours = /현재\s*$/.test(band.activeYears)
  if (active === null) add('activeYears', '활동 연도를 읽지 못함 — 직접 확인 필요', unread)
  else if (active !== ours) add('activeYears', `위키백과는 ${active ? '활동 중' : '활동 종료'}, 우리는 ${band.activeYears}`, problems)
  const result = compareMembers(band.members, wiki, text)
  for (const name of result.missingCurrent) add(name, `현재 멤버 누락 — ${name}`, problems)
  for (const name of result.shouldBeCurrent) add(name, `위키백과는 현재, 우리는 과거 — ${name}`, problems)
  for (const name of result.shouldBeFormer) add(name, `우리는 현재, 위키백과 현재 명단에 없음 — ${name}`, problems)
  for (const name of result.notInArticle) add(name, `밴드 문서에 나오지 않는 이름 — ${name}`, problems)
  if (result.missingPast.length) notes.push(`${band.id}: ${result.missingPast.join(', ')}`)
}

console.log(`멤버 대조: ${checked}/${selected.length}팀 읽음, 확인된 예외 ${excused}건`)
console.log(`\n과거 멤버 누락(참고, 짧게 거친 사람 포함) ${notes.length}팀`)
if (args.includes('--past')) for (const line of notes) console.log(`- ${line}`)
console.log(`\n확인 못 함 ${unread.length}건`)
for (const line of unread) console.log(`- ${line}`)
console.log(`\n고칠 것 ${problems.length}건`)
for (const line of problems) console.log(`- ${line}`)
if (problems.length || unread.length) process.exitCode = 1
