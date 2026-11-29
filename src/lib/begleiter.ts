import type { Begleiter, Held, Vertrauter, VWert } from './types'
import { steigerKosten } from './calc'
import { BEGLEITER_KATALOG, VERTRAUTENARTEN, VERTRAUTEN_RITUALE, type VertrautenArt, type VertrautenRitual } from './begleiterdaten'

/** Rechenregeln des Vertrautenblocks aus dem Excel-Heldenblatt (Blatt „Eigenschaften“, Zeilen 109–162). */
export const V_EIGENSCHAFTEN: VWert[] = ['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK']
export const V_WERTE: VWert[] = [...V_EIGENSCHAFTEN, 'LE', 'AE', 'AU', 'ATBiss', 'ATAndere', 'PA', 'MR', 'GS']
export const V_NAMEN: Record<VWert, string> = {
  MU: 'MU', KL: 'KL', IN: 'IN', CH: 'CH', FF: 'FF', GE: 'GE', KO: 'KO', KK: 'KK', LE: 'LE', AE: 'AE', AU: 'AU',
  ATBiss: 'AT Biss', ATAndere: 'AT Andere', PA: 'Ausweichen / PA', MR: 'MR', GS: 'GS',
}
/** Nur diese Werte lassen sich mit Vertrauten-AP zukaufen (Excel berechnet nur hier Kosten). */
export const V_ZUKAUF: VWert[] = [...V_EIGENSCHAFTEN, 'LE', 'AU', 'ATBiss', 'MR', 'GS']
/** Anheben bei der Verbindung (Spalte „Steigerung bei Verbindung“): Eigenschaften, LE, AE, AU. */
export const V_ANHEBEN: VWert[] = [...V_EIGENSCHAFTEN, 'LE', 'AE', 'AU']

export const artVon = (name?: string): VertrautenArt | undefined => VERTRAUTENARTEN.find(a => a.name === name)
const zahl = (x: number | null | undefined) => (typeof x === 'number' && Number.isFinite(x) ? x : 0)

/** Startwert der Art (Basiswert, Spalte B). null = die Art hat hier keinen Wert. */
export function startwert(art: VertrautenArt | undefined, w: VWert): number | null {
  if (!art) return null
  const v = (V_EIGENSCHAFTEN as string[]).includes(w) ? (art[w as keyof VertrautenArt] as [number | null, number | null])[0] : (art[w as keyof VertrautenArt] as number | null)
  return typeof v === 'number' ? v : null
}
/** Höchstwert der Art (nur Eigenschaften). */
export function artMax(art: VertrautenArt | undefined, w: VWert): number | null {
  if (!art || !(V_EIGENSCHAFTEN as string[]).includes(w)) return null
  const v = (art[w as keyof VertrautenArt] as [number | null, number | null])[1]
  return typeof v === 'number' ? v : null
}

export const leererVertrauter = (): Vertrauter => ({ art: '', name: '', macht: false, verbindung: {}, zukauf: {}, rituale: [] })

export const istMachtvoll = (h: Held) => h.vorteile.some(v => /machtvoller\s+vertrauter/i.test(v))

/** Kosten (AP) für das Anheben eines Werts bei der Verbindung (Excel: Spalten P und Q). */
export function anhebungKosten(art: VertrautenArt | undefined, w: VWert, c: number): number {
  if (!art || !c) return 0
  if (w === 'LE' || w === 'AE') return 5 * c
  if (w === 'AU') return 2 * c
  const b = zahl(startwert(art, w)), max = artMax(art, w)
  if (max !== null && b + c > max) return 2 * (max - b) + 5 * (b + c - max)
  return 2 * c
}
/** AP-Kosten der Verbindung: Grundpreis der Art (Machtvoller Vertrauter: 120, Bär 200) plus Anheben. */
export function bindungKosten(v: Vertrauter): number {
  const art = artVon(v.art)
  if (!art) return 0
  const grund = v.macht ? (art.name === 'Bär' ? 200 : 120) : zahl(art.ap)
  return grund + anhebungSumme(v)
}
export const anhebungSumme = (v: Vertrauter) => { const art = artVon(v.art); return V_ANHEBEN.reduce((s, w) => s + anhebungKosten(art, w, v.verbindung[w] ?? 0), 0) }

/** Startpunkt der Zukauf-Zählung (Excel: nur ab hier kostet jeder Schritt Spalte F der Steigerungstabelle). */
function zukaufStart(art: VertrautenArt, w: VWert, c: number): number {
  const b = zahl(startwert(art, w))
  if (w === 'LE') return c           // Excel zählt bei LE ab dem Anheben-Wert
  if (w === 'MR') return 0           // MR: ab 0
  if (w === 'ATBiss' || w === 'GS') return b
  return b + c                       // Eigenschaften und AU
}
export function zukaufKosten(v: Vertrauter, w: VWert): number {
  const art = artVon(v.art), g = v.zukauf[w] ?? 0
  if (!art || !g || !V_ZUKAUF.includes(w)) return 0
  const s = zukaufStart(art, w, v.verbindung[w] ?? 0)
  return steigerKosten('F', s, s + g)
}
/** Endwert = Start + Anheben + Zukauf. */
export function endwert(v: Vertrauter, w: VWert): number | null {
  const b = startwert(artVon(v.art), w)
  if (b === null) return null
  return b + (v.verbindung[w] ?? 0) + (v.zukauf[w] ?? 0)
}

export const ritualVon = (name: string): VertrautenRitual | undefined => VERTRAUTEN_RITUALE.find(r => r.name === name)
export const ritualGratis = (v: Vertrauter, name: string) => name === 'Zwiegespräch' || (v.art === 'Kröte' && name === 'Krötenschlag') || !!v.gratis?.includes(name)
export function ritualKosten(v: Vertrauter, name: string): number {
  if (ritualGratis(v, name)) return 0
  const r = ritualVon(name)
  if (!r) return 0
  if (name === 'Erster unter Gleichen' && v.macht) return 10   // Excel: Machtvoller Vertrauter 10 statt 20
  return zahl(r.ap)
}
/** Ritualliste inkl. der kostenlosen (Zwiegespräch, bei Kröte Krötenschlag). */
export function ritualeGelernt(v: Vertrauter): string[] {
  const l = new Set([...v.rituale, ...(v.gratis ?? [])])
  if (v.art) { l.add('Zwiegespräch'); if (v.art === 'Kröte') l.add('Krötenschlag') }
  return VERTRAUTEN_RITUALE.map(r => r.name).filter(n => l.has(n))
}
export const ritualSumme = (v: Vertrauter) => v.rituale.reduce((s, n) => s + ritualKosten(v, n), 0)

export interface VAp { gesamt: number; gesteigert: number; guthaben: number; zukauf: number; rituale: number }
/** Vertrauten-AP: ein Viertel der Gesamt-AP des Helden (gerundet); ausgegeben für Zukäufe und Rituale. */
export function vertrautenAp(h: Held, v: Vertrauter): VAp {
  const zukauf = V_ZUKAUF.reduce((s, w) => s + zukaufKosten(v, w), 0), rituale = ritualSumme(v)
  const gesamt = Math.round((h.apGesamt || 0) / 4)
  return { gesamt, gesteigert: zukauf + rituale, guthaben: gesamt - zukauf - rituale, zukauf, rituale }
}

/** Fehlermeldungen wie im Excel-Blatt (Spalte „Fehlermeldungen“). */
export function pruefe(v: Vertrauter): { global: string[]; wert: Partial<Record<VWert, string>> } {
  const art = artVon(v.art)
  const out: { global: string[]; wert: Partial<Record<VWert, string>> } = { global: [], wert: {} }
  if (!art) return out
  const c = (w: VWert) => v.verbindung[w] ?? 0, g = (w: VWert) => v.zukauf[w] ?? 0
  for (const w of V_EIGENSCHAFTEN) {
    const b = zahl(startwert(art, w)), max = artMax(art, w)
    if (max !== null && b + c(w) > max && !v.macht) out.wert[w] = 'Maximalwert überschritten'
    else if (Math.round((b + c(w)) * 1.5) < b + c(w) + g(w)) out.wert[w] = 'Gesamtwert zu hoch'
  }
  for (const w of ['LE', 'AU'] as VWert[]) {
    const b = zahl(startwert(art, w))
    if (c(w) > 3) out.wert[w] = 'Maximal 3 Punkte anheben'
    else if (Math.round(1.5 * (b + c(w))) < b + c(w) + g(w)) out.wert[w] = 'Maximalwert überschritten'
  }
  if (c('AE') > 3) out.wert.AE = 'Maximal 3 Punkte anheben'
  for (const w of ['ATBiss', 'ATAndere', 'PA', 'MR', 'GS'] as VWert[]) {
    const b = startwert(art, w)
    if (b !== null && b * 1.5 < b + g(w)) out.wert[w] = 'Maximalwert überschritten'
  }
  const summe = V_EIGENSCHAFTEN.reduce((s, w) => s + c(w), 0)
  if (summe > 20) { if (!v.macht) out.global.push('Maximal 20 Punkte für Anhebung'); else if (summe > 40) out.global.push('Maximal 40 Punkte für Anhebung') }
  return out
}

/** Feste Werte der Art ohne Steigerung. */
export function festeWerte(v: Vertrauter) {
  const art = artVon(v.art)
  if (!art) return null
  return { LO: 15 + (v.lo ?? 0), INI: art.INI, RS: art.RS, TPBiss: art.TPBiss, TPAndere: art.TPAndere, groesse: art.groesse }
}
/** Ritualkenntnis (Vertrautenmagie): Startwert 3; der Excel-Bogen berechnet dafür keine Kosten. */
export const ritualkenntnis = (v: Vertrauter) => (v.art ? 3 + (v.rkZukauf ?? 0) : null)

/** GP-Wert laut Excel: Art (GP_V) plus gelernte Rituale (je ROUNDUP(AP/50), Zwiegespräch/Krötenschlag 0). */
export function vertrautenGp(v: Vertrauter): number {
  const art = artVon(v.art)
  return zahl(art?.gp) + ritualeGelernt(v).reduce((s, n) => s + zahl(ritualVon(n)?.gp), 0)
}

// ---------- Tierische Begleiter (Blatt „Ausrüstung“) ----------
export const BEGLEITER_ARTEN = BEGLEITER_KATALOG.map(z => z[0])
export const begleiterZeile = (art: string) => BEGLEITER_KATALOG.find(z => z[0] === art)
export const begleiterNeu = (): Begleiter => ({ name: '', art: '' })
