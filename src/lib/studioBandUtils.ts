import { eras } from '../data/eras'
import type { Album, Band, BandEraTag, BandTaxonomyV2, EraId, Member, Milestone, MilestoneType, SourceRef, Track, Trivia } from '../types/music'
import type { SubgenreId } from '../types/taxonomy'
import { slugify } from './bandIntake'

export const clone = <T,>(value: T): T => structuredClone(value)
export const splitList = (value: string | undefined) => (value ?? '').split(',').map((item) => item.trim()).filter(Boolean)

const asEra = (year: number): EraId => {
  const decade = Math.floor(year / 10) * 10
  const candidate = `${Math.min(2020, Math.max(1960, decade))}s` as EraId
  return eras.some((era) => era.id === candidate) ? candidate : '2020s'
}

export function createTaxonomyDraft(): BandTaxonomyV2 {
  return {
    primaryGenreId: 'classic-roots-rock',
    secondaryGenreIds: [],
    subgenreIds: [],
    moodScores: {},
    reviewStatus: 'draft',
    reviewNote: 'Studio에서 생성한 taxonomy v2 초안',
  }
}

export function createDraftBand(): Band {
  const year = new Date().getFullYear()
  const name = '새 밴드'
  return {
    id: `new-band-${Date.now()}`,
    name,
    formed: year,
    origin: '',
    countryCode: '',
    activeYears: `${year}–현재`,
    eraTags: [{ era: asEra(year), subgenreIds: [] }],
    tags: [],
    summary: '',
    style: '',
    image: {
      wikipediaTitle: name,
      alt: `${name} 밴드 사진`,
      credit: { sourceUrl: '', license: '검토 필요', reviewStatus: 'needs-review' },
    },
    members: [],
    tracks: [],
    relations: [],
    sources: [
      { label: `${name} — Wikipedia`, url: 'https://en.wikipedia.org/', publisher: 'Wikipedia', note: 'Studio 신규 초안' },
      { label: `${name} — Wikidata`, url: 'https://www.wikidata.org/', publisher: 'Wikidata', note: '식별자 연결 대기' },
      { label: `${name} — MusicBrainz`, url: 'https://musicbrainz.org/', publisher: 'MusicBrainz', note: '식별자 연결 대기' },
      { label: `${name} — 공식 YouTube`, url: 'https://www.youtube.com/', publisher: 'YouTube', official: false, note: '공식 채널 연결 대기' },
    ],
    taxonomyV2: createTaxonomyDraft(),
    reviewStatus: 'draft',
  }
}

export const membersToText = (members: Member[]) => members.map((member) => [member.name, member.role, member.status, member.activeYears ?? '', member.deceased ?? '', member.minor ? '숨김' : ''].join(' | ').replace(/( \| )+$/, '')).join('\n')

/** 음반 한 줄: 제목 | 연도 | 종류(studio/ep/live/compilation) | 추천(*) | 한 줄 해설. 기존 출처는 제목+연도가 같으면 유지한다. */
export const albumsToText = (albums: Album[] = []) => albums.map((album) => [album.title, album.year, album.type, album.essential ? '*' : '', album.note ?? ''].join(' | ').replace(/( \| )+$/, '')).join('\n')

export function parseAlbums(value: string, current: Album[] = []): Album[] {
  const types = new Set<Album['type']>(['studio', 'ep', 'live', 'compilation'])
  return value.split(/\r?\n/).map((line) => line.split('|').map((item) => item.trim())).filter(([title, year]) => Boolean(title) && /^\d{4}$/.test(year ?? '')).map(([title, year, type, essential, note]) => {
    const existing = current.find((album) => album.title === title && album.year === Number(year))
    return {
      title,
      year: Number(year),
      type: types.has(type as Album['type']) ? type as Album['type'] : 'studio',
      ...(essential === '*' ? { essential: true } : {}),
      ...(note ? { note } : {}),
      ...(existing?.source ? { source: existing.source } : {}),
    }
  }).sort((a, b) => a.year - b.year)
}

/** 연표 한 줄: 연도 | 종류(formed/lineup/hiatus/reunion/event/award) | 내용 */
export const milestonesToText = (milestones: Milestone[] = []) => milestones.map((item) => [item.year, item.type, item.text].join(' | ')).join('\n')

export function parseMilestones(value: string, current: Milestone[] = []): Milestone[] {
  const types = new Set<MilestoneType>(['formed', 'lineup', 'hiatus', 'reunion', 'event', 'award'])
  return value.split(/\r?\n/).map((line) => line.split('|').map((item) => item.trim())).filter(([year, , text]) => /^\d{4}$/.test(year ?? '') && Boolean(text)).map(([year, type, text]) => {
    // 문장만 고쳐도 출처를 잃지 않도록, 같은 해·같은 종류가 하나뿐이면 그 출처를 이어 쓴다.
    const sameSlot = current.filter((item) => item.year === Number(year) && item.type === type)
    const existing = current.find((item) => item.year === Number(year) && item.text === text) ?? (sameSlot.length === 1 ? sameSlot[0] : undefined)
    return { year: Number(year), type: types.has(type as MilestoneType) ? type as MilestoneType : 'event', text, ...(existing?.source ? { source: existing.source } : {}) }
  }).sort((a, b) => a.year - b.year)
}

/** 그거 아세요? 한 줄: 내용 | 출처 이름 | 출처 주소. 출처를 비우면 밴드의 영문 위키백과 문서를 쓴다. */
export const triviaToText = (trivia: Trivia[] = []) => trivia.map((item) => [item.text, item.source.label, item.source.url].join(' | ')).join('\n')

export function parseTrivia(value: string, current: Trivia[] = [], bandSources: SourceRef[] = []): Trivia[] {
  const wikipedia = bandSources.find((source) => /en\.wikipedia\.org/.test(source.url) && !/List_of/.test(source.url)) ?? bandSources.find((source) => source.publisher === 'Wikipedia')
  return value.split(/\r?\n/).map((line) => line.split('|').map((item) => item.trim())).filter(([text]) => Boolean(text)).map(([text, label, url]) => {
    const known = url ? [...current.map((item) => item.source), ...bandSources].find((source) => source.url === url) : current.find((item) => item.text === text)?.source ?? wikipedia
    if (known) return { text, source: label ? { ...known, label } : known }
    return { text, source: { label: label || '출처', url: url ?? '', publisher: 'Editorial' } }
  })
}

/** 대표곡의 앨범 칸은 음반이 없는 곡도 적을 수 있다: "싱글", "사운드트랙: 음반 이름". */
const trackAlbumToText = (track: Track) => track.releaseType === 'single' ? '싱글' : track.releaseType === 'soundtrack' ? `사운드트랙: ${track.album ?? ''}` : track.album ?? ''

function parseTrackAlbum(value: string | undefined): Pick<Track, 'album' | 'releaseType'> {
  if (value === '싱글') return { releaseType: 'single' }
  const soundtrack = value?.match(/^사운드트랙\s*:\s*(.+)$/)
  return soundtrack ? { album: soundtrack[1], releaseType: 'soundtrack' } : { album: value || undefined }
}

export const tracksToText = (tracks: Track[]) => tracks.map((track) => [track.title, track.youtubeId, track.year ?? '', trackAlbumToText(track), track.guide ?? ''].join(' | ')).join('\n')

const youtubeIdFromInput = (value: string | undefined) => {
  const trimmed = (value ?? '').trim()
  if (!trimmed) return ''
  try {
    const url = new URL(trimmed)
    if (url.hostname === 'youtu.be') return url.pathname.slice(1).split('/')[0]
    if (url.pathname.startsWith('/shorts/') || url.pathname.startsWith('/embed/')) return url.pathname.split('/')[2] ?? ''
    return url.searchParams.get('v') ?? trimmed
  } catch {
    return trimmed
  }
}

const youtubeTrackUrl = (bandName: string, trackTitle: string, youtubeId: string) => youtubeId
  ? `https://www.youtube.com/watch?v=${youtubeId}`
  : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${bandName} ${trackTitle}`)}`

export function parseMembers(value: string): Member[] {
  return value.split(/\r?\n/).map((line) => line.split('|').map((item) => item.trim())).filter(([name]) => Boolean(name)).map(([name, role, status, activeYears, deceased, minor]) => ({
    name,
    role: role || '역할 미정',
    status: status === 'former' || status === 'touring' ? status : 'current',
    activeYears: activeYears || undefined,
    ...(/^\d{4}$/.test(deceased ?? '') ? { deceased: Number(deceased) } : {}),
    ...(status === 'former' && minor === '숨김' ? { minor: true } : {}),
  }))
}

export function parseTracks(value: string, current: Track[], bandName: string): Track[] {
  const usedIds = new Set<string>()
  return value.split(/\r?\n/).map((line) => line.split('|').map((item) => item.trim())).filter(([title]) => Boolean(title)).map(([title, youtubeInput, year, album, guide], index) => {
    const youtubeId = youtubeIdFromInput(youtubeInput)
    const existing = current.find((track) => track.youtubeId === youtubeId && youtubeId) ?? current.find((track) => track.title === title)
    const baseId = slugify(title) || `track-${index + 1}`
    let id = existing?.id ?? baseId
    while (usedIds.has(id)) id = `${baseId}-${index + 1}`
    usedIds.add(id)
    if (existing) {
      const videoChanged = existing.youtubeId !== youtubeId
      const { releaseType: _releaseType, ...kept } = existing
      return {
        ...kept,
        id,
        title,
        youtubeId,
        year: Number(year) || undefined,
        ...parseTrackAlbum(album),
        guide: guide || undefined,
        reviewStatus: videoChanged ? 'draft' : existing.reviewStatus,
        source: videoChanged ? {
          ...existing.source,
          url: youtubeTrackUrl(bandName, title, youtubeId),
          official: false,
          channelName: undefined,
          channelType: undefined,
          embedStatus: undefined,
          embedCheckedAt: undefined,
          note: '대표곡 외부 링크 변경됨 · 제목과 연결 대상 재검수 필요',
        } : existing.source,
      }
    }
    return {
      id,
      title,
      youtubeId,
      year: Number(year) || undefined,
      ...parseTrackAlbum(album),
      guide: guide || undefined,
      reviewStatus: 'draft',
      source: {
        label: `${title} — YouTube`,
        url: youtubeTrackUrl(bandName, title, youtubeId),
        publisher: 'YouTube',
        official: false,
        note: youtubeId ? 'Studio에서 추가한 대표곡 외부 링크 · 연결 대상 검수 필요' : '직접 영상이 없어 밴드명·곡명 YouTube 검색 링크를 사용합니다.',
      },
    }
  })
}

/** 시대별 분류 한 줄: 시대 | 세부장르 이름(쉼표) | 설명. 이름은 세부장르 id로 풀어 저장하고(plan P6-4),
 *  풀리지 않는 이름은 버리지 않고 `unresolved`로 돌려줘 화면이 경고하게 한다. */
export function parseEraTags(value: string, resolveSubgenre: (name: string) => string | undefined): { tags: BandEraTag[]; unresolved: string[] } {
  const unresolved: string[] = []
  const tags = value.split(/\r?\n/).map((line) => line.split('|').map((item) => item.trim())).filter(([era]) => eras.some((item) => item.id === era)).map(([era, names, note]) => {
    const subgenreIds: SubgenreId[] = []
    for (const name of splitList(names ?? '')) {
      const id = resolveSubgenre(name)
      if (!id) unresolved.push(name)
      else if (!subgenreIds.includes(id as SubgenreId)) subgenreIds.push(id as SubgenreId)
    }
    return { era: era as EraId, subgenreIds, ...(note ? { note } : {}) }
  })
  return { tags, unresolved }
}

export const eraTagsToText = (eraTags: BandEraTag[], subgenreName: (id: string) => string) => eraTags.map((tag) => [tag.era, tag.subgenreIds.map(subgenreName).join(', '), tag.note ?? ''].join(' | ')).join('\n')
