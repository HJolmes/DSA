import type { Spielstand } from './types'
import { STANDARD_URL, type Zugang } from './teilen'

/** Online-Sicherung eines Helden im gemeinsamen Cloudflare-Worker (eigener Code je Held). */
export interface Ziel { url: string; autor: string; admin?: string }
export const zielVon = (z: Zugang | null, spieler = ''): Ziel => ({ url: z?.url || STANDARD_URL, autor: z?.autor || spieler || 'anonym', admin: z?.admin })
export interface Online { daten: Spielstand | null; von: string; geaendert: string; admin: boolean; verlauf: { von: string; geaendert: string }[] }
export type SendeErgebnis = { ok: true; geaendert: string } | { ok: false; konflikt: { daten: Spielstand; von: string; geaendert: string } } | { ok: false; fehler: string }

/** Zeitliche Drosselung: Das kostenlose Kontingent erlaubt nur etwa 1000 Schreibvorgänge pro Tag für alle zusammen. */
export const WARTEZEIT_MS = 30_000, MIN_ABSTAND_MS = 180_000
export const wartezeit = (letzterUpload: number, jetzt: number) => Math.max(WARTEZEIT_MS, letzterUpload + MIN_ABSTAND_MS - jetzt)

const BASIS_KEY = 'dsa41-sicherung-basis:'
export const ladeBasis = (code: string, ls: Pick<Storage, 'getItem'> = localStorage) => { try { return ls.getItem(BASIS_KEY + code) ?? '' } catch { return '' } }
export const speichereBasis = (code: string, t: string, ls: Pick<Storage, 'setItem'> = localStorage) => { try { ls.setItem(BASIS_KEY + code, t) } catch { /* ignore */ } }

async function anfrage(z: Ziel, code: string, pfad: string, init: RequestInit & { admin?: boolean } = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json', 'x-sicherung': code }
  if (init.admin && z.admin) headers['x-admin'] = z.admin
  const r = await fetch(z.url.replace(/\/$/, '') + pfad, { ...init, headers })
  return { status: r.status, j: await r.json().catch(() => ({})) as any }
}
const text = (status: number, j: { fehler?: string }) => status === 401 ? 'Code ungültig' : status === 404 ? 'Sicherung unbekannt (Tippfehler im Code?)' : (j.fehler ?? `Fehler ${status}`)

export async function legeSicherungAn(z: Ziel, code: string): Promise<boolean> {
  const { status, j } = await anfrage(z, code, '/sicherung/neu', { method: 'POST' })
  if (status !== 200) throw new Error(text(status, j))
  return !j.vorhanden
}
export async function holeSicherung(z: Ziel, code: string): Promise<Online> {
  const { status, j } = await anfrage(z, code, '/sicherung')
  if (status !== 200) throw new Error(text(status, j))
  return j as Online
}
export async function holeFassung(z: Ziel, code: string, i: number): Promise<Spielstand> {
  const { status, j } = await anfrage(z, code, `/sicherung?version=${i}`)
  if (status !== 200) throw new Error(text(status, j))
  return j.daten as Spielstand
}
export async function sendeSicherung(z: Ziel, code: string, daten: Spielstand, basis: string, erzwingen = false): Promise<SendeErgebnis> {
  const { status, j } = await anfrage(z, code, '/sicherung', { method: 'POST', body: JSON.stringify({ daten, von: z.autor, basis, erzwingen }) })
  if (status === 200) return { ok: true, geaendert: j.geaendert }
  if (status === 409) return { ok: false, konflikt: j.aktuell }
  return { ok: false, fehler: text(status, j) }
}
export async function loescheSicherung(z: Ziel, code: string): Promise<string | null> {
  const { status, j } = await anfrage(z, code, '/sicherung', { method: 'DELETE', admin: true })
  return status === 200 ? null : (j.fehler ?? `Fehler ${status}`)
}

/** Kurze Prüfsumme des zuletzt online gesicherten Stands (spart Schreibvorgänge nach dem Neustart der App). */
export function pruefsumme(t: string): string { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${t.length}:${h}` }
const HASH_KEY = 'dsa41-sicherung-hash:'
export const ladeHash = (code: string, ls: Pick<Storage, 'getItem'> = localStorage) => { try { return ls.getItem(HASH_KEY + code) ?? '' } catch { return '' } }
export const speichereHash = (code: string, h: string, ls: Pick<Storage, 'setItem'> = localStorage) => { try { ls.setItem(HASH_KEY + code, h) } catch { /* ignore */ } }
