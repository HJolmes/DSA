/**
 * Regeldaten aus der DSA-Vault (https://github.com/dhaim-svg/dsa-vault): Zauber- und SF-Listen.
 * Die Daten werden erst im Browser des Nutzers geladen und dort gespeichert. Sie sind nicht Teil dieses Repos.
 */
export const QUELLE = { owner: 'dhaim-svg', repo: 'dsa-vault', branch: 'master' }
const API = `https://api.github.com/repos/${QUELLE.owner}/${QUELLE.repo}`
const RAW = (sha: string, pfad: string) => `https://raw.githubusercontent.com/${QUELLE.owner}/${QUELLE.repo}/${sha}/${pfad}`

export interface ZauberEintrag {
  name: string; alternativ?: string; probe: string[]; komplexitaet: string; merkmale: string[]
  kosten: string; dauer: string; reichweite: string; wirkungsdauer: string; ziel: string
  repraesentationen: Record<string, number>; quelle: string; wirkung: string
  /** Nur bei Buch-Korrekturen: */
  probeZusatz?: string; varianten?: Variante[]; schaden?: SchadenRegel; buch?: boolean
}
/** Buchwerte zu einer Sonderfertigkeit (aus den eigenen Korrekturen). */
export interface SfKorrektur { name: string; wirkung: string; kosten?: string; voraussetzungen?: string; quelle?: string }
export interface Variante { name: string; zuschlag?: string; abZfW?: number; text?: string }
/** Schadensregel eines Zaubers: art = LeP (mit Rüstung/Wunden), AuP (SP(A), keine Rüstung/Wunden), direkt (an LeP, ohne Rüstung/Wunden). */
export interface SchadenRegel { vergleich?: boolean; formel: string; art?: 'LeP' | 'AuP' | 'direkt'; ignoriertRs?: boolean; wuerfelMaxZfw?: boolean; hinweis?: string }
export interface SfEintrag { name: string; kategorie: string; kosten: string; ap: number | null; voraussetzungen: string; effekt: string; typ?: string }
export interface Regeldaten {
  typ: 'regeldaten'; version: string; geladen: string; quelle: string
  zauber: ZauberEintrag[]; sf: SfEintrag[]
  /** Nur im zusammengeführten Bestand: Buchwerte zu SF aus den Korrekturen. */
  sfKorrekturen?: SfKorrektur[]
}

// ---------- Parser (rein, getestet) ----------
export function frontmatter(md: string): { fm: Record<string, unknown>; body: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(md)
  if (!m) return { fm: {}, body: md }
  const fm: Record<string, unknown> = {}
  let key = ''
  for (const line of m[1].split(/\r?\n/)) {
    const li = /^\s+-\s+(.*)$/.exec(line)
    const kv = /^(\s*)([^\s:][^:]*):\s*(.*)$/.exec(line)
    if (li && key) { (fm[key] as unknown[]) = [...((fm[key] as unknown[]) ?? []), unq(li[1])]; continue }
    if (kv && kv[1].length === 0) { key = kv[2]; fm[key] = kv[3] === '' ? [] : unq(kv[3]); continue }
    if (kv && key) { // verschachtelt (Repräsentationen)
      const o = (Array.isArray(fm[key]) ? {} : fm[key]) as Record<string, unknown>
      o[kv[2]] = unq(kv[3]); fm[key] = o
    }
  }
  return { fm, body: m[2] }
}
const unq = (s: string) => s.trim().replace(/^["'](.*)["']$/, '$1')

export function parseZauber(md: string): ZauberEintrag | null {
  const { fm, body } = frontmatter(md)
  if (fm.typ !== 'zauber' || !fm.name) return null
  const rep: Record<string, number> = {}
  if (fm['repräsentationen'] && !Array.isArray(fm['repräsentationen'])) {
    for (const [k, v] of Object.entries(fm['repräsentationen'] as Record<string, string>)) rep[k] = Number(v)
  }
  const wirkung = /##\s*Wirkung\s*\r?\n([\s\S]*?)(?=\r?\n##\s|$)/.exec(body)?.[1].trim() ?? ''
  const s = (k: string) => (typeof fm[k] === 'string' ? (fm[k] as string) : '')
  return {
    name: s('name'), alternativ: s('alternativname') && s('alternativname') !== '—' ? s('alternativname') : undefined,
    probe: s('probe').split('/').map(x => x.trim()).filter(Boolean),
    komplexitaet: s('komplexität'), merkmale: Array.isArray(fm.merkmale) ? (fm.merkmale as string[]) : [],
    kosten: s('kosten'), dauer: s('zauberdauer'), reichweite: s('reichweite'), wirkungsdauer: s('wirkungsdauer'), ziel: s('zielobjekt'),
    repraesentationen: rep, quelle: [s('quelle'), s('seite') && 'S. ' + s('seite')].filter(Boolean).join(' '), wirkung,
  }
}

const strip = (s: string) => s.replace(/\*\*/g, '').replace(/\\\*/g, '*').trim()
const apAus = (s: string): number | null => {
  const m = /(\d[\d.]*)\s*(?:AP)?/.exec(s.replace(/\*\*/g, ''))
  return m ? Number(m[1].replace(/\./g, '')) : null
}
/** Liest SF aus Markdown-Tabellen mit Spalten SF + (AP-)Kosten (+ Voraussetzungen/Effekt/Typ). Überschrift (##) = Kategorie. */
export function parseSfTabellen(md: string): SfEintrag[] {
  const out: SfEintrag[] = []
  let kat = ''
  let cols: string[] | null = null
  for (const line of md.split(/\r?\n/)) {
    const h = /^#{2,3}\s+(.*)$/.exec(line)
    if (h) { kat = strip(h[1]); cols = null; continue }
    if (!line.startsWith('|')) { if (cols && line.trim() === '') cols = null; continue }
    const cells = line.replace(/^\||\|\s*$/g, '').split('|').map(c => c.trim())
    if (/^[-:\s|]+$/.test(line)) continue
    if (!cols) {
      const low = cells.map(c => strip(c).toLowerCase())
      if (low[0] === 'sf' && low.some(c => c.includes('kosten'))) cols = low
      continue
    }
    const get = (f: (c: string) => boolean) => { const i = cols!.findIndex(f); return i >= 0 ? strip(cells[i] ?? '') : '' }
    const name = strip(cells[0] ?? '')
    const kosten = get(c => c.includes('kosten'))
    if (!name || !kosten) continue
    out.push({
      name, kategorie: kat, kosten, ap: apAus(kosten), voraussetzungen: get(c => c.startsWith('voraus')),
      effekt: get(c => c === 'effekt'), typ: get(c => c === 'typ') || undefined,
    })
  }
  return out
}
export function dedupSf(l: SfEintrag[]): SfEintrag[] {
  const seen = new Map<string, SfEintrag>()
  for (const e of l) { const k = e.name.toLowerCase(); if (!seen.has(k)) seen.set(k, e) }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

// ---------- Laden ----------
const SF_DATEIEN = [
  'wiki/dsa-4.1/vor-nachteile/sonderfertigkeiten-allgemein.md',
  'wiki/dsa-4.1/sonderfertigkeiten/allgemeine-sonderfertigkeiten.md',
  'wiki/dsa-4.1/sonderfertigkeiten/magische-sonderfertigkeiten.md',
]
export async function neuesteVersion(): Promise<string> {
  const r = await fetch(`${API}/commits/${QUELLE.branch}`, { headers: { Accept: 'application/vnd.github.sha' } })
  if (!r.ok) throw new Error(`GitHub nicht erreichbar (${r.status})`)
  return (await r.text()).trim()
}
async function parallel<T, R>(items: T[], n: number, f: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length)
  let i = 0
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await f(items[k]) } }))
  return out
}
export async function ladeRegeldaten(onFortschritt?: (t: string) => void): Promise<Regeldaten> {
  const sha = await neuesteVersion()
  onFortschritt?.('Dateiliste …')
  const t = await fetch(`${API}/git/trees/${sha}?recursive=1`)
  if (!t.ok) throw new Error(`Dateiliste nicht abrufbar (${t.status})`)
  const tree = (await t.json()) as { tree: { path: string; type: string }[] }
  const pfade = tree.tree.filter(e => e.type === 'blob' && /^wiki\/dsa-4\.1\/zauber\/[^_][^/]*\.md$/.test(e.path)).map(e => e.path)
  let n = 0
  const txt = async (p: string) => {
    const r = await fetch(RAW(sha, p)); if (!r.ok) throw new Error(`${p}: ${r.status}`)
    onFortschritt?.(`Zauber ${++n}/${pfade.length + SF_DATEIEN.length}`)
    return r.text()
  }
  const zauber = (await parallel(pfade, 8, txt)).map(parseZauber).filter((z): z is ZauberEintrag => !!z)
    .sort((a, b) => a.name.localeCompare(b.name, 'de'))
  const sf = dedupSf((await parallel(SF_DATEIEN, 3, txt)).flatMap(parseSfTabellen))
  return { typ: 'regeldaten', version: sha, geladen: new Date().toISOString(), quelle: `${QUELLE.owner}/${QUELLE.repo}`, zauber, sf }
}

// ---------- Speicher (IndexedDB) ----------
const db = (): Promise<IDBDatabase> => new Promise((res, rej) => {
  const r = indexedDB.open('dsa41-regeln', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error)
})
export async function regelnLaden(): Promise<Regeldaten | null> {
  try {
    const d = await db()
    return await new Promise(res => { const q = d.transaction('kv').objectStore('kv').get('regeldaten'); q.onsuccess = () => res((q.result as Regeldaten) ?? null); q.onerror = () => res(null) })
  } catch { return null }
}
export async function regelnSpeichern(r: Regeldaten | null): Promise<void> {
  try {
    const d = await db()
    await new Promise<void>(res => { const s = d.transaction('kv', 'readwrite').objectStore('kv'); const q = r ? s.put(r, 'regeldaten') : s.delete('regeldaten'); q.onsuccess = () => res(); q.onerror = () => res() })
  } catch { /* ignore */ }
}
export const istRegeldaten = (x: unknown): x is Regeldaten => !!x && (x as Regeldaten).typ === 'regeldaten' && Array.isArray((x as Regeldaten).zauber)

/** Zuordnung Heldenbogen-Zaubername ↔ Vault-Eintrag („Fulminictus Donnerkeil“ ↔ FULMINICTUS / DONNERKEIL). */
export function gleicherZauber(heldName: string, e: Pick<ZauberEintrag, 'name' | 'alternativ'>): boolean {
  const h = heldName.trim().toLowerCase(), n = e.name.trim().toLowerCase(), a = (e.alternativ ?? '').trim().toLowerCase()
  return h === n || h.startsWith(n + ' ') || (!!a && (h === `${n} ${a}` || h === a)) || n.startsWith(h + ' ')
}

// ---------- Korrekturen (eigene Buchwerte) ----------
export async function korrekturenLaden<T>(): Promise<T | null> {
  try {
    const d = await db()
    return await new Promise(res => { const q = d.transaction('kv').objectStore('kv').get('korrekturen'); q.onsuccess = () => res((q.result as T) ?? null); q.onerror = () => res(null) })
  } catch { return null }
}
export async function korrekturenSpeichern<T>(k: T | null): Promise<void> {
  try {
    const d = await db()
    await new Promise<void>(res => { const s = d.transaction('kv', 'readwrite').objectStore('kv'); const q = k ? s.put(k, 'korrekturen') : s.delete('korrekturen'); q.onsuccess = () => res(); q.onerror = () => res() })
  } catch { /* ignore */ }
}

// ---------- Allgemeiner Schlüssel-Wert-Speicher (z. B. Gruppen-Cache) ----------
export async function kvLaden<T>(key: string): Promise<T | null> {
  try {
    const d = await db()
    return await new Promise(res => { const q = d.transaction('kv').objectStore('kv').get(key); q.onsuccess = () => res((q.result as T) ?? null); q.onerror = () => res(null) })
  } catch { return null }
}
export async function kvSpeichern<T>(key: string, v: T | null): Promise<void> {
  try {
    const d = await db()
    await new Promise<void>(res => { const s = d.transaction('kv', 'readwrite').objectStore('kv'); const q = v ? s.put(v, key) : s.delete(key); q.onsuccess = () => res(); q.onerror = () => res() })
  } catch { /* ignore */ }
}
