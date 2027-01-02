import { describe, expect, it } from 'vitest'
import { hitchhikingDirectionById, type HitchhikingDirectionId } from '../config/hitchhiking'
import { publicBands } from '../data/publicBands'
import type { Band } from '../types/music'
import type { MoodId, MoodScore } from '../types/taxonomy'
import { availableHitchhikingDirections, decodeJourney, describeJourneyShifts, directionComparison, directionEntrySignal, encodeJourney, journeyShifts, recommendHitchhikingBands, type JourneyStep } from './hitchhiking'

/** 308팀 전체를 도는 테스트라 느린 서버에서는 기본 제한(5초)을 넘길 수 있다. */
describe('히치하이킹 방향 추천', { timeout: 30_000 }, () => {
  const bandWithMoods = (moodScores: Partial<Record<MoodId, MoodScore>>): Band => ({
    ...publicBands[0],
    taxonomyV2: { ...publicBands[0].taxonomyV2!, moodScores },
  })

  it('모든 공개 밴드에서 노출 가능한 방향마다 서로 다른 후보 3개 이상을 만든다', () => {
    for (const band of publicBands) {
      const available = availableHitchhikingDirections(band, publicBands)
      expect(available.length, band.name).toBeGreaterThan(0)
      expect(available.length, band.name).toBeLessThanOrEqual(4)
      for (const { direction } of available) {
        const recommendations = recommendHitchhikingBands(band, publicBands, direction.id, { limit: 3 })
        expect(recommendations.length, `${band.name} / ${direction.label}`).toBe(3)
        expect(new Set(recommendations.map((item) => item.band.id)).size).toBe(3)
        expect(recommendations.some((item) => item.band.id === band.id)).toBe(false)
      }
    }
  })

  it('Children of Bodom에는 실제 분위기와 무관한 몽환·대중 방향을 노출하지 않는다', () => {
    const band = publicBands.find((item) => item.id === 'children-of-bodom')
    expect(band).toBeDefined()
    const directions = availableHitchhikingDirections(band!, publicBands).map((item) => item.direction.id)
    expect(directions).toEqual(expect.arrayContaining(['heavier', 'faster', 'grander']))
    expect(directions).not.toContain('dreamier')
    expect(directions).not.toContain('accessible')
    expect(directions).not.toContain('experimental')
  })

  it('방향 카드는 현재 밴드가 방향별 직접·조건부 진입 규칙을 충족할 때만 열린다', () => {
    for (const band of publicBands) {
      for (const { direction } of availableHitchhikingDirections(band, publicBands)) {
        expect(directionEntrySignal(band, direction), `${band.name} / ${direction.label}`).toBeGreaterThan(0)
      }
    }
  })

  it('Radiohead에서는 전자음악 점수만으로 그루비 방향이 열리지 않는다', () => {
    const band = publicBands.find((item) => item.id === 'radiohead')
    expect(band).toBeDefined()
    expect(band!.taxonomyV2?.moodScores['groovy-danceable'] ?? 0).toBe(0)
    const directions = availableHitchhikingDirections(band!, publicBands).map((item) => item.direction.id)
    expect(directions).not.toContain('groovier')
  })

  it('Travis에서는 떼창형 3점만으로 웅장한 방향이 열리지 않는다', () => {
    const band = publicBands.find((item) => item.id === 'travis')
    expect(band).toBeDefined()
    expect(band!.taxonomyV2?.moodScores['epic-cinematic'] ?? 0).toBe(0)
    expect(band!.taxonomyV2?.moodScores['anthemic-live'] ?? 0).toBe(3)
    const directions = availableHitchhikingDirections(band!, publicBands).map((item) => item.direction.id)
    expect(directions).not.toContain('grander')
  })

  it('인접한 보조 분위기 하나만으로 의미가 다른 방향을 열지 않는다', () => {
    const cases: Array<{ direction: HitchhikingDirectionId; isolated: Partial<Record<MoodId, MoodScore>>; direct: Partial<Record<MoodId, MoodScore>>; combined: Partial<Record<MoodId, MoodScore>> }> = [
      { direction: 'dreamier', isolated: { 'cosmic-psychedelic': 4 }, direct: { 'dreamy-ethereal': 3 }, combined: { 'cosmic-psychedelic': 4, 'slow-calm': 3 } },
      { direction: 'accessible', isolated: { 'anthemic-live': 5 }, direct: { 'bright-upbeat': 3 }, combined: { 'anthemic-live': 4, 'romantic-emotional': 3 } },
      { direction: 'experimental', isolated: { 'technical-complex': 5 }, direct: { 'experimental-weird': 3 }, combined: { 'technical-complex': 4, 'noisy-wall': 3 } },
      { direction: 'darker', isolated: { 'melancholic-lonely': 5 }, direct: { 'dark-gloomy': 3 }, combined: { 'melancholic-lonely': 4, 'cold-urban': 2 } },
      { direction: 'warmer', isolated: { 'romantic-emotional': 5 }, direct: { 'warm-comforting': 3 }, combined: { 'romantic-emotional': 4, 'hopeful-uplifting': 3 } },
      { direction: 'grander', isolated: { 'anthemic-live': 5 }, direct: { 'epic-cinematic': 3 }, combined: { 'anthemic-live': 4, 'massive-heavy': 3 } },
    ]

    for (const item of cases) {
      const direction = hitchhikingDirectionById[item.direction]
      expect(directionEntrySignal(bandWithMoods(item.isolated), direction), `${item.direction} / isolated`).toBe(0)
      expect(directionEntrySignal(bandWithMoods(item.direct), direction), `${item.direction} / direct`).toBeGreaterThan(0)
      expect(directionEntrySignal(bandWithMoods(item.combined), direction), `${item.direction} / combined`).toBeGreaterThan(0)
    }
  })

  it('더 무겁게는 강렬함이나 묵직함 중 하나만 3점이어도 다른 방향들과 같은 방식으로 열린다', () => {
    const direction = hitchhikingDirectionById.heavier
    expect(directionEntrySignal(bandWithMoods({ 'aggressive-heavy': 3 }), direction)).toBeGreaterThan(0)
    expect(directionEntrySignal(bandWithMoods({ 'massive-heavy': 3 }), direction)).toBeGreaterThan(0)
    expect(directionEntrySignal(bandWithMoods({ 'riff-solo-driven': 5 }), direction)).toBe(0)
  })

  it('같은 입력에는 항상 같은 순서의 후보를 반환한다', () => {
    const band = publicBands[0]
    const first = recommendHitchhikingBands(band, publicBands, 'dreamier').map((item) => item.band.id)
    const second = recommendHitchhikingBands(band, publicBands, 'dreamier').map((item) => item.band.id)
    expect(first).toEqual(second)
  })

  it('이미 방문한 밴드는 새 후보보다 뒤로 보낸다', () => {
    const band = publicBands[0]
    const first = recommendHitchhikingBands(band, publicBands, 'accessible', { limit: 5 })
    const revisited = recommendHitchhikingBands(band, publicBands, 'accessible', {
      visitedIds: first.slice(0, 3).map((item) => item.band.id),
      limit: 5,
    })
    expect(revisited.slice(0, 3).some((item) => first.slice(0, 3).some((original) => original.band.id === item.band.id))).toBe(false)
  })
})

describe('히치하이킹 개선 (P3-3)', () => {
  const byId = (id: string) => publicBands.find((item) => item.id === id)!

  it('Coldplay에서 "더 잔잔하게"가 열리고, 빠르거나 공격적인 밴드에는 열리지 않는다', () => {
    expect(availableHitchhikingDirections(byId('coldplay'), publicBands).map((item) => item.direction.id)).toContain('calmer')
    const calmer = hitchhikingDirectionById.calmer
    expect(directionEntrySignal({ ...publicBands[0], taxonomyV2: { ...publicBands[0].taxonomyV2!, moodScores: { 'warm-comforting': 4, 'romantic-emotional': 5, 'fast-driving': 4 } } }, calmer)).toBe(0)
    expect(directionEntrySignal(byId('metallica'), calmer)).toBe(0)
  })

  it('추천 이유에 출발 밴드 대비 차이와 이어지는 이유를 담는다', () => {
    const metallica = byId('metallica')
    const [first] = recommendHitchhikingBands(metallica, publicBands, 'heavier', { limit: 1 })
    expect(first.reasons[1]).toMatch(/^Metallica (대비 무게감 [+−]\d\.\d|만큼의 무게감)/)
    expect(first.reasons[2].length).toBeGreaterThan(2)
    expect(directionComparison(metallica, hitchhikingDirectionById.heavier, 1.24)).toBe('Metallica 대비 무게감 +1.2')
    expect(directionComparison(metallica, hitchhikingDirectionById.heavier, 0.1)).toBe('Metallica만큼의 무게감, 다른 결')
  })

  it('이미 지나온 밴드에 표시를 붙인다', () => {
    const band = byId('coldplay')
    const [first] = recommendHitchhikingBands(band, publicBands, 'calmer', { limit: 1 })
    const again = recommendHitchhikingBands(band, publicBands, 'calmer', { visitedIds: [first.band.id], limit: 200 })
    expect(again.find((item) => item.band.id === first.band.id)?.visited).toBe(true)
    expect(again[0].visited).toBe(false)
  })

  it('여정 요약은 출발점 대비 가장 크게 달라진 두 축을 말한다', () => {
    const shifts = journeyShifts(byId('coldplay'), byId('slayer'))
    expect(shifts).toHaveLength(2)
    expect(Math.abs(shifts[0].delta)).toBeGreaterThanOrEqual(Math.abs(shifts[1].delta))
    expect(shifts.find((item) => item.direction.id === 'accessible')?.delta).toBeLessThan(0)
    expect(describeJourneyShifts(shifts)).toMatch(/^\S+ [+−]\d\.\d, \S+ [+−]\d\.\d$/)
    expect(journeyShifts(byId('coldplay'), byId('coldplay'))).toEqual([])
  })
})

describe('히치하이킹 여정 주소', () => {
  it('방향을 포함한 경로를 안전하게 왕복한다', () => {
    const steps: JourneyStep[] = [
      { bandId: 'the-beatles' },
      { bandId: 'radiohead', via: 'experimental' },
      { bandId: 'slowdive', via: 'dreamier' },
    ]
    expect(decodeJourney(encodeJourney(steps))).toEqual(steps)
  })

  it('잘못된 밴드 ID와 방향은 버리거나 무시한다', () => {
    expect(decodeJourney('ok-band,../secret~heavier,next-band~unknown')).toEqual([
      { bandId: 'ok-band' },
      { bandId: 'next-band' },
    ])
  })
})
