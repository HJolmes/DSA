import type { Spielstand, SktCol, LogEntry } from './types'
import { schrittKosten } from './calc'
import { gleicherZauber, type ZauberEintrag } from './regeln'
import { effektiveSpalte, istBegabt, istUnfaehig, mitIds, verschiebe } from './steigerung'

const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
const eintrag = (s: Spielstand, ap: number, text: string, art: LogEntry['art'], name: string): LogEntry[] =>
  [...mitIds(s.log), { id: neueId(), t: new Date().toISOString(), text, ap, art, name }]

/** SF kaufen: AP werden abgezogen, SF in die Liste übernommen. */
export function kaufeSf(s: Spielstand, name: string, ap: number, notiz = ''): Spielstand | null {
  if (ap > s.apFrei || s.held.sf.includes(name)) return null
  return { ...s, held: { ...s.held, sf: [...s.held.sf, name] }, apFrei: s.apFrei - ap, apAusgegeben: s.apAusgegeben + ap, log: eintrag(s, ap, `SF ${name}${notiz ? ` (${notiz})` : ''}`, 'sf', name) }
}
export const spalteLinks = (col: SktCol, n: number): SktCol => verschiebe(col, -n)

/** Zauber lernen: Aktivierung (Zeile „Akt.“ = Faktor × 5) in der Steigerungsspalte, Start-ZfW 0. */
export function lerneZauber(s: Spielstand, z: ZauberEintrag, col: SktCol, haus: boolean): Spielstand | null {
  const fake = { name: z.name, merkmal: z.merkmale.join(', '), zfw: 0, skt: col, haus, probe: z.probe }
  const eff = effektiveSpalte(col, { begabt: istBegabt(s.held, 'zauber', fake), unfaehig: istUnfaehig(s.held, 'zauber', fake), se: false, methode: 'normal', von: 0 })
  const kosten = schrittKosten(eff.spalte, 0)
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
