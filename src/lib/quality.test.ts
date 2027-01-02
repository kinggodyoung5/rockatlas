import { describe, expect, it } from 'vitest'
import { auditQuality, loadQualityInput } from '../../scripts/audit-quality'

const { bands, decisions, exceptions } = loadQualityInput()

/** 운영자가 한 번 찾아 준 오류 유형은 다시 배포되지 않게 여기서 막는다. 자세한 목록: npm run audit:quality */
describe('전체 밴드 품질 점검', { timeout: 30_000 }, () => {
  it('막는 유형의 오류가 없다', () => {
    const open = auditQuality(bands, decisions).filter((item) => item.level === 'block' && !exceptions[item.key])
    expect(open.map((item) => `${item.key} — ${item.message}`)).toEqual([])
  })

  it('실제로 오류를 잡아낸다', () => {
    const broken = structuredClone(bands)
    const metallica = broken.find((band) => band.id === 'metallica')!
    metallica.relations = metallica.relations.filter((relation) => !(relation.targetBandId === 'exodus' && relation.kind === 'member-link'))
    for (const band of broken.slice(0, 40)) if (band.relations[0]) band.relations[0].note = `${band.name} 멤버가 합류하기 전에 활동한 밴드다.`
    const checks = auditQuality(broken, decisions).filter((item) => !exceptions[item.key]).map((item) => item.check)
    expect(checks).toContain('member-link-missing')
    expect(checks).toContain('template-text')
  })

  it('남의 곡을 연주했다는 것만으로는 영향이 되지 않는다', () => {
    const broken = structuredClone(bands)
    const band = broken.find((item) => item.id === 'generation-axe')!
    band.relations.push({ targetBandId: 'deep-purple', kind: 'influenced-by', strength: 2, note: "공연에서 딥 퍼플의 'Highway Star'를 연주했다.", reviewStatus: 'reviewed' })
    expect(auditQuality(broken, decisions).map((item) => item.key)).toContain('cover-only:generation-axe<deep-purple')
  })

  it('발굴한 밴드가 영향에서 빠지거나, 글에 나온 밴드가 화면에 없으면 잡아낸다', () => {
    const keysWithout = (change: (relations: (typeof bands)[number]['relations']) => (typeof bands)[number]['relations']) => {
      const broken = structuredClone(bands)
      const band = broken.find((item) => item.id === 'theory-of-a-deadman')!
      band.relations = change(band.relations)
      return auditQuality(broken, decisions).map((item) => item.key)
    }
    expect(keysWithout((relations) => relations.map((item) => item.targetBandId === 'nickelback' ? { ...item, kind: 'shared-scene' as const } : item))).toContain('mentor-unmarked:nickelback|theory-of-a-deadman')
    expect(keysWithout((relations) => relations.filter((item) => item.targetBandId !== 'nickelback'))).toContain('mention-unlinked:theory-of-a-deadman>nickelback')
  })
})
