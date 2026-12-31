import { describe, expect, it } from 'vitest'
import { albumsToText, membersToText, milestonesToText, parseAlbums, parseMembers, parseMilestones, parseTracks, parseTrivia, tracksToText, triviaToText } from './studioBandUtils'

describe('Studio 한 줄 입력 (P4)', () => {
  it('음반: 추천 표시·해설을 읽고, 같은 제목+연도의 출처는 지킨다', () => {
    const source = { label: 'MB', url: 'https://musicbrainz.org/release-group/x', publisher: 'MusicBrainz' as const }
    const parsed = parseAlbums('Ride the Lightning | 1984 | studio\nMaster of Puppets | 1986 | studio | * | 스래시 작곡 문법의 완성\n잘못된 줄', [{ title: 'Master of Puppets', year: 1986, type: 'studio', source }])
    expect(parsed).toEqual([
      { title: 'Ride the Lightning', year: 1984, type: 'studio' },
      { title: 'Master of Puppets', year: 1986, type: 'studio', essential: true, note: '스래시 작곡 문법의 완성', source },
    ])
    expect(parseAlbums(albumsToText(parsed), parsed)).toEqual(parsed)
  })

  it('연표: 모르는 종류는 event로, 연도순 정렬', () => {
    const parsed = parseMilestones('1986 | lineup | 클리프 버턴 사망\n1981 | ??? | 결성')
    expect(parsed.map((item) => [item.year, item.type])).toEqual([[1981, 'event'], [1986, 'lineup']])
    expect(parseMilestones(milestonesToText(parsed))).toEqual(parsed)
  })

  it('멤버: 다섯째 칸의 사망 연도를 읽는다', () => {
    const members = parseMembers('Cliff Burton | 베이스 | former | 1982–1986 | 1986\nJames Hetfield | 보컬, 기타 | current | 1981–현재')
    expect(members[0].deceased).toBe(1986)
    expect(members[1].deceased).toBeUndefined()
    expect(parseMembers(membersToText(members))).toEqual(members)
  })

  it('멤버: 여섯째 칸의 숨김은 과거 멤버에만 적용하고 왕복해도 유지된다', () => {
    const members = parseMembers('A | 드럼 | former | 1984 | | 숨김\nB | 베이스 | current | 1981–현재 | | 숨김\nC | 기타 | former')
    expect(members.map((member) => member.minor)).toEqual([true, undefined, undefined])
    expect(parseMembers(membersToText(members))).toEqual(members)
  })

  it('연표: 문장만 고치면 출처를 이어 쓴다', () => {
    const source = { label: 'W', url: 'https://en.wikipedia.org/wiki/X', publisher: 'Wikipedia' as const }
    expect(parseMilestones('1981 | formed | 로스앤젤레스에서 결성', [{ year: 1981, type: 'formed', text: '결성', source }])[0].source).toEqual(source)
  })

  it('그거 아세요?: 출처를 비우면 위키백과로 채우고, 왕복해도 그대로다', () => {
    const wiki = { label: 'X — Wikipedia', url: 'https://en.wikipedia.org/wiki/X', publisher: 'Wikipedia' as const, accessedAt: '2026-12-30' }
    const parsed = parseTrivia('이름은 악기에서 왔다.\n인터뷰에서 밝혔다. | 인터뷰 | https://example.com/a\n', [], [wiki])
    expect(parsed).toEqual([
      { text: '이름은 악기에서 왔다.', source: wiki },
      { text: '인터뷰에서 밝혔다.', source: { label: '인터뷰', url: 'https://example.com/a', publisher: 'Editorial' } },
    ])
    expect(parseTrivia(triviaToText(parsed), parsed, [wiki])).toEqual(parsed)
  })

  it('대표곡: 싱글·사운드트랙 표시가 왕복해도 남고, 앨범을 적으면 풀린다', () => {
    const base = { reviewStatus: 'draft' as const, source: { label: 'Y', url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', publisher: 'YouTube' as const, official: true } }
    const tracks = [
      { ...base, id: 'a', title: 'A', youtubeId: 'aaaaaaaaaaa', releaseType: 'single' as const },
      { ...base, id: 'b', title: 'B', youtubeId: 'bbbbbbbbbbb', album: 'Film', releaseType: 'soundtrack' as const },
    ]
    const parsed = parseTracks(tracksToText(tracks), tracks, 'X')
    expect(parsed.map((track) => [track.releaseType, track.album])).toEqual([['single', undefined], ['soundtrack', 'Film']])
    expect(parseTracks('A | aaaaaaaaaaa | | Real Album', tracks, 'X')[0]).toMatchObject({ album: 'Real Album' })
    expect(parseTracks('A | aaaaaaaaaaa | | Real Album', tracks, 'X')[0].releaseType).toBeUndefined()
  })
})
