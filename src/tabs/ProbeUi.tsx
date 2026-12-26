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

/** Drei Würfel nebeneinander, immer in einer Zeile: Eigenschaft, Wurf, Zielwert. */
export function Wurf({ r, namen }: { r: ProbeErgebnis; namen: string[] }) {
  return <div className="wurf">{r.wuerfe.map((d, i) => <div key={i} className="wurf-feld"><small className="mut">{namen[i]}</small>
    <span className={'dice ' + (d > r.werte[i] ? 'bad' : 'ok')}><b>{d}</b></span><small className="mut">max. {r.werte[i]}</small></div>)}</div>
}
export const Ausgang = ({ r }: { r: ProbeErgebnis }) => <div className="ausgang"><b className={r.erfolg ? 'ok' : 'bad'}>{r.erfolg ? `Gelungen · TaP* ${r.tapStern}` : 'Misslungen'}</b>
  {r.kritisch && <div>{r.kritisch}</div>}<small className="mut">Eff. Wert {String(r.effTaw).replace('-', '−')} · über den Werten: {r.verbraucht}</small></div>

/** Würfelergebnis direkt unter dem Wurf. */
export function ProbeInline({ r, titel, namen, onClose }: { r: ProbeErgebnis; titel: string; namen: string[]; onClose: () => void }) {
  return <div className="inline probe" role="status"><b className="probe-titel">{titel}</b><Wurf r={r} namen={namen} /><Ausgang r={r} /><button aria-label="Ergebnis schließen" onClick={onClose}>×</button></div>
}
