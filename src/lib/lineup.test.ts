import { describe, expect, it } from 'vitest'
import { splitLineup } from './lineup'

const former = (name: string, activeYears: string, minor = false) => ({ name, status: 'former', activeYears, minor })

describe('splitLineup', () => {
  it('해체한 밴드는 끝까지 있던 멤버를 마지막 라인업으로 보여 준다', () => {
    const { lineup, past } = splitLineup([former('A', '1987–1994'), former('B', '1990–1994'), former('C', '1988–1990'), former('D', '1994', true)], '1987–1994')
    expect(lineup.map((member) => member.name)).toEqual(['A', 'B'])
    expect(past.map((member) => member.name)).toEqual(['C', 'D'])
  })

  it('활동 중인 밴드는 저장된 현재·투어 멤버를 그대로 쓴다', () => {
    const { lineup, past } = splitLineup([{ name: 'A', status: 'current' }, { name: 'T', status: 'touring' }, former('B', '1990–2024')], '1990–현재')
    expect(lineup.map((member) => member.name)).toEqual(['A', 'T'])
    expect(past).toHaveLength(1)
  })
})
