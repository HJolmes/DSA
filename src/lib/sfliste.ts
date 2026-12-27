import { key, spalte, type Cells } from './xlsx'
import type { Held, SfPreis } from './types'
import type { Regeldaten, SfEintrag } from './regeln'

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()
const GRUPPEN: [RegExp, string][] = [[/^Kampf \(Waffenlos\)/, 'Waffenlos'], [/^Nahkampf$/, 'Nahkampf'], [/^Fernkampf$/, 'Fernkampf'], [/^Karmale/, 'Karmal'], [/^Allgemeine$/, 'Allgemein'], [/^Magische$/, 'Magisch'], [/^Elementaristen/, 'Elementarist'], [/^Nekromantie/, 'Nekromantie']]

/** Alle Sonderfertigkeiten des Excel-Bogens mit AP-Preis. Der Preis enthält Vergünstigungen, die der Bogen schon kennt (Akademische Ausbildung, verbilligte SF). */
export function leseSfListe(sf: Cells, andere: Cells, bereich = ''): SfPreis[] {
  const m = /!\$([A-Z]+)\$(\d+):\$[A-Z]+\$(\d+)/.exec(bereich), c0 = spalte(m?.[1] ?? 'FG')
  const preis = new Map<string, number>()
  for (let r = Number(m?.[2] ?? 4); r <= Number(m?.[3] ?? 239); r++) {
    const n = andere.get(key(c0, r))?.trim(), ap = Number(andere.get(key(c0 + 1, r)))
    if (n && ap > 0 && !preis.has(n)) preis.set(n, ap)
  }
  const l: SfPreis[] = []
  for (const [name, billig, teiler] of [['A', 'C', 'AC'], ['M', 'O', 'AR']]) {
    let g = ''
    for (let r = 11; r <= 200; r++) {
      const z = (c: string) => (sf.get(key(spalte(c), r)) ?? '').trim(), n = z(name)
      if (!n) continue
      const ap = preis.get(n)
      if (!ap) { g = GRUPPEN.find(([x]) => x.test(n))?.[1] ?? g; continue }
      if (l.some(x => x.n === n)) continue
      const t = Number(z(teiler))
      l.push({ n, g, ap: z(billig) && t > 0 ? Math.round(ap / t) : ap })
    }
  }
  return l
}

export interface SfAngebot extends SfEintrag { /** Preis aus dem eigenen Excel-Bogen, Vergünstigungen enthalten */ excel?: number }
/** Hat der Held die SF schon? „Rüstungsgewöhnung I (Lederharnisch)“ und „Kulturkunde: Mittelreich“ zählen zum Grundnamen. */
export const hatSf = (h: Held, name: string) => { const n = norm(name); return h.sf.some(x => { const y = norm(x); return y === n || y.startsWith(n + ' (') || y.startsWith(n + ':') }) }

/** Regeldaten und Liste des Excel-Bogens zusammengeführt; der Preis aus dem Bogen hat Vorrang. */
export function sfAngebot(h: Held, regeln: Regeldaten | null | undefined): SfAngebot[] {
  const ex = new Map((h.sfListe ?? []).map(x => [norm(x.n), x])), l: SfAngebot[] = []
  for (const e of regeln?.sf ?? []) { const k = norm(e.name).replace(/\*+$/, ''), x = ex.get(k); ex.delete(k); l.push(x ? { ...e, excel: x.ap } : e) }
  for (const x of ex.values()) l.push({ name: x.n, kategorie: x.g, kosten: `${x.ap} AP`, ap: x.ap, voraussetzungen: '', effekt: '', excel: x.ap })
  return l.sort((a, b) => a.name.localeCompare(b.name, 'de'))
}
