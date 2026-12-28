import type { SubgenreGuideEntry } from '../data/subgenreGuide'
import type { Band } from '../types/music'

interface SubgenreNoteProps {
  entry: SubgenreGuideEntry
  bandById: Map<string, Band>
  onSelectTrack: (band: Band, trackId: string) => void
}

/** 세부 장르 설명: 기본 설명 → 여담(흐린 상자) → 들어 볼 곡. 용어 사전과 장르 페이지가 같이 쓴다. */
export function SubgenreNote({ entry, bandById, onSelectTrack }: SubgenreNoteProps) {
  const listen = entry.listen.filter((item) => bandById.has(item.bandId))
  return (
    <div className="subgenre-note">
      <p className="subgenre-note-body">{entry.description}</p>
      {entry.aside && <p className="subgenre-note-aside"><b>여담</b>{entry.aside}</p>}
      {listen.length > 0 && (
        <div className="subgenre-note-listen">
          <span>들어 볼 곡</span>
          <ul>
            {listen.map((item) => {
              const band = bandById.get(item.bandId)!
              return <li key={`${item.bandId}-${item.trackId}`}><button onClick={() => onSelectTrack(band, item.trackId)}><strong>{band.name}</strong> 「{item.title}」</button></li>
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
