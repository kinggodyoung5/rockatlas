/** 위키백과 원문에서 멤버 이름을 읽는다. 못 읽은 경우를 "빠진 사람 없음"과 구분하기 위해 null 을 돌려준다. */
export type WikiMembers = {
  current: string[] | null
  past: string[] | null
  /** 과거 멤버가 "List of … members" 같은 별도 문서에 있음 */
  pastElsewhere: boolean
}

function clean(raw: string) {
  let text = raw
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[\s\S]*?<\/ref>/gi, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/<\/?(?:small|span|div)[^>]*>/gi, '')
  for (let i = 0; i < 4; i += 1) {
    text = text
      .replace(/\{\{\s*(?:nowrap|small|nobr|nobold|smaller|nwr)\s*\|([^{}]*)\}\}/gi, '$1')
      .replace(/\{\{\s*(?:sfn[mp]?|efn|refn|cn|citation needed|abbr|when|clarify|r|rp|dubious|better source needed)\b[^{}]*\}\}/gi, '')
      .replace(/\{\{\s*(?:hlist|ubl|ublist|unbulleted list|plainlist|plain list|flatlist|flat list|cslist)\s*\|?([^{}]*)\}\}/gi, '\n$1\n')
  }
  return text
}

function field(raw: string, name: string): string | null {
  const start = raw.search(new RegExp(`\\|\\s*${name}\\s*=`, 'i'))
  if (start < 0) return null
  const from = raw.indexOf('=', start) + 1
  let curly = 0
  let square = 0
  let end = from
  for (; end < raw.length; end += 1) {
    const two = raw.slice(end, end + 2)
    if (two === '{{') { curly += 1; end += 1 }
    else if (two === '}}') { if (curly === 0) break; curly -= 1; end += 1 }
    else if (two === '[[') { square += 1; end += 1 }
    else if (two === ']]') { square -= 1; end += 1 }
    else if (raw[end] === '|' && curly === 0 && square <= 0 && /\|\s*[a-z_0-9 ]+=/i.test(raw.slice(end, end + 40))) break
  }
  return raw.slice(from, end)
}

function names(value: string) {
  return clean(value)
    .split(/\n|\*|<br\s*\/?>|\||(?<=[a-z]),\s+(?=[A-Z])/i)
    .map((part) => part.replace(/\{\{[^}]*\}\}|[{}]/g, '').replace(/\([^)]*\)?/g, '').replace(/^[\s•·]+|[\s,;]+$/g, '').trim())
    .filter((part) => part.length > 1 && part.length < 60 && !/=|^(?:see|list|full|class|style|former|members?)\b|\bmembers\b|^#/i.test(part))
}

export function readWikiMembers(raw: string): WikiMembers {
  const body = raw.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '')
  const read = (key: string) => {
    const value = field(body, key)
    if (value === null || !value.trim()) return null
    const found = names(value)
    return found.length ? found : null
  }
  const pastRaw = field(body, 'past_members') ?? ''
  return { current: read('current_members'), past: read('past_members'), pastElsewhere: /list of|members|see |full list/i.test(pastRaw) && !read('past_members') }
}

const plain = (value: string) => value
  .replace(/ø/gi, 'o').replace(/ł/gi, 'l').replace(/ß/g, 'ss').replace(/æ/gi, 'ae')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/["“”][^"“”]*["“”]|\([^)]*\)/g, ' ')
  .toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()

/** 별명·가운데 이름·약칭(Dave/David) 차이는 같은 사람으로 본다. 성이 다르면 다른 사람이다. */
export function samePerson(a: string, b: string) {
  const x = plain(a)
  const y = plain(b)
  if (!x || !y) return a.trim().toLowerCase() === b.trim().toLowerCase()
  if (x === y) return true
  const p = x.split(' ')
  const q = y.split(' ')
  if (p.length > 1 && q.length > 1) {
    if (p.at(-1) === q.at(-1)) {
      const s = p[0]
      const t = q[0]
      return s === t || s.length === 1 || t.length === 1 ? s[0] === t[0] : s.slice(0, 3) === t.slice(0, 3)
    }
    return p.every((word) => q.includes(word)) || q.every((word) => p.includes(word))
  }
  return p.length === 1 ? q.includes(x) : p.includes(y)
}

type MemberLike = { name: string; status: 'current' | 'former' | 'touring' }

export function compareMembers(members: MemberLike[], wiki: WikiMembers, article: string) {
  const inList = (list: string[] | null, name: string) => (list ?? []).some((item) => samePerson(item, name))
  const has = (name: string) => members.some((member) => samePerson(member.name, name))
  const text = ` ${plain(article.replace(/["“”]/g, ' ').replace(/\(/g, ' '))} `
  return {
    missingCurrent: (wiki.current ?? []).filter((name) => !has(name)),
    missingPast: (wiki.past ?? []).filter((name) => !has(name)),
    shouldBeCurrent: members.filter((member) => member.status === 'former' && inList(wiki.current, member.name)).map((member) => member.name),
    shouldBeFormer: wiki.current ? members.filter((member) => member.status === 'current' && !inList(wiki.current, member.name)).map((member) => member.name) : [],
    notInArticle: members.filter((member) => {
      const words = plain(member.name).split(' ').filter(Boolean)
      return words.length > 0 && !text.includes(` ${words.at(-1)} `)
    }).map((member) => member.name),
  }
}

/** 정보상자의 활동 연도에 "present"가 있으면 true, 끝난 연도만 있으면 false, 읽지 못하면 null */
export function readStillActive(raw: string): boolean | null {
  const body = raw.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '')
  const value = field(body, 'years_?active')
  if (!value || !/\d{4}/.test(value)) return null
  return /present/i.test(value)
}

/** 문서가 말하는 결성 연도 후보: 정보상자 활동 연도의 첫 해와, 첫머리에서 "formed in …"처럼 적힌 해 */
export function readFormedYears(raw: string): number[] {
  const body = raw.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, '')
  const years: number[] = []
  const box = field(body, 'years_?active')?.match(/\b(?:19|20)\d{2}\b/)
  if (box) years.push(Number(box[0]))
  const lead = body.split(/\n==/)[0].split(/\n(?=''')/).slice(1).join('\n')
  const text = lead.match(/\b(?:formed|founded|incepted)\b[^.\n]{0,90}?\b((?:19|20)\d{2})\b/i)
  if (text) years.push(Number(text[1]))
  return [...new Set(years)]
}
