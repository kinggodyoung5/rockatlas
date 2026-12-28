import { useEffect, useState } from 'react'

/** 세부 장르 설명 한 칸 (용어 사전·장르 페이지). 기본 설명과 여담(논쟁·반론·부가 설명)을 나눠 쓴다. */
export interface SubgenreGuideEntry {
  description: string
  /** 여담: 범위 논쟁, 사람들이 제시하는 반론, 덧붙일 이야기. 없으면 비워 둔다. */
  aside?: string
  /** 이 카탈로그에서 들어 볼 곡. title은 화면 표시용이고 검증 스크립트가 실제 곡 제목과 맞춰 본다. */
  listen: Array<{ bandId: string; trackId: string; title: string }>
  sources: Array<{ label: string; url: string }>
  reviewStatus: 'draft' | 'reviewed'
}

export type SubgenreGuide = Record<string, SubgenreGuideEntry>

// 설명 글은 용어 사전과 장르 페이지에서만 쓰므로 메인 번들에 넣지 않고 처음 필요할 때 불러온다.
let pending: Promise<SubgenreGuide> | undefined
export function loadSubgenreGuide() {
  pending ??= import('./subgenreGuide.json').then((module) => (module.default as unknown as { entries: SubgenreGuide }).entries)
  return pending
}

export function useSubgenreGuide() {
  const [guide, setGuide] = useState<SubgenreGuide | null>(null)
  useEffect(() => {
    let alive = true
    void loadSubgenreGuide().then((value) => { if (alive) setGuide(value) })
    return () => { alive = false }
  }, [])
  return guide
}
