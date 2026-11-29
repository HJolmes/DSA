import type { SfKorrektur } from './regeln'
import type { Korrektur, Korrekturen } from './korrekturen'

/** Gemeinsamer Speicher der Gruppe (Cloudflare-Worker). Zugangsdaten bleiben im Browser. */
export interface Gruppe { url: string; code: string; autor: string; admin?: string }
export interface Fassung { daten: Korrektur | SfKorrektur; von: string; geaendert: string }
export interface GEintrag { id: string; typ: 'zauber' | 'sf'; daten: Korrektur | SfKorrektur; von: string; geaendert: string; verlauf: Fassung[] }
export const STANDARD_URL = 'https://dsa41-teilen.h-jolmes.workers.dev'
const KEY = 'dsa41-gruppe'

export function ladeGruppe(ls: Pick<Storage, 'getItem'> = localStorage): Gruppe | null {
  try { const g = JSON.parse(ls.getItem(KEY) ?? 'null'); return g && g.url && g.code ? g : null } catch { return null }
}
export function speichereGruppe(g: Gruppe | null, ls: Pick<Storage, 'setItem' | 'removeItem'> = localStorage) {
  try { if (g) ls.setItem(KEY, JSON.stringify(g)); else ls.removeItem(KEY) } catch { /* ignore */ }
}

const kopf = (g: Gruppe, admin = false): Record<string, string> => ({ 'content-type': 'application/json', ...(admin && g.admin ? { 'x-admin': g.admin } : { 'x-gruppe': g.code }) })
async function anfrage(g: Gruppe, pfad: string, init: RequestInit & { admin?: boolean } = {}) {
  const r = await fetch(g.url.replace(/\/$/, '') + pfad, { ...init, headers: kopf(g, init.admin) })
  const j = await r.json().catch(() => ({}))
  return { status: r.status, j }
}
export async function holeEintraege(g: Gruppe): Promise<GEintrag[]> {
  const { status, j } = await anfrage(g, '/eintraege')
  if (status === 401) throw new Error('Gruppen-Code falsch')
  if (status !== 200) throw new Error(j.fehler ?? `Fehler ${status}`)
  return j.eintraege as GEintrag[]
}
export type SendeErgebnis = { ok: true; geaendert: string } | { ok: false; konflikt: GEintrag } | { ok: false; fehler: string }
export async function sendeEintrag(g: Gruppe, typ: 'zauber' | 'sf', daten: Korrektur | SfKorrektur, basis?: string, erzwingen = false): Promise<SendeErgebnis> {
  const { status, j } = await anfrage(g, '/eintrag', { method: 'POST', body: JSON.stringify({ typ, daten, von: g.autor || 'anonym', basis, erzwingen }) })
  if (status === 200) return { ok: true, geaendert: j.geaendert }
  if (status === 409) return { ok: false, konflikt: j.aktuell }
  return { ok: false, fehler: status === 401 ? 'Gruppen-Code falsch' : (j.fehler ?? `Fehler ${status}`) }
}
export async function loescheEintrag(g: Gruppe, id: string): Promise<string | null> {
  const { status, j } = await anfrage(g, `/eintrag?id=${encodeURIComponent(id)}`, { method: 'DELETE', admin: true })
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
