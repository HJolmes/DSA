import type { Spielstand } from './types'
const KEY = 'dsa41-spielstand'
export function laden(): Spielstand | null {
  try { const s = localStorage.getItem(KEY); return s ? (JSON.parse(s) as Spielstand) : null } catch { return null }
}
export function speichern(s: Spielstand) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ }
}
/** Akzeptiert Spielstand oder Roh-Export (nur held/skt/sktCols). */
export function normalisieren(raw: any): Spielstand {
  if (!raw?.held || !raw?.skt || !raw?.sktCols) throw new Error('Ungültige Datei: held/skt/sktCols fehlen')
  const lep = raw.status?.lep ?? raw.held.abgeleitet?.LeP?.bogen ?? 0
  return {
    version: 1, held: raw.held, skt: raw.skt, sktCols: raw.sktCols,
    apFrei: raw.apFrei ?? 0, apAusgegeben: raw.apAusgegeben ?? 0,
    status: raw.status ?? {
      lep, aup: raw.held.abgeleitet?.AuP?.bogen ?? 0, asp: raw.held.abgeleitet?.AsP?.bogen ?? 0, wunden: 0,
    },
    log: raw.log ?? [],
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
