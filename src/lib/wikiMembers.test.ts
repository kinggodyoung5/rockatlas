import { describe, expect, it } from 'vitest'
import { compareMembers, readFormedYears, readWikiMembers, samePerson } from '../../scripts/lib/wikiMembers'

const acdc = `{{Infobox musical artist
| name = AC/DC
| current_members = * [[Angus Young]]
* [[Cliff Williams (bassist)|Cliff Williams]]<ref>{{cite web|title=x}}</ref>
* [[Stevie Young]]
| past_members = See [[List of AC/DC members]]
| website = x
}}
'''AC/DC''' ... [[Malcolm Young]]`

describe('위키백과 멤버 대조', () => {
  it('현재 멤버를 읽고, 별도 목록은 "없음"이 아니라 "다른 문서"로 알린다', () => {
    const wiki = readWikiMembers(acdc)
    expect(wiki.current).toEqual(['Angus Young', 'Cliff Williams', 'Stevie Young'])
    expect(wiki.past).toBeNull()
    expect(wiki.pastElsewhere).toBe(true)
  })

  it('빠진 현재 멤버, 뒤바뀐 상태, 문서에 없는 이름을 찾는다', () => {
    const result = compareMembers([
      { name: 'Angus Young', status: 'former' },
      { name: 'Malcolm Young', status: 'former' },
      { name: 'Mikael Dempsey', status: 'current' },
    ], readWikiMembers(acdc), acdc)
    expect(result.missingCurrent).toEqual(['Cliff Williams', 'Stevie Young'])
    expect(result.shouldBeCurrent).toEqual(['Angus Young'])
    expect(result.notInArticle).toEqual(['Mikael Dempsey'])
  })

  it('성만 같은 형제·예명은 다른 사람, 별명 차이는 같은 사람으로 본다', () => {
    expect(samePerson('Angus Young', 'Stevie Young')).toBe(false)
    expect(samePerson('Marky Ramone', 'Joey Ramone')).toBe(false)
    expect(samePerson('Dave Lombardo', 'David Lombardo')).toBe(true)
    expect(samePerson('Brian "Head" Welch', 'Brian Welch')).toBe(true)
  })
})

describe('readFormedYears', () => {
  it('정보상자와 첫머리의 결성 연도를 모두 읽는다', () => {
    expect(readFormedYears("{{Infobox musical artist\n| years_active = 2000–present\n| label = x\n}}\n'''The Subways''' are a band. Formed in 2002, they play.\n== History ==\nformed in 1990")).toEqual([2000, 2002])
  })
})
