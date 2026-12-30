# 내용 보완 작업용 메모

기능 작업(P3 이후)이 끝난 뒤 한꺼번에 보완할 데이터·문장 작업 목록이다. 기능 작업 중에는 여기 항목을 건드리지 않고, 새로 발견한 보완거리만 아래에 덧붙인다.

- 작성: 2026-11-24 (P2-6 관계 보강 2차 직후)
- 수치 재측정: `npm run audit:relations`, `npm run validate:data` (경고 목록), 부록 C 명령(`docs/IMPROVEMENT_PLAN_2026-11.md`)
- 관계 추가 도구: `scripts/add-relations.ts` + 배치 파일 `scripts/data/relation-batches/*.json` (출처 URL 필수, 양방향 자동)

## 1. 출처 없는 영향 관계 — 2026-12-25 정리 완료

- 출처 없던 영향 관계 96쌍(양쪽 192건)을 한 쌍씩 위키백과·인터뷰 문장과 대조했다. 결과: 출처를 달아 유지 68, `sounds-like`(평론가 비교뿐) 14, `shared-scene`(투어·레이블·협업) 11, `member-link` 2(Deep Purple–Chickenfoot 조 새트리아니, Bon Jovi–Skid Row 데이브 세이보), 삭제 1(NIN → The Prodigy). 커버 한 곡만 근거였던 Lynyrd Skynyrd → Metallica도 삭제.
- 지금 영향 관계 177쌍은 모두 출처가 있다(계획서 목표 80%).
- **2026-12-30 2차 보강**: 위키백과 밴드 문서의 "영향" 문장을 훑어 511쌍을 추가했다(177 → 688쌍). 한 쌍이 멤버 연결과 영향을 함께 가질 수 있다. 영향을 준 밴드가 비어 있는 68팀은 문서에 카탈로그 밴드가 영향으로 나오지 않는 경우다(초기 밴드는 블루스·로큰롤 음악가가 뿌리).
- 남은 확인거리: 출처는 있지만 근거가 커버곡 중심인 영향 관계 — Metallica ← Thin Lizzy, Echo & the Bunnymen ← The Doors, Trivium ← Iron Maiden, Bauhaus ← David Bowie, Europe ← Thin Lizzy. 밴드가 직접 영향을 말한 문장을 찾아 보강하거나 낮춘다.
- 다시 뽑기: `node -e "const c=require('./src/data/catalog.json');for(const b of c.bands)for(const r of b.relations)if(r.kind.startsWith('influenc')&&!r.source?.url)console.log(b.id,r.kind,r.targetBandId)"`

## 2. 미검수 관계 — 2026-12-25 검수 완료

- `draft` 247건(157쌍: 같은 장면 101, 닮은 소리 56)을 한 쌍씩 확인해 모두 `reviewed`로 바꿨다. 남은 `draft` 0건.
- 고친 것: 자동 생성 문구("공통 요소: …") 15쌍을 사운드 설명으로 다시 씀, 한쪽이 잘린 설명 6쌍을 반대쪽 전체 문장·출처로 맞춤, 양쪽이 서로 다른 설명 정리(예: Bowie–Queen은 "Under Pressure" 협업으로 통일).
- 종류 변경: Suede–Oasis `sounds-like` → `shared-scene`(설명이 장면 서술), Rush–The Police `shared-scene` → `sounds-like`.
- 이번에는 `member-link`로 바꾸지 않았다. 4번 항목(멤버를 언급하는 `shared-scene` 고르기)에 남김.

## 3. 15자 미만 관계 설명 — 2026-12-30 완료

- 21쌍(양쪽 42건)을 기존 출처에 근거한 한 문장으로 다시 썼다. 15자 미만 0건.
- 문장으로 끝나지 않던 관계 설명 120건도 2026-12-30에 모두 문장으로 고쳤다(남은 것 0건).

## 4. 그 밖에 남은 것

- 관계 1개 41팀(주로 팝/소프트·인디). 카탈로그 안에 확인 가능한 연결 상대가 적으므로, 상대 밴드가 추가될 때 잇는다.
- 관계 0개 3팀: Rascal Flatts(수록 범위 자체를 운영자가 판단), Kings of Convenience, Semisonic.
- 멤버를 언급하는 `shared-scene` 관계(예: Metallica↔Exodus "Kirk Hammett가 합류") 중 `member-link`로 바꿀 것 고르기.

## 기능 작업 중 새로 발견한 보완거리

### 5. 무드 점수 검수 183팀 — 2026-12-30 완료 (미검수 0, 방향 1개 이하 0팀. 아래는 당시 메모)

- 도구: Studio **분류 검수 대기열**(같은 장르 밴드를 표로 나란히 놓고 점수 수정 → "검수 완료"), CLI `npm run audit:moods -- --queue`.
- 기준: `docs/TAXONOMY_V2_WORKFLOW.md` 8절(점수의 뜻, 무드별 기준 밴드).
- 2026-11-24 대기열: 표시 있는 밴드 96팀(같은 계열과 크게 다름 46, 3점 이상 무드 2개 이하 7, 방향 1개 이하 43, 장르 핵심 무드 없음 33).
- 대기열을 만들며 눈에 띈 의심 점수: Queen `riff-solo-driven` 0(브라이언 메이), Led Zeppelin `anthemic-live` 0, Iron Maiden `aggressive-heavy` 0, Black Sabbath `fast-driving` 0은 맞을 수 있으나 확인, Misfits `youth-rebellious` 0, Opeth `aggressive-heavy`·`massive-heavy` 0.
- 완료 조건(계획서): 공개 밴드 `taxonomyV2.reviewStatus` 전부 `reviewed`, 방향 1개뿐인 밴드 0팀.

### 6. 빠진 무드 점수 (2026-11-24 `npm run audit:mood-evidence` 판정)

점수가 0~1인데 근거(소개·소리 설명·대표곡 가이드 문장 / 세부장르 / 같은 계열 동료 평균)가 있는 무드 162건을 뽑아 하나씩 판단했다. 괄호는 제안 점수. 적용 전 운영자 확인.

**확실 — 2026-11-24 반영 완료 (28건, `scripts/apply-mood-fixes-2026-11.ts`)**
- 기타 리프와 솔로 중심: Queen(4, 브라이언 메이), Rage Against the Machine(5, 톰 모렐로), Children of Bodom(5, 알렉시 라이호), Bullet for My Valentine(5), Wintersun(4), Sepultura(4), Skid Row(4), Toto(4, 스티브 루카서), The Smashing Pumpkins(4), Manowar(3), Sabaton(3)
- 전자음과 신스: Linkin Park(4), Muse(4), Beck(4), Bad Omens(4), Neon Trees(3), Spiritbox(3)
- 춤추기 좋고 그루비한: Maroon 5(4), Rage Against the Machine(4), Blur(3, 'Girls & Boys')
- 청춘과 반항: Sum 41(4), Misfits(4)
- 강렬하고 공격적인: Opeth(3, 그로울) · 묵직하고 압도적인: Opeth(3), Sleep Token(4), Killswitch Engage(4)
- 떼창하고 싶은 공연장형: Royal Blood(4)
- 어쿠스틱하고 자연스러운: Korpiklaani(4, 아코디언·바이올린)

**그럴듯함 — 들어 보고 판단 (31건)**
- 리프·솔로(3): Sum 41, Blind Guardian, Rhapsody, Sonata Arctica, Venom, King Gizzard, Cage the Elephant, My Chemical Romance, Manic Street Preachers, Papa Roach, Shinedown, Suede, U2, The Police
- 전자음(3): Coldplay, Fall Out Boy, Alestorm(키타) · 그루비(3): Queen, Muse, Tame Impala
- 우주적·환각(3): Cream, Steppenwolf, The Verve, The Smashing Pumpkins
- 긴 곡 몰입(3): Deep Purple, Mercyful Fate, The Who
- 그 밖(3): Opeth 외 Epica 공격성, Nightwish 어두움, Architects·Behemoth 테크니컬, Nine Inch Nails 노이즈, Fleetwood Mac 몽환, The Kinks·American Authors·Ensiferum·The Cranberries·Rascal Flatts 어쿠스틱, Jimmy Eat World 밝음, Aerosmith 낭만, Green Day 웅장(American Idiot), Snow Patrol 잔잔, Kodaline 떼창, Queen 실험

**오탐 — 바꾸지 않음**: My Chemical Romance·The Used·The Fray·Ride 밝음, Beach House 노이즈, Red Hot Chili Peppers 어두움, Black Sabbath·Ozzy·King Diamond 속도, Pink Floyd 테크니컬, Metallica·Van Halen·Radiohead 낭만 등 — 글에 단어가 한 번 나오거나 세부장르가 일부 시기만 가리키는 경우.

### 7. P4 콘텐츠 (화면·입력란·검증은 2026-11-24에 완료, 내용 채우기는 여기로)

- **입문 추천 음반·해설**: **(2026-12-30 채움 · 음반이 있는 307팀 857장)** 음반 목록·연도는 MusicBrainz에서 자동으로 채웠다(`scripts/collect-albums.ts --apply`). 핵심 밴드부터 `essential`(3~5장)과 한 줄 `note`를 Studio "음반과 연표"에서 단다. 추천을 달면 상세 연표가 추천 음반만 먼저 보이고 "전체 디스코그래피 펼치기"가 생긴다.
- **연표 사건(`milestones`)**: **(2026-12-30 완료 · 307팀 820건, Twin XL만 비어 있음)** 결성·멤버 변동·활동 중단·재결합·수상. 출처 있는 것만.
- **대표곡 2곡뿐인 밴드** → 2026-12-30 완료(36팀에 77곡 추가, 모든 밴드 3곡 이상). 남은 것: 공식 표시(`source.official`) 비율 85% 이상 — Studio YouTube 찾기가 이제 공식 채널 업로드 목록을 먼저 본다.
- **대표곡 앨범명이 음반 목록에 없음** 경고(`validate:data`): 오타이거나 편집 음반·사운드트랙 수록곡. 앨범명을 고치거나 해당 음반을 `compilation`으로 추가.
- **소개·소리 설명 보강**: `summary` 90자 미만, `style` 90자 미만 밴드(계획서 부록 A-5, A-6). 목표 summary 120~220자, style 100~200자, 사실 중심 `~다`체, "…년 …에서 결성된 밴드로" 반복 피하기.
- **과거 멤버 보강·별세 표시**: **(2026-12-30 105팀에 353명 추가)** 2005년 이전 결성인데 과거 멤버 0명인 밴드(부록 A-8). 멤버 다섯째 칸에 사망 연도.
- **장르 해설**: **(2026-12-30 13편 모두 채움)** 13장르 `history`(3~5문단, 연도·기점 음반·출처), `starterBandIds`, `keyAlbums`, `featuredBandIds` — Studio 디자인 작업실 장르 카드 편집. 채우면 장르 페이지 "이 장르 이야기 / 여기서 시작하세요 / 핵심 음반"과 시작 화면 "3팀 고르기"에 쓰인다.
- **세부장르 정의**: 140개 `description`(한두 문장) — Studio "세부장르 정의". 용어 사전(`?view=glossary`)과 장르 칩 툴팁에 쓰인다.
- **알고 계셨나요(`trivia`)**: **(2026-12-30 완료 · 305팀, Generation Axe·Nothing But Thieves·Behemoth는 근거를 찾지 못해 비움)** 출처 필수. 채워진 밴드에만 표시된다.

- **빠진 핵심 멤버** **(완료)**(2026-12-30 멤버 검수 중 발견): KISS(에릭 카, 브루스 큘릭, 비니 빈센트), Deep Purple(스티브 모스). 활동 연도 확인 뒤 추가.

## 보류한 결정

- **밴드 항목 번호 (`RA-0182`)** — 계획서 P5-6. 2026-11-26 운영자 보류. 도입하면 `catalog.json`에 `entryNo`를 고정 저장(추가 순서로 0001~, 삭제 번호 재사용 없음)하고 상세 화면·공유에 표시한다.
