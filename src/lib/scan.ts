import type { SfKorrektur } from './regeln'
import type { ZauberFormular } from './teilen'

/** Auswertung von OCR-Text (Foto/Scan einer Buchseite). Liefert nur einen Vorschlag: Nicht Erkanntes bleibt leer, alles muss mit dem Buch abgeglichen werden. */
const ATTRS = ['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK']
const OCR_FIX: Record<string, string> = { KI: 'KL', LN: 'IN', '1N': 'IN', IM: 'IN', FE: 'FF', GF: 'GE' }
// Zusätzlich Abschnittsmarken des Buchs, die einen Wert beenden (Technik, Modifikationen und Varianten, Reversalis, Antimagie)
const LABEL = /(?:^|[\n.;]|\s)\s*(Probe|Zauberdauer|Kosten|Reichweite|Wirkungsdauer|Zielobjekt|Ziel|Merkmale?|Komplexit[aä]t|Verbreitung|Repr[aä]sentationen(?:\s+und\s+Verbreitung)?|Repr[aä]sentation|Wirkung|Technik|Modifikationen\s+und\s+Varianten|Reversalis|Antimagie)\s*:/gi
const AUFZ = /[©®€@●◐◑○•»«¢¤§]/g   // Aufzählungszeichen des Buchs, von der Erkennung als Sonderzeichen gelesen
const ABSCHNITT = new Set(['technik', 'modifikationen', 'reversalis', 'antimagie'])

const glatt = (t: string) => t.replace(AUFZ, ' ').replace(/(\p{L})-\s*\n\s*(\p{L})/gu, '$1$2').replace(/\s+/g, ' ').trim()
export function bereinige(text: string): string { return text.replace(/\r/g, '').replace(AUFZ, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim() }

/** Zerlegt Text an Zeilen wie „Probe: …“. Gibt Name (Text vor dem ersten Label) und Werte je Label zurück. */
export function zerlege(text: string): { kopf: string; felder: Record<string, string> } {
  const t = bereinige(text)
  const treffer = [...t.matchAll(LABEL)].map(m => ({ key: m[1].toLowerCase().replace(/\s.*$/, '').replace('ä', 'a').replace(/^repr.*/, 'verbreitung').replace(/^zielobjekt$/, 'ziel').replace(/^merkmale$/, 'merkmal'), start: m.index! + m[0].lastIndexOf(m[1]), ende: m.index! + m[0].length }))
  const felder: Record<string, string> = {}
  treffer.forEach((m, i) => { const v = glatt(t.slice(m.ende, i + 1 < treffer.length ? treffer[i + 1].start : undefined).split(/\n\s*\n/)[0]); /* Leerzeile = Absatz- oder Spaltenende */ if (v && !(m.key in felder) && !ABSCHNITT.has(m.key)) felder[m.key] = m.key === 'wirkung' ? v : putze(v) })
  return { kopf: treffer.length ? t.slice(0, treffer[0].start).trim() : t, felder }
}
const ersteZeile = (k: string) => (k.split('\n').map(x => x.trim()).filter(Boolean)[0] ?? '').replace(/[.:;,\s]+$/, '').slice(0, 80)

/** Entfernt Erkennungsmüll am Ende eines Werts (Reste der Nachbarspalte, Randsymbole): einzelne Kleinbuchstaben, „Ba“, „7”“, „+12“, „<>“. */
export function putze(v: string): string {
  const w = v.trim().split(/\s+/)
  const muell = (t: string) => !/[\p{L}\d]/u.test(t) || /^[a-zäöü]{1,2}$/.test(t) || /^[A-Z][a-z]$/.test(t) || /^[A-Z]$/.test(t) || /^[+#]\d+$/.test(t) || /^\d+[”"'’]$/.test(t) || /^[\]}{>|]/.test(t)
  while (w.length > 1 && muell(w[w.length - 1])) w.pop()
  return w.join(' ').replace(/^[\]}{>|]\s*/, '')
}
export function probeAus(text: string): string {
  const t = text.replace(/\(.*$/, '').replace(/[|.,;]+/g, ' ').trim()
  const teile = t.split(/[\s/]+/).filter(Boolean).slice(0, 3).map(x => { const u = x.toUpperCase(); return OCR_FIX[u] ?? (ATTRS.includes(u) ? u : /^[A-ZÄÖÜ]{4,}$/.test(u) ? u : '') })
  return teile.length === 3 && teile.every(Boolean) ? teile.join('/') : (text.match(/[A-Z]{2}/g) ?? []).length >= 3 ? (t.toUpperCase().match(/[A-Z0-9]{2}/g) ?? []).map(x => OCR_FIX[x] ?? x).filter(x => ATTRS.includes(x)).slice(0, 3).join('/') : text.trim()
}
/** Name: letzte sinnvolle Zeile vor „Probe:“ (Titel der Seite); Störzeichen und Einzelbuchstaben werden entfernt. */
function nameVorProbe(text: string): string {
  const z = bereinige(text).split('\n').map(x => x.trim())
  const i = z.findIndex(x => /^Probe\s*:/i.test(x))
  if (i <= 0) return ''
  for (let k = i - 1; k >= 0; k--) {
    const w = z[k].replace(/[^\p{L}\s'’-]/gu, ' ').split(/\s+/).filter(x => x.length > 1)
    if (w.join('').length >= 4) return w.join(' ').slice(0, 80)
  }
  return ''
}
export function parseZauberScan(text: string): Partial<ZauberFormular> {
  const { kopf, felder: f } = zerlege(text)
  const o: Partial<ZauberFormular> = {}
  const name = nameVorProbe(text) || ersteZeile(kopf); if (name) o.name = name
  if (f.probe) o.probe = probeAus(f.probe)
  if (f.komplexitat) { const m = /[A-H]/i.exec(f.komplexitat); if (m) o.komplexitaet = m[0].toUpperCase() }
  if (f.merkmal) o.merkmale = f.merkmal.replace(/[.\s]+$/, '')
  if (f.zauberdauer) o.dauer = f.zauberdauer
  if (f.kosten) o.kosten = f.kosten
  if (f.reichweite) o.reichweite = f.reichweite
  if (f.wirkungsdauer) o.wirkungsdauer = f.wirkungsdauer
  if (f.ziel) o.ziel = f.ziel
  if (f.verbreitung) o.repraesentationen = f.verbreitung.replace(/[.\s]+$/, '')
  if (f.wirkung) o.wirkung = f.wirkung.replace(/\s+Modifikationen und Varianten:.*$/i, '')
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
