import { patch, type P } from './props'
import { anpText, setzeAnp } from './Anp'
import { ATTR_NAMES, type Anpassung, type Attr } from '../lib/types'

const D: Record<string, string> = { LeP: 'Lebensenergie', AuP: 'Ausdauer', AsP: 'Astralenergie', ATB: 'AT-Basis', PAB: 'PA-Basis', FKB: 'FK-Basis', INI: 'INI-Basis' }
const R: Record<string, string> = { RS: 'Rüstungsschutz', BE: 'Behinderung', INI: 'Initiative' }
const name = (k: string) => { const a = k.slice(0, 1), n = k.slice(2); return a === 'E' ? ATTR_NAMES[n as Attr] : a === 'D' ? D[n] ?? n : a === 'R' ? R[n] ?? n : n }

/** Übersicht aller Boni und festen Werte, jeweils mit „entfernen“. Erscheint nur, wenn es welche gibt. */
export default function Boni({ s, setS }: Pick<P, 's' | 'setS'>) {
  const h = s.held
  const l: { t: string; a: Anpassung; weg: () => void }[] = Object.entries(h.anpassungen ?? {}).map(([k, a]) => ({ t: name(k), a, weg: () => setzeAnp(setS, k, undefined) }))
  for (const feld of ['waffen', 'fernwaffen'] as const) (h[feld] ?? []).forEach((w, i) => (Object.entries(w.anp ?? {}) as ['at', Anpassung | undefined][]).forEach(([x, a]) => {
    if (a) l.push({ t: `${w.name}: ${x.toUpperCase()}`, a, weg: () => patch(setS, { [feld]: h[feld]!.map((y, j) => j === i ? { ...y, anp: { ...y.anp, [x]: undefined } } : y) }) })
  }))
  if (!l.length) return null
  return <div className="card"><h2>Boni & feste Werte</h2><ul className="boni">{l.map(x => <li key={x.t}><span><b>{x.t}</b> {anpText(x.a)}</span><button aria-label={`${x.t}: Bonus entfernen`} onClick={x.weg}>×</button></li>)}</ul></div>
}
