/**
 * StudioPage에서 떼어 낸 밴드 편집 구역들 (plan P6-5): 03 멤버·대표곡, 03B 음반·연표, 04 관계 연결, 운영 준비도.
 * 상태는 모두 StudioPage가 갖고, 여기서는 그리기와 입력 전달만 한다.
 */
import { useEffect, useId, useState } from 'react'
import { Check, ExternalLink, Plus, Save, Sparkles } from 'lucide-react'
import type { Band, MemberLinkType, Relation, RelationKind } from '../types/music'
import { memberLinkLabels, relationLabels } from '../lib/relationLabels'
import { albumsToText, membersToText, milestonesToText, parseAlbums, parseMembers, parseMilestones, parseTracks, parseTrivia, tracksToText, triviaToText } from '../lib/studioBandUtils'
import { YoutubeTrackFinder, type YoutubeCandidate } from './YoutubeTrackFinder'

/** 이름을 입력해 필터링하며 고르는 밴드 선택 입력. 목록은 알파벳순으로 정렬해 전달한다. */
export function BandPicker({ value, bands, onPick }: { value: string; bands: Band[]; onPick: (bandId: string) => void }) {
  const listId = useId()
  const currentName = bands.find((band) => band.id === value)?.name ?? ''
  const [text, setText] = useState(currentName)
  useEffect(() => setText(currentName), [currentName])
  const commit = (next: string) => {
    setText(next)
    const match = bands.find((band) => band.name.toLocaleLowerCase() === next.trim().toLocaleLowerCase())
    if (match && match.id !== value) onPick(match.id)
  }
  return (
    <>
      <input list={listId} value={text} placeholder="밴드 이름 검색" aria-label="관계 대상 밴드"
        onChange={(event) => commit(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={() => setText(currentName)} />
      <datalist id={listId}>{bands.map((band) => <option key={band.id} value={band.name} />)}</datalist>
    </>
  )
}

const officialChannelId = (band: Band) => band.sources.map((source) => source.publisher === 'YouTube' && source.official
  ? (source.externalId?.startsWith('UC') ? source.externalId : source.url.match(/channel\/(UC[\w-]{22})/)?.[1])
  : undefined).find(Boolean)

interface ContentProps {
  draft: Band
  selectedId: string
  tracksRevision: number
  change: (patch: Partial<Band>) => void
  onSelectYoutube: (trackId: string, candidate: YoutubeCandidate) => void
}

export function StudioMembersAndTracks({ draft, selectedId, tracksRevision, change, onSelectYoutube }: ContentProps) {
  return <>
    <section className="studio-form-section">
      <div className="studio-section-heading"><span>03</span><div><h3>멤버와 대표곡</h3><p>표 형식 대신 한 줄씩 입력하면 자동으로 구조화합니다.</p></div></div>
      <div className="studio-dual-fields">
        <label>멤버 <small>이름 | 역할 | current/former/touring | 활동연도 | 사망 연도(선택) | 숨김(선택, 과거 멤버를 더보기 안에 넣기)</small><textarea key={`${selectedId}-members`} defaultValue={membersToText(draft.members)} onBlur={(event) => change({ members: parseMembers(event.target.value) })} rows={8} /></label>
        <label>대표곡 <small>제목 | YouTube ID 또는 URL | 연도 | 앨범(없으면 싱글, 영화 음반은 사운드트랙: 이름) | 한 줄 감상 안내</small><textarea key={`${selectedId}-tracks-${tracksRevision}`} defaultValue={tracksToText(draft.tracks)} onBlur={(event) => change({ tracks: parseTracks(event.target.value, draft.tracks, draft.name) })} rows={8} placeholder="Paranoid | dQw4w9WgXcQ | 1970 | Paranoid | 압축적인 리프와 속도감에 주목" /></label>
      </div>
      {draft.tracks.length > 0 && <YoutubeTrackFinder bandName={draft.name} tracks={draft.tracks} onSelect={onSelectYoutube} channelId={officialChannelId(draft)} />}
    </section>

    <section className="studio-form-section">
      <div className="studio-section-heading"><span>03B</span><div><h3>음반·연표·그거 아세요?</h3><p>음반 목록·연도는 <code>scripts/collect-albums.ts</code>로 MusicBrainz에서 가져옵니다. 여기서는 입문 추천(*)과 한 줄 해설을 달고, 결성·멤버 변동·재결합 같은 사건을 적습니다.</p></div></div>
      <div className="studio-dual-fields">
        <label>음반 <small>제목 | 연도 | studio/ep/live/compilation | 입문 추천이면 * | 한 줄 해설</small><textarea key={`${selectedId}-albums`} defaultValue={albumsToText(draft.albums)} onBlur={(event) => change({ albums: parseAlbums(event.target.value, draft.albums) })} rows={8} placeholder="Master of Puppets | 1986 | studio | * | 스래시 메탈의 작곡 문법을 완성한 음반" /></label>
        <label>연표 <small>연도 | formed/lineup/hiatus/reunion/event/award | 내용</small><textarea key={`${selectedId}-milestones`} defaultValue={milestonesToText(draft.milestones)} onBlur={(event) => change({ milestones: parseMilestones(event.target.value, draft.milestones) })} rows={8} placeholder="1986 | lineup | 베이시스트 클리프 버턴이 투어 버스 사고로 사망" /></label>
        <label className="studio-grid-span">그거 아세요? <small>내용 | 출처 이름 | 출처 주소(https://…). 한 줄에 하나씩, 출처를 비우면 밴드의 위키백과 문서로 채웁니다. 출처는 밴드 화면에 보이지 않습니다.</small><textarea key={`${selectedId}-trivia`} defaultValue={triviaToText(draft.trivia)} onBlur={(event) => change({ trivia: parseTrivia(event.target.value, draft.trivia, draft.sources) })} rows={5} placeholder="밴드 이름은 신시사이저 이름에서 왔다." /></label>
      </div>
    </section>
  </>
}

interface RelationsProps {
  draft: Band
  suggestions: Array<{ band: Band; score: number; reason: string; mutual: boolean }>
  relationTargetBands: Band[]
  onAddRelation: (targetBandId?: string, note?: string, score?: number) => void
  onUpdateRelation: (index: number, patch: Partial<Relation>) => void
  onRemoveRelation: (index: number) => void
}

export function StudioRelationsEditor({ draft, suggestions, relationTargetBands, onAddRelation, onUpdateRelation, onRemoveRelation }: RelationsProps) {
  return (
    <section className="studio-form-section">
      <div className="studio-section-heading"><span>04</span><div><h3>관계 연결</h3><p>분류·태그·시대가 가까운 밴드를 후보로 추천합니다. 영향 관계는 출처 확인 뒤 승인하세요. 영향 관계의 설명을 비우면 카드 대신 "그 밖에 영향을 준/받은 밴드" 이름 목록에 들어갑니다.</p></div></div>
      <div className="studio-suggestions">
        <span><Sparkles size={15} /> 가까운 밴드 후보</span>
        {suggestions.map((item) => <button key={item.band.id} onClick={() => onAddRelation(item.band.id, undefined, item.score)}><strong>{item.band.name}</strong><small>{item.mutual ? '서로 가까움 · ' : ''}{item.reason} · 점수 {item.score}</small><Plus size={14} /></button>)}
      </div>
      <div className="studio-relations">
        {draft.relations.map((relation, index) => (
          <div key={`${relation.targetBandId}-${index}`} className="studio-relation-row">
            <BandPicker value={relation.targetBandId} bands={relationTargetBands} onPick={(bandId) => onUpdateRelation(index, { targetBandId: bandId })} />
            <select value={relation.kind} onChange={(event) => onUpdateRelation(index, { kind: event.target.value as RelationKind })}>{Object.entries(relationLabels).map(([kind, label]) => <option key={kind} value={kind}>{label}</option>)}</select>
            <select value={relation.strength} onChange={(event) => onUpdateRelation(index, { strength: Number(event.target.value) as 1 | 2 | 3 })}><option value={1}>약함</option><option value={2}>중간</option><option value={3}>강함</option></select>
            <input value={relation.note} onChange={(event) => onUpdateRelation(index, { note: event.target.value })} aria-label="관계 이유" placeholder={relation.kind === 'influenced-by' || relation.kind === 'influenced' ? '비워 두면 "그 밖에 영향을 준 밴드" 이름 목록에 들어갑니다' : '관계 이유'} />
            {relation.kind === 'member-link' && <div className="studio-relation-member">
              <select value={relation.linkType ?? 'moved'} onChange={(event) => onUpdateRelation(index, { linkType: event.target.value as MemberLinkType })} aria-label="멤버 연결 종류">{Object.entries(memberLinkLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
              <input defaultValue={(relation.people ?? []).join(', ')} onBlur={(event) => onUpdateRelation(index, { people: event.target.value.split(',').map((item) => item.trim()).filter(Boolean) })} placeholder="이어 주는 사람 (쉼표로 구분)" aria-label="이어 주는 사람" />
              <small>소리가 비슷하다는 뜻이 아닙니다. 상대 밴드 쪽 관계의 사람·종류도 같게 맞춰야 저장 검사를 통과합니다.</small>
            </div>}
            <button aria-label="관계 삭제" onClick={() => onRemoveRelation(index)}>×</button>
          </div>
        ))}
        <button className="studio-add-row" onClick={() => onAddRelation()}><Plus size={15} /> 직접 관계 추가</button>
      </div>
    </section>
  )
}

export function StudioReadiness({ checks, draftId, onSave }: { checks: Array<{ label: string; passed: boolean }>; draftId: string; onSave: () => void }) {
  const passed = checks.filter((check) => check.passed).length
  return (
    <section className="studio-readiness">
      <div><span>운영 준비도</span><strong>{passed}/{checks.length}</strong><p>초안은 저장할 수 있지만 공개 목록에는 나타나지 않습니다.</p></div>
      <ul>{checks.map((check) => <li key={check.label} className={check.passed ? 'is-passed' : ''}>{check.passed ? <Check size={14} /> : <span>○</span>}{check.label}</li>)}</ul>
      <div className="studio-final-actions"><a href={`./?studioPreview=1#band=${encodeURIComponent(draftId)}`} target="_blank" rel="noreferrer"><ExternalLink size={15} /> 상세 화면 미리보기</a><button onClick={onSave}><Save size={16} /> 저장</button></div>
    </section>
  )
}
