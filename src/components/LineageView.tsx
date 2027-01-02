import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { taxonomyGenreById } from '../data/taxonomy'
import type { Lineage, LineageItem } from '../lib/lineage'
import type { Band } from '../types/music'

/** 계보 보기 문구. Studio 디자인 패널(밴드 상세 › 이어진 밴드)에서 바꿀 수 있다. */
export interface LineageCopy {
  rootsTitle: string
  branchesTitle: string
  otherRootsTitle: string
  otherBranchesTitle: string
  membersTitle: string
  sceneTitle: string
  alikeTitle: string
  emptyRoots: string
  emptyBranches: string
  moreLabel: string
  lessLabel: string
}

export const defaultLineageCopy: LineageCopy = {
  rootsTitle: '영향을 준 밴드',
  branchesTitle: '영향을 받은 밴드',
  otherRootsTitle: '그 밖에 영향을 준 밴드',
  otherBranchesTitle: '그 밖에 영향을 받은 밴드',
  membersTitle: '같은 멤버가 거친 밴드',
  sceneTitle: '함께 활동한 밴드',
  alikeTitle: '소리가 닮은 밴드',
  emptyRoots: '기록된 밴드가 없습니다',
  emptyBranches: '기록된 밴드가 없습니다',
  moreLabel: '{n}팀 더 보기',
  lessLabel: '접기',
}

interface LineageViewProps {
  band: Band
  lineage: Lineage
  copy: LineageCopy
  onSelect: (band: Band) => void
}

/** 넓은 화면은 좌(영향을 준 밴드)·가운데·우(영향을 받은 밴드), 좁은 화면은 위에서 아래로 흐르는 한 줄. */
const WIDE_MIN = 760
/** 이름만 모은 목록에서 처음에 보여 줄 밴드 수 */
const NAME_LIMIT = 16
const allClosed = { roots: false, branches: false, otherRoots: false, otherBranches: false, scene: false, alike: false }
const genreColor = (band: Band) => taxonomyGenreById[band.taxonomyV2.primaryGenreId]?.color ?? '#6960af'

interface Line { d: string; side: 'root' | 'branch'; width: number }

export function LineageView({ band, lineage, copy, onSelect }: LineageViewProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(true)
  const [open, setOpen] = useState(allClosed)
  const [lines, setLines] = useState<Line[]>([])
  const limit = wide ? 8 : 3
  const roots = open.roots ? lineage.roots : lineage.roots.slice(0, limit)
  const branches = open.branches ? lineage.branches : lineage.branches.slice(0, limit)

  // 다른 밴드로 옮겨 가면 펼친 상태를 접는다.
  const [lastBand, setLastBand] = useState(band.id)
  if (lastBand !== band.id) { setLastBand(band.id); setOpen(allClosed) }

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const measure = () => {
      const isWide = box.clientWidth >= WIDE_MIN
      setWide(isWide)
      if (!isWide) { setLines([]); return }
      const origin = box.getBoundingClientRect()
      const star = box.querySelector<HTMLElement>('.lineage-star')?.getBoundingClientRect()
      if (!star) return
      const cy = star.top + star.height / 2 - origin.top
      const next: Line[] = []
      for (const side of ['root', 'branch'] as const) {
        const cards = [...box.querySelectorAll<HTMLElement>(`.lineage-col-${side} .lineage-card`)]
        cards.forEach((card, index) => {
          const rect = card.getBoundingClientRect()
          const y = rect.top + rect.height / 2 - origin.top
          const spread = (index - (cards.length - 1) / 2) * 6
          const [x1, y1, x2, y2] = side === 'root'
            ? [rect.right - origin.left, y, star.left - origin.left, cy + spread]
            : [star.right - origin.left, cy + spread, rect.left - origin.left, y]
          const bend = Math.max(40, (x2 - x1) * 0.45)
          next.push({ d: `M${x1} ${y1} C${x1 + bend} ${y1} ${x2 - bend} ${y2} ${x2} ${y2}`, side, width: Number(card.dataset.strength ?? 1) + 0.5 })
        })
      }
      setLines(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [band.id, roots.length, branches.length, wide])

  const gradientId = useMemo(() => `lineage-${band.id}`, [band.id])
  const card = (item: LineageItem) => (
    <button key={item.band.id} className="lineage-card" data-strength={item.relation.strength} style={{ '--planet': genreColor(item.band) } as React.CSSProperties} onClick={() => onSelect(item.band)}>
      <i aria-hidden="true" />
      <span className="lineage-card-head"><strong>{item.band.name}</strong><small>{item.band.formed}</small></span>
      {item.relation.note && <span className="lineage-card-note">{item.relation.note}</span>}
    </button>
  )
  const toggle = (key: keyof typeof allClosed, total: number, shown: number) => total > shown && (
    <button className="lineage-more" onClick={() => setOpen((value) => ({ ...value, [key]: !value[key] }))}>
      {open[key] ? copy.lessLabel : copy.moreLabel.replace('{n}', String(total - shown))}
    </button>
  )
  // 이름만 언급된 밴드는 설명 없이 이름만 모아 보여 준다.
  const others = (key: 'otherRoots' | 'otherBranches', title: string) => lineage[key].length > 0 && (
    <div className="lineage-others">
      <h4>{title}</h4>
      <div>{(open[key] ? lineage[key] : lineage[key].slice(0, NAME_LIMIT)).map((item) => <button key={item.band.id} onClick={() => onSelect(item.band)}>{item.band.name}</button>)}</div>
      {toggle(key, lineage[key].length, NAME_LIMIT)}
    </div>
  )

  // 영향 관계가 아닌 연결은 선 없이 아래에 따로 모은다.
  const sideLimit = wide ? 6 : 3
  const around = (key: 'scene' | 'alike', title: string) => lineage[key].length > 0 && (
    <div className="lineage-around">
      <h3>{title}</h3>
      <div>{(open[key] ? lineage[key] : lineage[key].slice(0, sideLimit)).map(card)}</div>
      {toggle(key, lineage[key].length, sideLimit)}
    </div>
  )

  return (
    <div ref={boxRef} className={`lineage ${wide ? 'is-wide' : 'is-narrow'}`}>
      {wide && (
        <svg className="lineage-lines" aria-hidden="true">
          <defs>
            <linearGradient id={`${gradientId}-root`} x1="0" x2="1"><stop offset="0" stopColor="var(--lineage-root)" /><stop offset="1" stopColor="var(--lineage-star)" /></linearGradient>
            <linearGradient id={`${gradientId}-branch`} x1="0" x2="1"><stop offset="0" stopColor="var(--lineage-star)" /><stop offset="1" stopColor="var(--lineage-branch)" /></linearGradient>
          </defs>
          {lines.map((line, index) => (
            <g key={index}>
              <path d={line.d} stroke={`url(#${gradientId}-${line.side})`} strokeOpacity=".4" strokeWidth={line.width} fill="none" />
              <path className="lineage-flow" d={line.d} strokeWidth={line.width + 1} fill="none" />
            </g>
          ))}
        </svg>
      )}
      <div className="lineage-col lineage-col-root">
        {(roots.length > 0 || !lineage.otherRoots.length) && <h3>{copy.rootsTitle}</h3>}
        {roots.length ? roots.map(card) : !lineage.otherRoots.length && <p className="lineage-empty">{copy.emptyRoots}</p>}
        {toggle('roots', lineage.roots.length, limit)}
        {others('otherRoots', roots.length ? copy.otherRootsTitle : copy.rootsTitle)}
      </div>
      <div className="lineage-center">
        <div className="lineage-star">
          <strong>{band.name}</strong>
          <small>{band.formed} · {taxonomyGenreById[band.taxonomyV2.primaryGenreId]?.name}</small>
        </div>
      </div>
      <div className="lineage-col lineage-col-branch">
        {(branches.length > 0 || !lineage.otherBranches.length) && <h3>{copy.branchesTitle}</h3>}
        {branches.length ? branches.map(card) : !lineage.otherBranches.length && <p className="lineage-empty">{copy.emptyBranches}</p>}
        {toggle('branches', lineage.branches.length, limit)}
        {others('otherBranches', branches.length ? copy.otherBranchesTitle : copy.branchesTitle)}
      </div>
      {lineage.members.length > 0 && (
        <div className="lineage-members">
          <h3>{copy.membersTitle}</h3>
          <div>
            {lineage.members.map((item) => (
              <button key={item.band.id} onClick={() => onSelect(item.band)} title={item.relation.note}>
                {item.relation.people?.length ? <strong>{item.relation.people.join(', ')}</strong> : null}
                <span>{item.band.name}</span>
                <small>{item.band.formed}</small>
              </button>
            ))}
          </div>
        </div>
      )}
      {around('scene', copy.sceneTitle)}
      {around('alike', copy.alikeTitle)}
    </div>
  )
}
