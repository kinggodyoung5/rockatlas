/**
 * 공개 목록 인덱스의 압축 형식 (plan P6-1). 인덱스는 메인 번들에 들어가므로, 목록 화면이 실제로 읽는 값만
 * 짧은 키로 담고(`encodeBandIndex`), 앱이 불러올 때 기존 `Band` 모양으로 되살린다(`decodeBandIndex`).
 * 상세 화면은 이 인덱스가 아니라 밴드별 상세 JSON을 쓴다. 이 파일은 타입만 가져와 Node 스크립트에서도 쓴다.
 *
 * 키: i id · n 이름 · f 결성 · o 출신 · c 국가 · a 활동 연도 · t 태그 · s 소개
 *     im 이미지 { o 원본 | d 표시 URL | w 위키백과 제목, k 종류 } · m 멤버 이름("|"로 구분)
 *     r 관계 "12b 30mv …" = 목록에서 몇 번째 밴드 + 종류 한 글자 + 멤버 연결 종류 한 글자? · x 분류 { p 대표, q 보조, u 세부장르, ms 무드 점수 숫자열 } · e 활동 시대
 */
import type { Band, EraId, MemberLinkType, RelationKind } from '../types/music'
import type { GenreTaxonomyId, MoodId, MoodScore, SubgenreId } from '../types/taxonomy'

export interface CompactBand {
  i: string; n: string; f: number; o: string; c: string; a: string; t: string[]; s: string
  im: { o?: string; d?: string; w?: string; k?: 'photo' | 'logo' }
  m: string
  r: string
  x: { p: string; q: string[]; u: string[]; ms: string }
  e: string[]
}

export interface CompactBandIndex { schemaVersion: number; updatedAt: string; moodOrder: string[]; bands: CompactBand[] }

/** Commons 원본 주소면 카드가 썸네일을 만들 수 있으므로 표시용 URL은 싣지 않는다.
 *  업로드 주소의 공통 앞부분은 빼고 저장한다(`im.o`가 "e/e6/파일.jpg" 꼴이면 업로드 주소). */
const uploadPrefix = 'https://upload.wikimedia.org/wikipedia/commons/'
/** 관계 종류는 한 글자 코드로 저장한다. */
const kindCodes: Record<string, string> = { 'sounds-like': 's', 'influenced-by': 'b', influenced: 'i', 'shared-scene': 'c', 'member-link': 'm' }
const kindByCode = Object.fromEntries(Object.entries(kindCodes).map(([kind, code]) => [code, kind]))
const linkCodes: Record<MemberLinkType, string> = { successor: 'u', moved: 'v', shared: 'h', session: 'e' }
const linkByCode = Object.fromEntries(Object.entries(linkCodes).map(([link, code]) => [code, link]))
const derivableOriginal = /^https:\/\/(upload\.wikimedia\.org\/wikipedia\/commons\/[0-9a-f]\/[0-9a-f]{2}\/|commons\.wikimedia\.org\/wiki\/Special:Redirect\/file\/)/

type SourceBand = Pick<Band, 'id' | 'name' | 'formed' | 'origin' | 'countryCode' | 'activeYears' | 'tags' | 'summary' | 'image' | 'members' | 'relations' | 'taxonomyV2' | 'eraTags'>

export function encodeBandIndex(bands: SourceBand[], moodOrder: readonly string[], meta: { schemaVersion: number; updatedAt: string }): CompactBandIndex {
  // 관계 대상은 id 대신 목록에서의 순번으로 적는다. 목록에 없는 밴드(초안)로 가는 관계는 화면에서도 쓰지 않으므로 뺀다.
  const position = new Map(bands.map((band, index) => [band.id, index]))
  return {
    ...meta,
    moodOrder: [...moodOrder],
    bands: bands.map((band) => {
      const original = band.image.originalUrl
      const image: CompactBand['im'] = original && derivableOriginal.test(original)
        ? { o: original.startsWith(uploadPrefix) ? original.slice(uploadPrefix.length) : original }
        : band.image.displayUrl ? { d: band.image.displayUrl } : { w: band.image.wikipediaTitle ?? band.name }
      if (band.image.kind) image.k = band.image.kind
      const taxonomy = band.taxonomyV2
      return {
        i: band.id, n: band.name, f: band.formed, o: band.origin, c: band.countryCode, a: band.activeYears,
        t: band.tags, s: band.summary, im: image,
        m: [...new Set(band.members.map((member) => member.name))].join('|'),
        r: band.relations.filter((relation) => position.has(relation.targetBandId)).map((relation) => `${position.get(relation.targetBandId)}${kindCodes[relation.kind]}${relation.linkType ? linkCodes[relation.linkType] : ''}`).join(' '),
        x: { p: taxonomy.primaryGenreId, q: taxonomy.secondaryGenreIds, u: taxonomy.subgenreIds, ms: moodOrder.map((id) => String(taxonomy.moodScores[id as MoodId] ?? 0)).join('') },
        e: [...new Set(band.eraTags.map((tag) => tag.era))],
      }
    }),
  }
}

/** 압축 인덱스를 목록 화면용 `Band`로 되살린다. 상세 전용 필드(대표곡·출처·소리 설명 등)는 빈 값이다. */
export function decodeBandIndex(index: CompactBandIndex): Band[] {
  return index.bands.map((band) => {
    const moodScores: Partial<Record<MoodId, MoodScore>> = {}
    for (const [position, digit] of [...band.x.ms].entries()) if (digit !== '0') moodScores[index.moodOrder[position] as MoodId] = Number(digit) as MoodScore
    return {
      id: band.i, name: band.n, formed: band.f, origin: band.o, countryCode: band.c, activeYears: band.a,
      eraTags: band.e.map((era) => ({ era: era as EraId, subgenreIds: [] })),
      tags: band.t, summary: band.s, style: '',
      image: {
        wikipediaTitle: band.im.w ?? band.n,
        ...(band.im.d ? { displayUrl: band.im.d } : {}),
        ...(band.im.o ? { originalUrl: band.im.o.startsWith('https://') ? band.im.o : `${uploadPrefix}${band.im.o}` } : {}),
        ...(band.im.k ? { kind: band.im.k } : {}),
        alt: `${band.n} 밴드 사진`,
        credit: { sourceUrl: '', license: '', reviewStatus: 'needs-review' as const },
      },
      members: band.m ? band.m.split('|').map((name) => ({ name, role: '', status: 'current' as const })) : [],
      tracks: [],
      relations: (band.r ? band.r.split(' ') : []).map((token) => {
        const [, target, kind, link] = /^(\d+)(.)(.?)$/.exec(token)!
        return { targetBandId: index.bands[Number(target)].i, kind: kindByCode[kind] as RelationKind, strength: 2 as const, note: '', reviewStatus: 'reviewed' as const, ...(link ? { linkType: linkByCode[link] as MemberLinkType } : {}) }
      }),
      sources: [],
      taxonomyV2: { primaryGenreId: band.x.p as GenreTaxonomyId, secondaryGenreIds: band.x.q as GenreTaxonomyId[], subgenreIds: band.x.u as SubgenreId[], moodScores, reviewStatus: 'reviewed' as const },
      reviewStatus: 'published' as const,
    }
  })
}
