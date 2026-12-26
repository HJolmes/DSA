import { useEffect, useState, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react'

const FRAGE = '(max-width:600px)'
/** Handy: Zeilen und Karten sind dort eingeklappt, Tablet und PC zeigen alles. Gleiche Grenze wie in style.css. */
export function useSchmal(): boolean {
  const [s, setS] = useState(() => window.matchMedia(FRAGE).matches)
  useEffect(() => { const m = window.matchMedia(FRAGE), f = () => setS(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return s
}

/** Tabellenzeilen auf dem Handy: zu = nur Name und Zellen mit „kern“, Antippen zeigt den Rest. Am PC bleibt die normale Tabelle. */
export function useKlapp() {
  const schmal = useSchmal()
  const [auf, setAuf] = useState<ReadonlySet<string>>(new Set())
  const um = (k: string) => setAuf(x => { const n = new Set(x); if (!n.delete(k)) n.add(k); return n })
  return {
    zeile: (k: string) => schmal ? { className: auf.has(k) ? 'auf' : 'zu', onClick: (e: MouseEvent) => { if (!(e.target as Element).closest('button,input,label,.sel')) um(k) } } : {},
    titel: (k: string, inhalt: ReactNode) => schmal ? <button className="klapp" aria-expanded={auf.has(k)} onClick={() => um(k)}>{inhalt}</button> : inhalt,
  }
}

const KEY = 'dsa41-karten'
const lies = (): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }
/** Karte, die auf dem Handy auf- und zuklappt (merkt sich den Zustand). info = Kurzfassung in der Kopfzeile. */
export function Karte({ titel, info, zu, children, ...rest }: { titel: string; info?: ReactNode; zu?: boolean; children: ReactNode } & HTMLAttributes<HTMLElement>) {
  const schmal = useSchmal()
  const [offen, setOffen] = useState(() => lies()[titel] ?? !zu)
  if (!schmal) return <div className="card" {...rest}><h2>{titel}</h2>{children}</div>
  const um = () => { const n = !offen; setOffen(n); try { localStorage.setItem(KEY, JSON.stringify({ ...lies(), [titel]: n })) } catch { /* ignore */ } }
  return <section className={'card klappkarte' + (offen ? '' : ' zu')} {...rest}>
    <h2><button aria-expanded={offen} onClick={um}><span>{titel}</span>{info !== undefined && <small>{info}</small>}</button></h2>{offen && children}</section>
}

/** Erklärtext, auf dem Handy erst auf Antippen sichtbar. */
export const Hilfe = ({ children }: { children: ReactNode }) => !useSchmal() ? <p className="mut">{children}</p> : <details className="hilfe"><summary>ⓘ Erklärung</summary><div className="mut">{children}</div></details>
