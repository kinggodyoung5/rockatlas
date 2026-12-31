/**
 * 검색엔진과 공유용 정적 페이지 (plan P6-2).
 * - 밴드 페이지 `bands/<id>/`: 앱 상세와 같은 정보(소개·소리·멤버·대표곡·음반·이어진 밴드)를 HTML 본문으로.
 *   자동 이동은 하지 않는다 — JS 이동은 검색엔진이 리다이렉트로 보고, 이동 대상(`#band=`)은 해시가 지워져
 *   홈으로 합쳐지기 때문이다. 대신 "지도에서 보기" 버튼으로 앱 상세를 연다.
 * - 장르 페이지 `genres/<id>/`, sitemap.xml, robots.txt.
 */
import { splitLineup } from '../../src/lib/lineup.ts'

type Json = Record<string, any>

export interface SiteConfig { siteUrl: string; shareImagePath: string }

export const escapeHtml = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character)

const relationLabels: Record<string, string> = { 'influenced-by': '영향을 준 선배', influenced: '영향을 받은 후배', 'shared-scene': '같은 장면', 'sounds-like': '닮은 소리', 'member-link': '멤버로 이어짐' }
const commonsThumb = (original: string | undefined, width: number) => {
  const match = original?.match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f])\/([0-9a-f]{2})\/([^/?#]+)/)
  return match ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${match[1]}/${match[2]}/${match[3]}/${width}px-${match[3]}` : undefined
}

const pageStyle = `body{margin:0;background:#0b0b0d;color:#e9e6ec;font:16px/1.7 -apple-system,BlinkMacSystemFont,"Pretendard","Apple SD Gothic Neo","Malgun Gothic",sans-serif}
main{max-width:860px;margin:0 auto;padding:28px 20px 70px}a{color:#f08a5d}header a{color:#bdbac0;text-decoration:none;font-weight:800;letter-spacing:.08em}
h1{font-size:44px;line-height:1.1;margin:14px 0 6px}h2{font-size:20px;margin:34px 0 10px;border-top:1px solid #2a292e;padding-top:22px}
.eyebrow{color:var(--c,#e86335);font-weight:800;font-size:13px;letter-spacing:.06em}.facts{color:#a9a6ad;font-size:14px}.facts span+span::before{content:" · "}
figure{margin:18px 0}figure img{width:100%;max-height:440px;object-fit:cover;background:#17171a}figcaption{color:#8b888e;font-size:12px}
.cta{display:inline-block;margin:18px 0;padding:12px 18px;border:1px solid #e86335;color:#fff;text-decoration:none;font-weight:700}
ul{padding-left:20px}li{margin:4px 0}small{color:#8b888e}.tags span{display:inline-block;margin:0 6px 6px 0;padding:3px 9px;border:1px solid #2a292e;font-size:13px;color:#bdbac0}
footer{margin-top:40px;color:#8b888e;font-size:13px}`

function head(config: SiteConfig, title: string, description: string, canonical: string, image: string, extra = '') {
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <link rel="canonical" href="${canonical}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="ROCK ATLAS" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:url" content="${canonical}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:image" content="${escapeHtml(image)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(image)}" />
  <style>${pageStyle}</style>
${extra}</head>`
}

export function bandPageHtml(band: Json, context: { config: SiteConfig; bandById: Map<string, Json>; genreName?: string; genreColor?: string; subgenreNames: string[] }) {
  const { config, bandById } = context
  const id = String(band.id)
  const name = String(band.name)
  const summary = String(band.summary ?? '')
  const canonical = `${config.siteUrl}bands/${encodeURIComponent(id)}/`
  const image = band.image as Json | undefined
  const shareImage = String(image?.displayUrl ?? `${config.siteUrl}${config.shareImagePath}`)
  const pageImage = commonsThumb(image?.originalUrl, 960) ?? image?.displayUrl
  const members = (band.members ?? []) as Json[]
  const { lineup: current, past } = splitLineup(members as Array<Json & { name: string; status: string }>, String(band.activeYears ?? ''))
  const former = past.filter((member) => !member.minor)
  const minorFormer = past.filter((member) => member.minor)
  const tracks = (band.tracks ?? []) as Json[]
  const albums = (band.albums ?? []) as Json[]
  const relations = ((band.relations ?? []) as Json[]).filter((relation) => bandById.has(relation.targetBandId))
  // 설명이 없는 영향 관계는 이름만 언급된 밴드다. 화면과 같이 이름만 한 줄로 모은다.
  const isMention = (relation: Json) => (relation.kind === 'influenced-by' || relation.kind === 'influenced') && !String(relation.note ?? '').trim()
  const describedRelations = relations.filter((relation) => !isMention(relation))
  const relationLink = (relation: Json) => `<a href="../${encodeURIComponent(relation.targetBandId)}/">${escapeHtml(bandById.get(relation.targetBandId)?.name)}</a>`
  const mentionLine = (kind: string, title: string) => {
    const items = relations.filter((relation) => relation.kind === kind && isMention(relation))
    return items.length ? `<p><small>${title}</small> ${items.map(relationLink).join(', ')}</p>` : ''
  }
  const sources = (band.sources ?? []) as Json[]
  const sameAs = ['Wikipedia', 'Wikidata', 'MusicBrainz'].map((publisher) => sources.find((source) => source.publisher === publisher)?.url).filter(Boolean)
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'MusicGroup', name, url: canonical, description: summary,
    foundingDate: String(band.formed), ...(band.origin ? { foundingLocation: { '@type': 'Place', name: band.origin } } : {}),
    ...(context.genreName ? { genre: [context.genreName, ...context.subgenreNames] } : {}),
    ...(pageImage ? { image: pageImage } : {}),
    member: members.map((member) => ({ '@type': 'OrganizationRole', roleName: member.role, member: { '@type': 'Person', name: member.name }, ...(member.activeYears ? { description: member.activeYears } : {}) })),
    ...(sameAs.length ? { sameAs } : {}),
  }
  const memberLine = (member: Json) => `<li>${escapeHtml(member.name)} <small>${escapeHtml([member.role, member.activeYears, member.deceased ? `${member.deceased}년 별세` : ''].filter(Boolean).join(' · '))}</small></li>`
  const appLink = `../../#band=${encodeURIComponent(id)}`
  const credit = image?.credit as Json | undefined
  return `${head(config, `${name} — ROCK ATLAS`, summary, canonical, shareImage, `  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>\n`)}
<body>
<main style="--c:${escapeHtml(context.genreColor ?? '#e86335')}">
  <header><a href="../../">ROCK ATLAS</a></header>
  <p class="eyebrow">${escapeHtml(context.genreName ?? '')} / EST. ${escapeHtml(band.formed)}</p>
  <h1>${escapeHtml(name)}</h1>
  <p class="facts"><span>${escapeHtml(band.origin)}</span><span>${escapeHtml(band.activeYears)}</span></p>
  ${pageImage ? `<figure><img src="${escapeHtml(pageImage)}" alt="${escapeHtml(image?.alt ?? `${name} 밴드 사진`)}" loading="lazy" />${credit?.creator ? `<figcaption>사진: ${escapeHtml(credit.creator)} · ${escapeHtml(credit.license)}</figcaption>` : ''}</figure>` : ''}
  <p>${escapeHtml(summary)}</p>
  <a class="cta" href="${appLink}">지도에서 보기 — 히치하이킹·관계 지도</a>
  ${context.subgenreNames.length ? `<p class="tags">${context.subgenreNames.map((item) => `<span>#${escapeHtml(item)}</span>`).join('')}</p>` : ''}
  ${band.style ? `<h2>어떤 음악을 하나요?</h2><p>${escapeHtml(band.style)}</p>` : ''}
  ${tracks.length ? `<h2>대표곡</h2><ul>${tracks.map((track) => `<li><a href="${escapeHtml(track.source?.url ?? '#')}" rel="nofollow noopener">${escapeHtml(track.title)}</a> <small>${escapeHtml([track.album ?? (track.releaseType === 'single' ? '싱글' : undefined), track.year].filter(Boolean).join(' · '))}</small>${track.guide ? `<br />${escapeHtml(track.guide)}` : ''}</li>`).join('')}</ul>` : ''}
  ${albums.length ? `<h2>정규 음반</h2><ul>${albums.map((album) => `<li>${escapeHtml(album.year)} — ${escapeHtml(album.title)}${album.note ? ` <small>${escapeHtml(album.note)}</small>` : ''}</li>`).join('')}</ul><p><small>음반 목록과 발매 연도는 MusicBrainz 기준입니다.</small></p>` : ''}
  ${members.length ? `<h2>이 밴드의 사람들</h2><ul>${current.map(memberLine).join('')}</ul>${former.length ? `<p><small>거쳐간 멤버</small></p><ul>${former.map(memberLine).join('')}</ul>` : ''}${minorFormer.length ? `<details><summary>잠깐 함께한 멤버 ${minorFormer.length}명 더보기</summary><ul>${minorFormer.map(memberLine).join('')}</ul></details>` : ''}` : ''}
  ${relations.length ? `<h2>이어진 밴드</h2>${describedRelations.length ? `<ul>${describedRelations.map((relation) => `<li>${relationLink(relation)} <small>${escapeHtml(relationLabels[relation.kind] ?? '')}</small> — ${escapeHtml(relation.note)}</li>`).join('')}</ul>` : ''}${mentionLine('influenced-by', '그 밖에 영향을 준 밴드')}${mentionLine('influenced', '그 밖에 영향을 받은 밴드')}` : ''}
  <footer>ROCK ATLAS — 락의 세계를 여행하는 히치하이커를 위한 안내서. <a href="../../">지도 첫 화면</a></footer>
</main>
</body>
</html>
`
}

export function genrePageHtml(genre: Json, bands: Json[], context: { config: SiteConfig; subgenreName: (id: string) => string }) {
  const { config } = context
  const canonical = `${config.siteUrl}genres/${encodeURIComponent(genre.id)}/`
  const title = `${genre.displayName ?? genre.name} — ROCK ATLAS`
  const paragraphs = String(genre.history ?? '').split(/\n\s*\n/).map((text) => text.trim()).filter(Boolean)
  const appLink = `../../?view=genre&genre=${encodeURIComponent(genre.id)}`
  const jsonLd = { '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, url: canonical, description: genre.description, hasPart: bands.map((band) => ({ '@type': 'MusicGroup', name: band.name, url: `${config.siteUrl}bands/${encodeURIComponent(band.id)}/` })) }
  return `${head(config, title, String(genre.description ?? ''), canonical, `${config.siteUrl}${config.shareImagePath}`, `  <script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, '\\u003c')}</script>\n`)}
<body>
<main style="--c:${escapeHtml(genre.color ?? '#e86335')}">
  <header><a href="../../">ROCK ATLAS</a></header>
  <p class="eyebrow">GENRE · ${escapeHtml(genre.englishName)}</p>
  <h1>${escapeHtml(genre.name)}</h1>
  <p>${escapeHtml(genre.description)}</p>
  <a class="cta" href="${appLink}">지도에서 보기</a>
  ${paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join('')}
  <h2>수록 밴드 ${bands.length}팀</h2>
  <ul>${bands.map((band) => `<li><a href="../../bands/${encodeURIComponent(band.id)}/">${escapeHtml(band.name)}</a> <small>${escapeHtml(band.formed)} · ${escapeHtml((band.taxonomyV2?.subgenreIds ?? []).slice(0, 2).map(context.subgenreName).join(' · '))}</small></li>`).join('')}</ul>
  <footer>ROCK ATLAS — 락의 세계를 여행하는 히치하이커를 위한 안내서. <a href="../../">지도 첫 화면</a></footer>
</main>
</body>
</html>
`
}

export function sitemapXml(config: SiteConfig, entries: Array<{ path: string; lastmod?: string }>) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.map((entry) => `  <url><loc>${escapeHtml(`${config.siteUrl}${entry.path}`)}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod.slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`
}

export const robotsTxt = (config: SiteConfig) => `User-agent: *\nAllow: /\n\nSitemap: ${config.siteUrl}sitemap.xml\n`
