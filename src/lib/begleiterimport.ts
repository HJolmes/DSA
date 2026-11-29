import type { Begleiter, Vertrauter, VWert } from './types'
import { key, type Cells } from './xlsx'
import { artVon } from './begleiter'
import { BEGLEITER_KATALOG, VERTRAUTEN_RITUALE } from './begleiterdaten'

const txt = (c: Cells, col: number, row: number) => (c.get(key(col, row)) ?? '').trim()
const n = (c: Cells, col: number, row: number) => { const x = Math.trunc(parseFloat(c.get(key(col, row)) ?? '')); return Number.isFinite(x) && x > 0 ? x : 0 }
/** Zeilen im Block „Vertrautentier und -Magie“ des Blatts „Eigenschaften“. */
const ZEILEN: [VWert, number][] = [['MU', 119], ['KL', 120], ['IN', 121], ['CH', 122], ['FF', 123], ['GE', 124], ['KO', 125], ['KK', 126], ['LE', 127], ['AE', 128], ['AU', 129], ['ATBiss', 131], ['ATAndere', 132], ['PA', 133], ['MR', 134], ['GS', 135]]

/** Liest den Vertrauten aus dem Excel-Blatt (Art A111, Rasse A115, Name A117, Anheben Spalte C, Zukauf Spalte G, Rituale A151–A160 mit Zukauf in G). Ohne Art: kein Vertrauter. */
export function leseVertrauter(eig: Cells, vorteile: string): Vertrauter | null {
  const art = txt(eig, 1, 111)
  if (!art || !artVon(art)) return null
  const v: Vertrauter = { art, name: txt(eig, 1, 117), macht: /machtvoller\s+vertrauter/i.test(vorteile), verbindung: {}, zukauf: {}, rituale: [] }
  const un = txt(eig, 1, 115); if (un) v.unterart = un
  for (const [w, r] of ZEILEN) {
    const c = n(eig, 3, r), g = n(eig, 7, r)
    if (c) v.verbindung[w] = c
    if (g) v.zukauf[w] = g
  }
  const lo = Math.trunc(parseFloat(eig.get(key(3, 137)) ?? '')); if (Number.isFinite(lo) && lo) v.lo = lo
  const rk = n(eig, 7, 136); if (rk) v.rkZukauf = rk
  const namen = new Set(VERTRAUTEN_RITUALE.map(r => r.name))
  const gratis: string[] = []
  for (let r = 151; r <= 160; r++) {
    const name = txt(eig, 1, r); if (!name || !namen.has(name)) continue
    if (txt(eig, 2, r).toLowerCase() === 'x') gratis.push(name)        // Spalte B: bei Generierung vorhanden (kostenlos)
    else if (txt(eig, 7, r) && !v.rituale.includes(name)) v.rituale.push(name)  // Spalte G: mit Vertrauten-AP gekauft
  }
  if (gratis.length) v.gratis = gratis
  return v
}

/** Tierische Begleiter aus dem Blatt „Ausrüstung“ (Name A52–A55, Art B52–B55). */
export function leseBegleiter(au: Cells): Begleiter[] {
  const arten = new Set(BEGLEITER_KATALOG.map(z => z[0]))
  const l: Begleiter[] = []
  for (let r = 52; r <= 55; r++) {
    const name = txt(au, 1, r), art = txt(au, 2, r)
    if (name || art) l.push({ name, art: arten.has(art) ? art : '', ...(art && !arten.has(art) ? { notizen: art } : {}) })
  }
  return l
}
