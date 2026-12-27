import type { Anpassung, Attr, Fernwaffe, Held, SktCol, Spielstand } from './types'
import { SKT_COLS, SKT_TABELLE } from './skt'

const rnd = (x: number) => Math.round(x + 1e-9)
export const attr = (h: Held, a: Attr) => h.eigenschaften[a].aktuell
/** Standardwert mit Anpassung (fester Wert ersetzt den Standard, Bonus kommt dazu). */
export const mitAnp = (a: Anpassung | undefined, std: number): number => (a?.fest ?? std) + (a?.bonus ?? 0)
export const wert = (h: Held, k: string, std: number): number => mitAnp(h.anpassungen?.[k], std)
/** Eigenschaft für Proben und TP/KK, mit Bonus. Steigerung, Höchstwerte und Grundwerte (LeP, AT-Basis …) rechnen mit dem gekauften Wert. */
export const eig = (h: Held, a: Attr): number => wert(h, 'E:' + a, attr(h, a))
/** TaW mit Bonus (Talente und Kampftalente). */
export const talentWert = (h: Held, t: { name: string; taw: number }): number => wert(h, 'T:' + t.name, t.taw)
/** Behinderung nach Rüstungsgewöhnung. */
export const effBeStd = (h: Held): number => Math.max(0, h.ruestung.be - h.ruestung.gewoehnung)
export const effBe = (h: Held): number => Math.max(0, wert(h, 'R:BE', effBeStd(h)))

export interface Abgeleitet {
  LeP: number; AuP: number; AsP: number; MR: number; INI: number
  ATB: number; PAB: number; FKB: number; Wundschwelle: number
}
/** Basiswerte nach DSA 4.1; Modifikator = Wert laut Bogen − Basis (aus Rasse/Kultur/Profession/Vorteile). */
export function basis(h: Held) {
  const v = (a: Attr) => attr(h, a)
  return {
    LeP: rnd((v('KO') + v('KO') + v('KK')) / 2),
    AuP: rnd((v('MU') + v('KO') + v('GE')) / 2),
    AsP: rnd((v('MU') + v('IN') + v('CH')) / 2),
    MR: rnd((v('MU') + v('KL') + v('KO')) / 5),
    INI: rnd((v('MU') + v('MU') + v('IN') + v('GE')) / 5),
    ATB: rnd((v('MU') + v('GE') + v('KK')) / 5),
    PAB: rnd((v('IN') + v('GE') + v('KK')) / 5),
    FKB: rnd((v('IN') + v('FF') + v('KK')) / 5),
    Wundschwelle: rnd(v('KO') / 2),
  }
}
/** Abgeleitete Werte samt Boni (`anpassungen`, Schlüssel „D:…“). */
export function abgeleitet(h: Held): Abgeleitet {
  const a = abgeleitetStd(h)
  if (h.anpassungen) for (const k of Object.keys(a) as (keyof Abgeleitet)[]) a[k] = wert(h, 'D:' + k, a[k])
  return a
}
export function abgeleitetStd(h: Held): Abgeleitet {
  const b = basis(h)
  const m = (k: string) => {
    const x = h.abgeleitet[k]
    return typeof x === 'object' ? x.mod : 0
  }
  // Von der App angelegte Helden hatten früher fest „4“ (Startwert bei KO 8): dort wird die Wundschwelle berechnet
  const w = h.abgeleitet.Wundschwelle, leer = (k: string) => { const x = h.abgeleitet[k]; return typeof x === 'object' && x.bogen === 0 }
  const fest = typeof w === 'number' && !(w === 4 && leer('LeP') && leer('AuP')) ? w : null
  const z = h.zukauf ?? { LeP: 0, AuP: 0, AsP: 0, MR: 0 }
  return {
    LeP: b.LeP + m('LeP') + z.LeP, AuP: b.AuP + m('AuP') + z.AuP, AsP: b.AsP + m('AsP') + z.AsP, MR: b.MR + m('MR') + z.MR,
    INI: b.INI + m('INI'), ATB: b.ATB + m('AT'), PAB: b.PAB + m('PA'), FKB: b.FKB + m('FK'),
    Wundschwelle: fest ?? b.Wundschwelle + m('Wundschwelle'),
  }
}

/** eBE-Ausdruck des Talents ('BE', 'BEx2', 'BE-2', '--', 'spez.') → Abzug auf den TaW. */
export function beAbzug(expr: string | null | undefined, be: number): number {
  if (!expr) return 0
  const e = expr.replace(/\s/g, '').toUpperCase()
  if (e === 'BE') return be
  let m = e.match(/^BEX(\d+)$/)
  if (m) return be * Number(m[1])
  m = e.match(/^BE-(\d+)$/)
  if (m) return Math.max(0, be - Number(m[1]))
  return 0
}

/** Fernkampfwert wie im Excel-Bogen: FK-Basis + TaW − eBE, +2 mit passender Waffenspezialisierung (ohne Wunden und Entfernung). */
export function fkWert(h: Held, w: Fernwaffe, be: number): number {
  const k = h.kampftalente.find(x => x.name === w.talent)
  return abgeleitet(h).FKB + (k ? talentWert(h, k) : 0) - beAbzug(w.be || k?.be, be) + (w.spez ? 2 : 0)
}

/** Nahkampf: Der Bogen verteilt die eBE je zur Hälfte auf AT (abgerundet) und PA (kaufmännisch gerundet). */
export const beNahkampf = (expr: string | null | undefined, be: number) => { const e = beAbzug(expr, be); return { at: Math.floor(e / 2), pa: Math.round(e / 2) } }

/** Kosten für die Steigerung auf `ziel` (pro Schritt) laut Steigerungstabelle. */
export function schrittKosten(col: SktCol, ziel: number): number {
  const i = SKT_COLS.indexOf(col)
  // Aktivierung („Akt.“) und Zeilen ≤ 0: Faktor × 5
  if (ziel <= 0) return SKT_TABELLE['0'][i] * 5
  return SKT_TABELLE[String(Math.min(ziel, 31))][i]
}
export function steigerKosten(col: SktCol, von: number, bis: number): number {
  let k = 0
  for (let w = von + 1; w <= bis; w++) k += schrittKosten(col, w)
  return k
}
/** Maximaler Talent-/Zauberwert: höchste Eigenschaft der Probe + 3 (DSA 4.1; mit Begabung + 5, hier nicht berücksichtigt). */
/** Probe-Eintrag normalisieren: „GE+MR“ → „GE“, „eign“ bleibt unbekannt (frei wählbare Eigenschaft). */
export const normProbe = (p: string): string => p.replace(/\+.*$/, '').replace(/\s/g, '').toUpperCase()
export function maxWert(h: Held, probe: string[]): number {
  const vals = probe.map(normProbe).filter((p): p is Attr => p in h.eigenschaften).map(p => attr(h, p))
  return vals.length ? Math.max(...vals) + 3 : 99
}

export interface ProbeErgebnis {
  wuerfe: number[]; werte: number[]; effTaw: number; verbraucht: number
  tap: number; tapStern: number; erfolg: boolean; kritisch: string | null
}
/** 3W20-Probe. `wuerfe` optional (Tests). Negative effektive TaW senken jede Eigenschaft. */
export function probe(eigenschaften: number[], taw: number, erschwernis = 0, wuerfe?: number[], rng: () => number = Math.random): ProbeErgebnis {
  const w = wuerfe ?? eigenschaften.map(() => 1 + Math.floor(rng() * 20))
  const eff = taw - erschwernis
  const senkung = eff < 0 ? -eff : 0
  const werte = eigenschaften.map(e => e - senkung)
  let verbraucht = 0
  w.forEach((d, i) => { verbraucht += Math.max(0, d - werte[i]) })
  const pool = Math.max(eff, 0)
  const tap = pool - verbraucht
  const ones = w.filter(d => d === 1).length
  const twenties = w.filter(d => d === 20).length
  let kritisch: string | null = null
  let erfolg = tap >= 0
  if (ones >= 3) { kritisch = 'Dreifach-1 (automatisch gelungen)'; erfolg = true }
  else if (ones === 2) { kritisch = 'Doppel-1 (automatisch gelungen)'; erfolg = true }
  if (twenties >= 3) { kritisch = 'Dreifach-20 (Patzer)'; erfolg = false }
  else if (twenties === 2) { kritisch = 'Doppel-20 (Patzer)'; erfolg = false }
  const tapStern = erfolg ? Math.max(1, Math.min(tap, Math.max(taw, 1))) : 0
  return { wuerfe: w, werte, effTaw: eff, verbraucht, tap, tapStern, erfolg, kritisch }
}

/** Eigenschaften: Startwert nach Generierung (inkl. Rasse/Kultur/Profession) = Gen. + Mod; Maximum = 1,5 × Startwert, aufgerundet. */
export function eigenschaftMax(e: { gen: number; mod: number }): number {
  return Math.ceil(1.5 * (e.gen + e.mod))
}
/** Eigenschaft im Bearbeiten-Modus setzen. Bei einem selbst angelegten, noch nicht gesteigerten Wert ist das der Startwert: „Gen.“ zieht mit
 *  (sonst bliebe das Maximum bei 12). Volle LeP/AuP bleiben voll. */
export function setzeEigenschaft(s: Spielstand, k: Attr, v: number): Spielstand {
  const e = s.held.eigenschaften[k]
  const start = !s.held.apGesamt && e.aktuell === e.gen + e.mod && !s.log.some(l => l.art === 'eigenschaft' && l.name === k)
  return mitVollemZustand(s, { ...s.held, eigenschaften: { ...s.held.eigenschaften, [k]: { ...e, aktuell: v, gen: start ? v - e.mod : e.gen } } })
}
/** Neue Werte übernehmen; waren LeP/AuP voll, bleiben sie es. */
export function mitVollemZustand(s: Spielstand, held: Held): Spielstand {
  const a = abgeleitet(s.held), n = abgeleitet(held), st = s.status
  return { ...s, held, status: { ...st, lep: st.lep === a.LeP ? n.LeP : st.lep, aup: st.aup === a.AuP ? n.AuP : st.aup } }
}
/** Punkte ändern: nie unter 0, Zugewinn höchstens bis zum Maximum. */
export const aendereZustand = (wert: number, d: number, max: number): number => (d > 0 ? Math.max(wert, Math.min(max, wert + d)) : Math.max(0, wert + d))
/** Eigenschaften werden immer in Spalte H gesteigert (Zeile = neuer Wert). */
export const EIGENSCHAFT_SKT: SktCol = 'H'
