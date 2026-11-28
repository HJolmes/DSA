import { ATTR_NAMES, type Attr, type Held } from '../lib/types'
import { normProbe, type ProbeErgebnis } from '../lib/calc'

/** Eigenschaftswerte einer Probe, live aus dem Helden: „MU 14 · KL 15 · FF 12“. Unbekannte Einträge (EIGENSCHAFT) zeigen den gewählten Ersatz. */
export function wertListe(h: Held, probe: string[], ersatz?: Attr): { name: string; wert: number | null }[] {
  return probe.map(raw => {
    const p = normProbe(raw)
    const a = (p in h.eigenschaften ? p : ersatz) as Attr | undefined
    return { name: p in h.eigenschaften ? p : (ersatz ?? p), wert: a ? h.eigenschaften[a].aktuell : null }
  })
}
export function Werte({ h, probe, ersatz }: { h: Held; probe: string[]; ersatz?: Attr }) {
  return <span>{wertListe(h, probe, ersatz).map((x, i) => (
    <span key={i} title={ATTR_NAMES[x.name as Attr] ?? ''} style={{ marginRight: 8, whiteSpace: 'nowrap' }}>{x.name} <b>{x.wert ?? '?'}</b></span>))}</span>
}

/** Würfelergebnis direkt unter dem Wurf: jeder W20 gegen den Eigenschaftswert. */
export function ProbeInline({ r, titel, onClose }: { r: ProbeErgebnis; titel: string; onClose: () => void }) {
  return (
    <div className="inline">
      <b>{titel}</b>{' '}
      {r.wuerfe.map((d, i) => <span key={i} className={'dice ' + (d > r.werte[i] ? 'bad' : 'ok')}>{d}<small className="mut"> / {r.werte[i]}</small></span>)}
      <span className={r.erfolg ? 'ok' : 'bad'}><b> {r.erfolg ? `gelungen, TaP* ${r.tapStern}` : 'misslungen'}</b>{r.kritisch && <> – {r.kritisch}</>}</span>
      <span className="mut"> · Wert {r.effTaw}, Überschuss {r.verbraucht}</span>{' '}
      <button onClick={onClose}>×</button>
    </div>
  )
}
