import type { Spielstand } from './types'
/** Akzeptiert Spielstand oder Roh-Export (nur held/skt/sktCols). */
export function normalisieren(raw: any): Spielstand {
  if (!raw?.held?.eigenschaften || !raw?.held?.talente) throw new Error('Ungültige Datei: held/eigenschaften/talente fehlen')
  const lep = raw.status?.lep ?? raw.held.abgeleitet?.LeP?.bogen ?? 0
  return {
    version: 1, held: raw.held,
    apFrei: raw.apFrei ?? 0, apAusgegeben: raw.apAusgegeben ?? 0, lernmethode: raw.lernmethode,
    status: raw.status ?? {
      lep, aup: raw.held.abgeleitet?.AuP?.bogen ?? 0, asp: raw.held.abgeleitet?.AsP?.bogen ?? 0, wunden: 0,
    },
    log: raw.log ?? [],
    ...(raw.sicherung?.code ? { sicherung: { code: String(raw.sicherung.code) } } : {}),
    ...(raw.gruppe?.code ? { gruppe: { code: String(raw.gruppe.code), name: String(raw.gruppe.name ?? 'Gruppe') } } : {}),
  }
}
export function herunterladen(s: Spielstand) {
  const blob = new Blob([JSON.stringify(s, null, 1)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `${s.held.name.replace(/\W+/g, '_')}.json`
  a.click()
  URL.revokeObjectURL(a.href)
}
