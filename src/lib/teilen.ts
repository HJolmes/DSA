import type { SfKorrektur } from './regeln'
import type { Korrektur, Korrekturen } from './korrekturen'

/** Zugang zum gemeinsamen Speicher (Cloudflare-Worker): Adresse und eigener Name gelten für alle Helden in diesem Browser. */
export interface Zugang { url: string; autor: string; admin?: string }
/** Gruppe eines Helden: Der Code ist zugleich Zugang und Schlüssel der Gruppe. */
export interface Gruppe { code: string; name: string }
export interface Fassung { daten: Korrektur | SfKorrektur; von: string; geaendert: string }
export interface GEintrag { id: string; typ: 'zauber' | 'sf'; daten: Korrektur | SfKorrektur; von: string; geaendert: string; verlauf: Fassung[] }
export const STANDARD_URL = 'https://dsa41-teilen.h-jolmes.workers.dev'
const KEY = 'dsa41-zugang'

export function ladeZugang(ls: Pick<Storage, 'getItem'> = localStorage): Zugang | null {
  try { const g = JSON.parse(ls.getItem(KEY) ?? 'null'); return g && g.url && g.autor ? g : null } catch { return null }
}
export function speichereZugang(g: Zugang | null, ls: Pick<Storage, 'setItem' | 'removeItem'> = localStorage) {
  try { if (g) ls.setItem(KEY, JSON.stringify(g)); else ls.removeItem(KEY) } catch { /* ignore */ }
}

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // ohne 0/O/1/I
/** Zufälliger Gruppen-Code, 24 Zeichen (ca. 120 Bit) in Sechsergruppen. */
export function erzeugeCode(zufall: (n: number) => Uint8Array = n => crypto.getRandomValues(new Uint8Array(n))): string {
  const z = zufall(24); let c = ''
  for (let i = 0; i < 24; i++) c += ALPHABET[z[i] % ALPHABET.length] + (i % 4 === 3 && i < 23 ? '-' : '')
  return c
}
/** Erzeugte Codes werden ohne Bindestriche/Leerzeichen und in Kleinbuchstaben akzeptiert; andere Codes (z. B. ältere) bleiben unverändert. */
export const bereinigeCode = (c: string): string => {
  const roh = c.replace(/[\s-]/g, '').toUpperCase()
  return roh.length === 24 && [...roh].every(ch => ALPHABET.includes(ch)) ? roh.replace(/(.{4})(?=.)/g, '$1-') : c.trim()
}

async function anfrage(z: Zugang, code: string, pfad: string, init: RequestInit & { admin?: boolean } = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-gruppe': code }
  if (init.admin && z.admin) headers['x-admin'] = z.admin
  const r = await fetch(z.url.replace(/\/$/, '') + pfad, { ...init, headers })
  const j = await r.json().catch(() => ({}))
  return { status: r.status, j }
}
const fehlertext = (status: number, j: { fehler?: string }) => status === 401 ? 'Code ungültig' : status === 404 ? 'Gruppe unbekannt (Tippfehler im Code?)' : (j.fehler ?? `Fehler ${status}`)
export async function erstelleGruppe(z: Zugang, code: string): Promise<void> {
  const { status, j } = await anfrage(z, code, '/gruppe', { method: 'POST' })
  if (status !== 200) throw new Error(fehlertext(status, j))
}
export async function holeEintraege(z: Zugang, code: string): Promise<GEintrag[]> {
  const { status, j } = await anfrage(z, code, '/eintraege')
  if (status !== 200) throw new Error(fehlertext(status, j))
  return j.eintraege as GEintrag[]
}
export type SendeErgebnis = { ok: true; geaendert: string } | { ok: false; konflikt: GEintrag } | { ok: false; fehler: string }
export async function sendeEintrag(z: Zugang, code: string, typ: 'zauber' | 'sf', daten: Korrektur | SfKorrektur, basis?: string, erzwingen = false): Promise<SendeErgebnis> {
  const { status, j } = await anfrage(z, code, '/eintrag', { method: 'POST', body: JSON.stringify({ typ, daten, von: z.autor || 'anonym', basis, erzwingen }) })
  if (status === 200) return { ok: true, geaendert: j.geaendert }
  if (status === 409) return { ok: false, konflikt: j.aktuell }
  return { ok: false, fehler: fehlertext(status, j) }
}
export async function loescheEintrag(z: Zugang, code: string, id: string): Promise<string | null> {
  const { status, j } = await anfrage(z, code, `/eintrag?id=${encodeURIComponent(id)}`, { method: 'DELETE', admin: true })
  return status === 200 ? null : (j.fehler ?? `Fehler ${status}`)
}

const gleich = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
export function gruppeZuKorrekturen(l: GEintrag[]): Korrekturen | null {
  if (!l.length) return null
  return {
    typ: 'korrekturen', version: 1, erstellt: new Date().toISOString(), quelle: 'Gruppe',
    zauber: l.filter(e => e.typ === 'zauber').map(e => e.daten as Korrektur),
    sf: l.filter(e => e.typ === 'sf').map(e => e.daten as SfKorrektur),
  }
}
/** Zwei Korrekturen-Bestände: bei gleichem Namen gewinnt `vorrang` (eigene Datei vor Gruppe). */
export function kombiniere(basis: Korrekturen | null, vorrang: Korrekturen | null): Korrekturen | null {
  if (!basis) return vorrang
  if (!vorrang) return basis
  const z = [...basis.zauber.filter(a => !vorrang.zauber.some(b => gleich(a.name, b.name))), ...vorrang.zauber]
  const s = [...(basis.sf ?? []).filter(a => !(vorrang.sf ?? []).some(b => gleich(a.name, b.name))), ...(vorrang.sf ?? [])]
  return { ...vorrang, zauber: z, sf: s }
}

// ---------- Formular <-> Eintrag (rein, getestet) ----------
export interface ZauberFormular {
  name: string; probe: string; komplexitaet: string; merkmale: string; kosten: string; dauer: string; reichweite: string
  wirkungsdauer: string; ziel: string; repraesentationen: string; quelle: string; wirkung: string; schadenFormel: string; schadenArt: '' | 'LeP' | 'AuP' | 'direkt'
}
export const LEERES_FORMULAR: ZauberFormular = { name: '', probe: '', komplexitaet: '', merkmale: '', kosten: '', dauer: '', reichweite: '', wirkungsdauer: '', ziel: '', repraesentationen: '', quelle: '', wirkung: '', schadenFormel: '', schadenArt: '' }
const liste = (s: string) => s.split(/[,;]/).map(x => x.trim()).filter(Boolean)
export function formularZuZauber(f: ZauberFormular): Korrektur {
  const rep: Record<string, number> = {}
  for (const m of f.repraesentationen.matchAll(/([A-Za-zÄÖÜäöüß]+)\s*[:=]?\s*(\d+)/g)) rep[m[1]] = Number(m[2])
  const o: Korrektur = { name: f.name.trim() }
  const probe = f.probe.split(/[\/,\s]+/).map(x => x.trim().toUpperCase()).filter(Boolean)
  if (probe.length) o.probe = probe
  for (const k of ['komplexitaet', 'kosten', 'dauer', 'reichweite', 'wirkungsdauer', 'ziel', 'quelle', 'wirkung'] as const) if (f[k].trim()) o[k] = f[k].trim()
  const mk = liste(f.merkmale); if (mk.length) o.merkmale = mk
  if (Object.keys(rep).length) o.repraesentationen = rep
  if (f.schadenFormel.trim()) o.schaden = { formel: f.schadenFormel.trim(), ...(f.schadenArt ? { art: f.schadenArt } : {}) }
  return o
}
export function zauberZuFormular(z: Partial<Korrektur> & { name: string }): ZauberFormular {
  return {
    ...LEERES_FORMULAR, name: z.name, probe: (z.probe ?? []).join('/'), komplexitaet: z.komplexitaet ?? '', merkmale: (z.merkmale ?? []).join(', '),
    kosten: z.kosten ?? '', dauer: z.dauer ?? '', reichweite: z.reichweite ?? '', wirkungsdauer: z.wirkungsdauer ?? '', ziel: z.ziel ?? '',
    repraesentationen: Object.entries(z.repraesentationen ?? {}).map(([k, v]) => `${k} ${v}`).join(', '), quelle: z.quelle ?? '', wirkung: z.wirkung ?? '',
    schadenFormel: z.schaden?.formel ?? '', schadenArt: z.schaden?.art ?? '',
  }
}
