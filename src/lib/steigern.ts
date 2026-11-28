import type { Art, Spielstand, SktCol } from './types'
import { schrittKosten } from './calc'
import type { Attr } from './types'
import { gleicherZauber, type ZauberEintrag } from './regeln'
import { SKT_COLS } from './skt'

function liste(s: Spielstand, art: Exclude<Art, 'eigenschaft' | 'sf' | 'zauberneu'>) {
  return art === 'talent' ? s.held.talente : art === 'zauber' ? s.held.zauber : s.held.kampftalente
}
export function wert(s: Spielstand, art: Exclude<Art, 'sf' | 'zauberneu'>, name: string): number {
  if (art === 'eigenschaft') return s.held.eigenschaften[name as Attr].aktuell
  const x = liste(s, art).find(t => t.name === name) as { taw?: number; zfw?: number } | undefined
  return x ? (art === 'zauber' ? x.zfw! : x.taw!) : 0
}
function setze(s: Spielstand, art: Exclude<Art, 'sf' | 'zauberneu'>, name: string, delta: number): Spielstand {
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
export function steigere(s: Spielstand, art: Exclude<Art, 'sf' | 'zauberneu'>, name: string, col: SktCol): Spielstand | null {
  const kosten = schrittKosten(col, wert(s, art, name) + 1)
  if (s.apFrei < kosten) return null
  const n = setze(s, art, name, +1)
  return {
    ...n, apFrei: s.apFrei - kosten, apAusgegeben: s.apAusgegeben + kosten,
    log: [...s.log, { t: new Date().toISOString(), text: `${name} ${wert(s, art, name)} → ${wert(s, art, name) + 1}`, ap: kosten, art, name }],
  }
}
const eintrag = (s: Spielstand, ap: number, text: string, art: Art, name: string): Spielstand['log'] =>
  [...s.log, { t: new Date().toISOString(), text, ap, art, name }]

/** SF kaufen: AP werden abgezogen, SF in die Liste übernommen. */
export function kaufeSf(s: Spielstand, name: string, ap: number): Spielstand | null {
  if (ap > s.apFrei || s.held.sf.includes(name)) return null
  return { ...s, held: { ...s.held, sf: [...s.held.sf, name] }, apFrei: s.apFrei - ap, apAusgegeben: s.apAusgegeben + ap, log: eintrag(s, ap, `SF ${name}`, 'sf', name) }
}
/** Spalte um `n` nach links (billiger), mindestens A+. */
export function spalteLinks(col: SktCol, n: number): SktCol {
  return SKT_COLS[Math.max(0, SKT_COLS.indexOf(col) - n)]
}
/** Zauber lernen: Aktivierung (Zeile 0) in der Steigerungsspalte, Start-ZfW 0. */
export function lerneZauber(s: Spielstand, z: ZauberEintrag, col: SktCol, haus: boolean): Spielstand | null {
  const kosten = schrittKosten(col, 0)
  if (kosten > s.apFrei || s.held.zauber.some(x => gleicherZauber(x.name, z))) return null
  const name = z.name.charAt(0) + z.name.slice(1).toLowerCase()
  return {
    ...s, apFrei: s.apFrei - kosten, apAusgegeben: s.apAusgegeben + kosten,
    held: { ...s.held, zauber: [...s.held.zauber, {
      name, zfw: 0, skt: col, haus, merkmal: z.merkmale.join(', '), probe: z.probe, art: undefined,
      dauer: z.dauer, kosten: z.kosten, reichweite: z.reichweite, wirkungsdauer: z.wirkungsdauer,
    }] },
    log: eintrag(s, kosten, `Zauber ${name} gelernt`, 'zauberneu', name),
  }
}

/** Nimmt die letzte Steigerung zurück und erstattet die AP. */
export function zuruecknehmen(s: Spielstand): Spielstand {
  const last = s.log[s.log.length - 1]
  if (!last || !last.art || !last.name) return s
  if (last.art === 'sf' || last.art === 'zauberneu') {
    const held = last.art === 'sf'
      ? { ...s.held, sf: s.held.sf.filter(x => x !== last.name) }
      : { ...s.held, zauber: s.held.zauber.filter(x => x.name !== last.name) }
    return { ...s, held, apFrei: s.apFrei + last.ap, apAusgegeben: s.apAusgegeben - last.ap, log: s.log.slice(0, -1) }
  }
  const n = setze(s, last.art as Exclude<Art, 'sf' | 'zauberneu'>, last.name, -1)
  return { ...n, apFrei: s.apFrei + last.ap, apAusgegeben: s.apAusgegeben - last.ap, log: s.log.slice(0, -1) }
}
