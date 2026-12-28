import { ArrowLeft, ChevronDown, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { taxonomyGenreById, taxonomyMoodById, taxonomySubgenreById } from '../data/taxonomy'
import { useSubgenreGuide } from '../data/subgenreGuide'
import type { Band } from '../types/music'
import type { GenreTaxonomyId, MoodId } from '../types/taxonomy'
import { BandCard } from './BandCard'
import { GenreGuide } from './GenreGuide'
import { SubgenreNote } from './SubgenreNote'

interface GenreExplorerPageProps {
  bands: Band[]
  genreId: GenreTaxonomyId
  subgenreId: string | 'all'
  moodId: MoodId | 'all'
  favoriteIds: string[]
  onBack: () => void
  /** 두 번째 인자: 지금 보이는 목록 순서(상세의 이전·다음 이동용). */
  onSelectBand: (band: Band, listIds?: string[]) => void
  onToggleFavorite: (bandId: string) => void
  onFilter: (patch: { subgenreId?: string | 'all'; moodId?: MoodId | 'all' }) => void
  onGlossary: () => void
  onSelectTrack: (band: Band, trackId: string) => void
}

export function GenreExplorerPage({ bands, genreId, subgenreId, moodId, favoriteIds, onBack, onSelectBand, onToggleFavorite, onFilter, onGlossary, onSelectTrack }: GenreExplorerPageProps) {
  const guide = useSubgenreGuide()
  const genre = taxonomyGenreById[genreId]
  const genreBands = bands.filter((band) => band.taxonomyV2?.primaryGenreId === genreId)
  const subgenreCounts = new Map<string, number>()
  for (const band of genreBands) {
    for (const id of band.taxonomyV2?.subgenreIds ?? []) subgenreCounts.set(id, (subgenreCounts.get(id) ?? 0) + 1)
  }
  const subgenres = [...subgenreCounts.entries()]
    .map(([id, count]) => ({ id, count }))
    .sort((a, b) => b.count - a.count || (taxonomySubgenreById[a.id]?.name ?? a.id).localeCompare(taxonomySubgenreById[b.id]?.name ?? b.id, 'ko'))
  const visible = genreBands.filter((band) => {
    const inSubgenre = subgenreId === 'all' || band.taxonomyV2?.subgenreIds.includes(subgenreId)
    const inMood = moodId === 'all' || (band.taxonomyV2?.moodScores[moodId] ?? 0) >= 2
    return inSubgenre && inMood
  }).sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const listIds = visible.map((band) => band.id)
  // 세부 장르는 많아서 기본으로 접어 둔다. 세부 장르로 걸러 들어온 경우(태그·용어 사전)에는 펼친 채로 시작한다.
  const [showSubgenres, setShowSubgenres] = useState(subgenreId !== 'all')
  const [lastGenreId, setLastGenreId] = useState(genreId)
  if (lastGenreId !== genreId) { setLastGenreId(genreId); setShowSubgenres(subgenreId !== 'all') }
  const activeSubgenre = subgenreId !== 'all' ? taxonomySubgenreById[subgenreId] : undefined
  const activeGuide = subgenreId !== 'all' ? guide?.[subgenreId] : undefined
  const bandById = new Map(bands.map((band) => [band.id, band]))
  return (
    <main id="top" className="catalog-page" tabIndex={-1} style={{ '--active-genre': genre.color } as React.CSSProperties}>
      <section className="catalog-hero shell">
        <button className="catalog-back" onClick={onBack}><ArrowLeft size={16} /> 이전 페이지</button>
        <span className="section-no">GENRE {String(genre.order).padStart(2, '0')}</span>
        <h1>{genre.name}</h1><p>{genre.description}</p><strong>{genre.vibeDescription}</strong>
      </section>
      <GenreGuide genre={genre} bands={bands} onSelectBand={onSelectBand} onGlossary={onGlossary} />
      <section className="catalog-controls shell" aria-label="장르 필터">
        <div className="filter-block"><span>세부 장르</span><div className="filter-chips"><button className={`subgenre-toggle ${showSubgenres ? 'is-open' : ''}`} aria-expanded={showSubgenres} onClick={() => setShowSubgenres((value) => !value)}>{showSubgenres ? '세부 장르 접기' : activeSubgenre ? `세부 장르: ${activeSubgenre.name}` : '세부 장르 보기'} <em>{subgenres.length}</em> <ChevronDown size={14} /></button>{showSubgenres && <><button className={subgenreId === 'all' ? 'active' : ''} onClick={() => onFilter({ subgenreId: 'all' })}>전체 <em>{genreBands.length}</em></button>{subgenres.map((item) => <button key={item.id} title={taxonomySubgenreById[item.id]?.description} className={`${subgenreId === item.id ? 'active' : ''} ${item.count >= 3 ? 'is-prominent' : ''}`} onClick={() => onFilter({ subgenreId: item.id })}>{taxonomySubgenreById[item.id]?.name ?? item.id} <em>{item.count}</em></button>)}</>}</div></div>
        <div className="filter-block"><span>빠른 분위기</span><div className="filter-chips"><button className={moodId === 'all' ? 'active' : ''} onClick={() => onFilter({ moodId: 'all' })}>전체</button>{genre.quickMoodIds.map((id) => <button key={id} className={moodId === id ? 'active' : ''} onClick={() => onFilter({ moodId: id })}>{taxonomyMoodById[id].name}</button>)}</div></div>
        {(subgenreId !== 'all' || moodId !== 'all') && <button className="filter-reset" onClick={() => onFilter({ subgenreId: 'all', moodId: 'all' })}><RotateCcw size={14} /> 필터 초기화</button>}
      </section>
      {activeSubgenre && activeGuide && <section className="subgenre-panel shell" aria-label={`${activeSubgenre.name} 설명`}>
        <h2>{activeSubgenre.name} <small>{activeSubgenre.englishName}</small></h2>
        <SubgenreNote entry={activeGuide} bandById={bandById} onSelectTrack={onSelectTrack} />
      </section>}
      <section className="catalog-results shell"><div className="result-heading"><h2>{visible.length}개의 밴드</h2></div>{visible.length ? <div className="band-grid">{visible.map((band, index) => <BandCard key={band.id} band={band} index={index} onSelect={(band) => onSelectBand(band, listIds)} isFavorite={favoriteIds.includes(band.id)} onToggleFavorite={onToggleFavorite} />)}</div> : <div className="empty-state"><p>이 좌표에는 아직 등록된 밴드가 없습니다.</p><button onClick={() => onFilter({ subgenreId: 'all', moodId: 'all' })}>필터 초기화</button></div>}</section>
    </main>
  )
}
