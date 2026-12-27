import { eig, talentWert, wert as wert_ } from './calc'
import type { Attr, Held } from './types'
import type { SfEintrag } from './regeln'
import { ATTRS } from './types'

export interface Pruefung { text: string; status: 'ok' | 'fehlt' | 'unklar'; hinweis?: string }
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** Prüft die Voraussetzungen einer SF gegen den Helden: Eigenschaften („IN 12“), Talente/Zauber („Götter/Kulte 5“), andere SF („SF Finte“). Unbekanntes bleibt „unklar“ und wird nie als erfüllt behandelt. */
export function pruefeVoraussetzungen(text: string, h: Held, sfListe: SfEintrag[] = []): Pruefung[] {
  const teile = text.split(/[;,]|\boder\b/i).map(t => t.trim()).filter(t => t && t !== '–' && t !== '-')
  const sfNamen = [...h.sf, ...sfListe.map(s => s.name)].map(norm)
  return teile.map<Pruefung>(t => {
    const attr = /^(MU|KL|IN|CH|FF|GE|KO|KK)\s*(\d+)\b/i.exec(t)
    if (attr) {
      const a = attr[1].toUpperCase() as Attr, soll = Number(attr[2]), ist = eig(h, a)
      return ist >= soll ? { text: t, status: 'ok' } : { text: t, status: 'fehlt', hinweis: `${a} ${ist}, nötig ${soll}` }
    }
    const sfRef = /^(?:SF|Sonderfertigkeit)\s+(.+)$/i.exec(t)
    const name = sfRef ? sfRef[1] : t
    const wert = /^(.+?)\s+(?:min\.?\s*)?(\d+)\+?$/i.exec(name.replace(/^TaW\s+/i, ''))
    if (wert) {
      const n = norm(wert[1]), soll = Number(wert[2])
      const tal = h.talente.find(x => norm(x.name) === n) ?? undefined
      const z = h.zauber.find(x => norm(x.name).startsWith(n))
      const sp = h.sprachen.find(x => norm(x.name).startsWith(n))
      const ist = (tal && talentWert(h, tal)) ?? (z && wert_(h, 'Z:' + z.name, z.zfw)) ?? sp?.taw
      if (ist !== undefined) return ist >= soll ? { text: t, status: 'ok' } : { text: t, status: 'fehlt', hinweis: `${wert[1]} ${ist}, nötig ${soll}` }
      return { text: t, status: 'unklar', hinweis: 'Wert nicht gefunden, bitte prüfen' }
    }
    const n = norm(name)
    if (h.sf.some(x => norm(x) === n || norm(x).startsWith(n + ' ('))) return { text: t, status: 'ok' }
    if (sfNamen.includes(n) || sfRef) return { text: t, status: 'fehlt', hinweis: 'SF fehlt' }
    return { text: t, status: 'unklar', hinweis: 'Voraussetzung nicht automatisch prüfbar' }
  })
}
export const fehlend = (p: Pruefung[]) => p.filter(x => x.status === 'fehlt')

/** Preis bei „A AP (1.), B AP (weitere)“: erster Kauf A, jeder weitere B (gleicher Grundname, z. B. „Geländekunde (Wald)“). */
export function preisVorschlag(e: Pick<SfEintrag, 'name' | 'kosten' | 'ap'>, h: Held): { ap: number; hinweis: string } {
  const m = /(\d[\d.]*)\s*AP\s*\(1\.\)[^\d]*(\d[\d.]*)\s*AP\s*\((?:je\s*)?(?:weitere|folgende)/i.exec(e.kosten)
  const grund = norm(e.name.replace(/\s*\(.*\)\s*$/, '').replace(/\*+$/, ''))
  const schon = h.sf.filter(x => norm(x.replace(/\s*\(.*\)\s*$/, '')) === grund).length
  if (m) {
    const a = Number(m[1].replace(/\./g, '')), b = Number(m[2].replace(/\./g, ''))
    return schon > 0 ? { ap: b, hinweis: `weitere (${schon} vorhanden)` } : { ap: a, hinweis: 'erster Kauf' }
  }
  return { ap: e.ap ?? 0, hinweis: '' }
}

export interface Verbilligung { verbilligt: boolean; akademisch: boolean; se: boolean; tabu: boolean }
export const KEINE_VERBILLIGUNG: Verbilligung = { verbilligt: false, akademisch: false, se: false, tabu: false }
/** Faktoren aus der Vault (Verbilligte SF der Profession ½, Akademische Ausbildung ¾, SE ½, Tabu 1½); SE + verbilligt = ¼. Bitte mit dem Buch abgleichen. */
export function kostenMit(basis: number, v: Verbilligung): number {
  let f = 1
  if (v.verbilligt) f *= 0.5
  if (v.akademisch) f *= 0.75
  if (v.se) f *= 0.5
  if (v.tabu) f *= 1.5
  return Math.round(basis * f)
}
export { ATTRS }
