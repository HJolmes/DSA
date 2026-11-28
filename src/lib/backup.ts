/** Auto-Sicherung in eine Datei (File System Access API: Chrome/Edge am PC). Handle liegt in IndexedDB. */
type Handle = { name: string; createWritable: () => Promise<{ write: (d: string) => Promise<void>; close: () => Promise<void> }>
  queryPermission?: (o: { mode: 'readwrite' }) => Promise<string>; requestPermission?: (o: { mode: 'readwrite' }) => Promise<string> }

export const dateiSicherungMoeglich = () => typeof window !== 'undefined' && 'showSaveFilePicker' in window

const db = (): Promise<IDBDatabase> => new Promise((res, rej) => {
  const r = indexedDB.open('dsa41', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => res(r.result)
  r.onerror = () => rej(r.error)
})
async function kv<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const d = await db()
    return await new Promise<T>((res, rej) => { const q = f(d.transaction('kv', mode).objectStore('kv')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error) })
  } catch { return undefined }
}
/** Sicherungsdatei je Held (Schlüssel „handle:<id>“); „handle“ ohne Id stammt aus der Zeit mit nur einem Helden. */
export const handleLaden = (id: string) => kv<Handle>('readonly', s => s.get('handle:' + id) as IDBRequest<Handle>)
export const handleAlt = () => kv<Handle>('readonly', s => s.get('handle') as IDBRequest<Handle>)
export const handleSpeichern = (id: string, h: Handle | null) => kv('readwrite', s => ((h ? s.put(h, 'handle:' + id) : s.delete('handle:' + id)) as IDBRequest<unknown>))
export const handleAltLoeschen = () => kv('readwrite', s => s.delete('handle') as IDBRequest<unknown>)

export async function dateiWaehlen(id: string, vorschlag: string): Promise<Handle | null> {
  try {
    const h = await (window as any).showSaveFilePicker({ suggestedName: vorschlag, types: [{ description: 'Held (JSON)', accept: { 'application/json': ['.json'] } }] })
    await handleSpeichern(id, h)
    return h
  } catch { return null } // abgebrochen
}
export async function berechtigt(h: Handle, anfragen = false): Promise<boolean> {
  try {
    if ((await h.queryPermission?.({ mode: 'readwrite' })) === 'granted') return true
    return anfragen && (await h.requestPermission?.({ mode: 'readwrite' })) === 'granted'
  } catch { return false }
}
export async function inDateiSchreiben(h: Handle, inhalt: string) {
  const w = await h.createWritable()
  await w.write(inhalt)
  await w.close()
}
