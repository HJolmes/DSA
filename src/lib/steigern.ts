import type { Art, Spielstand, SktCol } from './types'
import { schrittKosten } from './calc'
import type { Attr } from './types'

function liste(s: Spielstand, art: Exclude<Art, 'eigenschaft'>) {
  return art === 'talent' ? s.held.talente : art === 'zauber' ? s.held.zauber : s.held.kampftalente
}
export function wert(s: Spielstand, art: Art, name: string): number {
  if (art === 'eigenschaft') return s.held.eigenschaften[name as Attr].aktuell
  const x = liste(s, art).find(t => t.name === name) as { taw?: number; zfw?: number } | undefined
  return x ? (art === 'zauber' ? x.zfw! : x.taw!) : 0
}
function setze(s: Spielstand, art: Art, name: string, delta: number): Spielstand {
  const h = s.held
  if (art === 'eigenschaft') {
    const e = h.eigenschaften[name as Attr]
    return { ...s, held: { ...h, eigenschaften: { ...h.eigenschaften, [name]: { ...e, aktuell: e.aktuell + delta, zukauf: e.zukauf + delta } } } }
  }
  const m = <T extends { name: string }>(arr: T[], f: (t: T) => T) => arr.map(t => (t.name === name ? f(t) : t))
  if (art === 'talent') return { ...s, held: { ...h, talente: m(h.talente, t => ({ ...t, taw: t.taw + delta })) } }
  if (art === 'zauber') return { ...s, held: { ...h, zauber: m(h.zauber, t => ({ ...t, zfw: t.zfw + delta })) } }
  return { ...s, held: { ...h, kampftalente: m(h.kampftalente, t => ({ ...t, taw: t.taw + delta })) } }
}
/** Steigert um 1. Gibt null zurück, wenn AP nicht reichen. */
export function steigere(s: Spielstand, art: Art, name: string, col: SktCol): Spielstand | null {
  const kosten = schrittKosten(col, wert(s, art, name) + 1)
  if (s.apFrei < kosten) return null
  const n = setze(s, art, name, +1)
  return {
    ...n, apFrei: s.apFrei - kosten, apAusgegeben: s.apAusgegeben + kosten,
    log: [...s.log, { t: new Date().toISOString(), text: `${name} ${wert(s, art, name)} → ${wert(s, art, name) + 1}`, ap: kosten, art, name }],
  }
}
/** Nimmt die letzte Steigerung zurück und erstattet die AP. */
export function zuruecknehmen(s: Spielstand): Spielstand {
  const last = s.log[s.log.length - 1]
  if (!last || !last.art || !last.name) return s
  const n = setze(s, last.art, last.name, -1)
  return { ...n, apFrei: s.apFrei + last.ap, apAusgegeben: s.apAusgegeben - last.ap, log: s.log.slice(0, -1) }
}
