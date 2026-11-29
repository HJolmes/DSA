import type { SfKorrektur } from './regeln'
import type { ZauberFormular } from './teilen'

/** Auswertung von OCR-Text (Foto/Scan einer Buchseite). Liefert nur einen Vorschlag: Nicht Erkanntes bleibt leer, alles muss mit dem Buch abgeglichen werden. */
const ATTRS = ['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK']
const OCR_FIX: Record<string, string> = { KI: 'KL', LN: 'IN', '1N': 'IN', IM: 'IN', FE: 'FF', GF: 'GE' }
const LABEL = /(?:^|[\n.;]|\s)\s*(Probe|Zauberdauer|Kosten|Reichweite|Wirkungsdauer|Zielobjekt|Ziel|Merkmale?|Komplexit[aä]t|Verbreitung|Repr[aä]sentationen?|Wirkung)\s*:/gi

const glatt = (t: string) => t.replace(/(\p{L})-\s*\n\s*(\p{L})/gu, '$1$2').replace(/\s+/g, ' ').trim()
export function bereinige(text: string): string { return text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim() }

/** Zerlegt Text an Zeilen wie „Probe: …“. Gibt Name (Text vor dem ersten Label) und Werte je Label zurück. */
export function zerlege(text: string): { kopf: string; felder: Record<string, string> } {
  const t = bereinige(text)
  const treffer = [...t.matchAll(LABEL)].map(m => ({ key: m[1].toLowerCase().replace('ä', 'a').replace(/^repr.*/, 'verbreitung').replace(/^zielobjekt$/, 'ziel').replace(/^merkmale$/, 'merkmal'), start: m.index! + m[0].lastIndexOf(m[1]), ende: m.index! + m[0].length }))
  const felder: Record<string, string> = {}
  treffer.forEach((m, i) => { const v = glatt(t.slice(m.ende, i + 1 < treffer.length ? treffer[i + 1].start : undefined)); if (v && !(m.key in felder)) felder[m.key] = v })
  return { kopf: treffer.length ? t.slice(0, treffer[0].start).trim() : t, felder }
}
const ersteZeile = (k: string) => (k.split('\n').map(x => x.trim()).filter(Boolean)[0] ?? '').replace(/[.:;,\s]+$/, '').slice(0, 80)

export function probeAus(text: string): string {
  const tok = (text.toUpperCase().match(/[A-Z0-9]{2}/g) ?? []).map(x => OCR_FIX[x] ?? x).filter(x => ATTRS.includes(x))
  return tok.length >= 3 ? tok.slice(0, 3).join('/') : text.trim()
}
export function parseZauberScan(text: string): Partial<ZauberFormular> {
  const { kopf, felder: f } = zerlege(text)
  const o: Partial<ZauberFormular> = {}
  const name = ersteZeile(kopf); if (name) o.name = name
  if (f.probe) o.probe = probeAus(f.probe)
  if (f.komplexitat) { const m = /[A-H]/i.exec(f.komplexitat); if (m) o.komplexitaet = m[0].toUpperCase() }
  if (f.merkmal) o.merkmale = f.merkmal.replace(/[.\s]+$/, '')
  if (f.zauberdauer) o.dauer = f.zauberdauer
  if (f.kosten) o.kosten = f.kosten
  if (f.reichweite) o.reichweite = f.reichweite
  if (f.wirkungsdauer) o.wirkungsdauer = f.wirkungsdauer
  if (f.ziel) o.ziel = f.ziel
  if (f.verbreitung) o.repraesentationen = f.verbreitung.replace(/[.\s]+$/, '')
  if (f.wirkung) o.wirkung = f.wirkung
  return o
}
export function parseSfScan(text: string): Partial<SfKorrektur> {
  const t = bereinige(text)
  const o: Partial<SfKorrektur> = {}
  const name = ersteZeile(t); if (name) o.name = name
  const ap = /(\d[\d.]*)\s*(?:AP|Abenteuerpunkte)\b/i.exec(t); if (ap) o.kosten = `${ap[1]} AP`
  const v = /Voraussetzungen?\s*:\s*([^\n]+(?:\n(?![A-ZÄÖÜ][a-zäöüß]+:)[^\n]+)*)/i.exec(t); if (v) o.voraussetzungen = glatt(v[1])
  const rest = t.split('\n').slice(1).join('\n').replace(/Voraussetzungen?\s*:[^\n]*/i, '')
  const w = glatt(rest); if (w) o.wirkung = w
  return o
}
