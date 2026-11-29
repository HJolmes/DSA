import type { Spielstand } from './types'

/** Minimale Storage-Schnittstelle (localStorage/sessionStorage, in Tests ein Map-Ersatz). */
export interface StorageLike { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
export interface HeldKurz { id: string; name: string }
export interface Index { helden: HeldKurz[]; aktiv?: string }

export const KEY_INDEX = 'dsa41-helden-index'
export const KEY_ALT = 'dsa41-spielstand'
export const KEY_SESSION_AKTIV = 'dsa41-aktiv'
export const heldKey = (id: string) => `dsa41-held-${id}`
export const neueHeldId = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

function lies<T>(st: StorageLike, k: string): T | null { try { const v = st.getItem(k); return v ? (JSON.parse(v) as T) : null } catch { return null } }
function schreibe(st: StorageLike, k: string, v: unknown): boolean { try { st.setItem(k, JSON.stringify(v)); return true } catch { return false } }

export function ladeIndex(st: StorageLike): Index {
  const i = lies<Index>(st, KEY_INDEX)
  const helden = Array.isArray(i?.helden) ? i!.helden.filter(h => h && typeof h.id === 'string' && st.getItem(heldKey(h.id)) !== null) : []
  return { helden, aktiv: helden.some(h => h.id === i?.aktiv) ? i!.aktiv : helden[0]?.id }
}
export function speichereIndex(st: StorageLike, i: Index): void { schreibe(st, KEY_INDEX, i) }
export const ladeHeld = (st: StorageLike, id: string): Spielstand | null => lies<Spielstand>(st, heldKey(id))

/** Speichert den Stand und hält den Namen im Index aktuell. */
export function speichereHeld(st: StorageLike, id: string, s: Spielstand): boolean {
  const ok = schreibe(st, heldKey(id), s)
  if (!ok) return false
  const i = ladeIndex(st)
  const vorhanden = i.helden.find(h => h.id === id)
  if (!vorhanden) speichereIndex(st, { helden: [...i.helden, { id, name: s.held.name }], aktiv: i.aktiv ?? id })
  else if (vorhanden.name !== s.held.name) speichereIndex(st, { ...i, helden: i.helden.map(h => (h.id === id ? { ...h, name: s.held.name } : h)) })
  return true
}
/** Neuen Helden anlegen (immer als neuer Eintrag, auch bei gleichem Namen). */
export function fuegeHeldHinzu(st: StorageLike, s: Spielstand): string {
  const id = neueHeldId()
  speichereHeld(st, id, s)
  return id
}
export function loescheHeld(st: StorageLike, id: string): Index {
  try { st.removeItem(heldKey(id)) } catch { /* ignore */ }
  const i = ladeIndex(st)
  const helden = i.helden.filter(h => h.id !== id)
  const neu: Index = { helden, aktiv: i.aktiv === id ? helden[0]?.id : i.aktiv }
  speichereIndex(st, neu)
  return neu
}
export function dupliziereHeld(st: StorageLike, id: string): string | null {
  const s = ladeHeld(st, id); if (!s) return null
  const kopie: Spielstand = JSON.parse(JSON.stringify(s))
  kopie.held.name = `${s.held.name} (Kopie)`
  delete kopie.sicherung // eine Kopie braucht ihre eigene Online-Sicherung (sonst überschreiben sich beide)
  return fuegeHeldHinzu(st, kopie)
}
/** Aktiver Held: pro Browser-Tab (sessionStorage), sonst zuletzt benutzter (Index), sonst erster. */
export function aktiverHeld(st: StorageLike, sess: StorageLike): string | undefined {
  const i = ladeIndex(st)
  const s = sess.getItem(KEY_SESSION_AKTIV)
  return s && i.helden.some(h => h.id === s) ? s : i.aktiv
}
export function setzeAktiv(st: StorageLike, sess: StorageLike, id: string): void {
  try { sess.setItem(KEY_SESSION_AKTIV, id) } catch { /* ignore */ }
  speichereIndex(st, { ...ladeIndex(st), aktiv: id })
}
/** Einmalige Übernahme des früheren Einzel-Helden (Schlüssel dsa41-spielstand). Gibt die neue Id zurück. */
export function migriereAlt(st: StorageLike): string | null {
  const alt = lies<Spielstand>(st, KEY_ALT)
  if (!alt?.held || ladeIndex(st).helden.length) return null
  const id = fuegeHeldHinzu(st, alt)
  try { st.removeItem(KEY_ALT) } catch { /* ignore */ }
  return id
}
