type LineupMember = { name: string; status: string; activeYears?: string; minor?: boolean }

const lastYear = (value = '') => Math.max(0, ...(value.match(/\d{4}/g) ?? []).map(Number))

/**
 * 멤버를 "현재(또는 마지막) 라인업"과 "거쳐간 멤버"로 나눈다.
 * 해체한 밴드는 모두가 과거 멤버로 저장되어 있으므로, 밴드가 끝난 해까지 있던 사람을 마지막 라인업으로 본다.
 */
export function splitLineup<T extends LineupMember>(members: T[], activeYears: string): { lineup: T[]; past: T[] } {
  const present = members.filter((member) => member.status !== 'former')
  const ongoing = /현재|present/i.test(activeYears.split(',').at(-1) ?? '')
  if (present.length || ongoing) return { lineup: present, past: members.filter((member) => member.status === 'former') }
  const end = lastYear(activeYears)
  const atEnd = (member: T) => end > 0 && !member.minor && lastYear(member.activeYears) >= end
  return { lineup: members.filter(atEnd), past: members.filter((member) => !atEnd(member)) }
}
