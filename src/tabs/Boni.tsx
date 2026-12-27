import { patch, type P } from './props'
import { VON_HAND } from '../lib/boni'
import { anpText, setzeAnp } from './Anp'
import { ATTR_NAMES, type Anpassung, type Attr } from '../lib/types'

const D: Record<string, string> = { LeP: 'Lebensenergie', AuP: 'Ausdauer', AsP: 'Astralenergie', ATB: 'AT-Basis', PAB: 'PA-Basis', FKB: 'FK-Basis', INI: 'INI-Basis' }
const R: Record<string, string> = { RS: 'Rüstungsschutz', BE: 'Behinderung', INI: 'Initiative' }
const name = (k: string) => { const a = k.slice(0, 1), n = k.slice(2); return a === 'E' ? ATTR_NAMES[n as Attr] : a === 'D' ? D[n] ?? n : a === 'R' ? R[n] ?? n : n }

/** Übersicht aller Boni und festen Werte, jeweils mit „entfernen“. Erscheint nur, wenn es welche gibt. */
export default function Boni({ s, setS }: Pick<P, 's' | 'setS'>) {
  const h = s.held
  const l: { t: string; a: Anpassung; weg: () => void }[] = Object.entries(h.anpassungen ?? {}).filter(([k]) => !k.startsWith('S:') || h.sf.includes(k.slice(2))).map(([k, a]) => ({ t: k.startsWith('S:') ? `SF ${name(k)}` : name(k), a, weg: () => { if (k.startsWith('S:')) setS(x => ({ ...x, held: { ...x.held, sf: x.held.sf.filter(n => n !== k.slice(2)) } })); setzeAnp(setS, k, undefined) } }))
  for (const feld of ['waffen', 'fernwaffen'] as const) (h[feld] ?? []).forEach((w, i) => (Object.entries(w.anp ?? {}) as ['at', Anpassung | undefined][]).forEach(([x, a]) => {
    if (a) l.push({ t: `${w.name}: ${x.toUpperCase()}`, a, weg: () => patch(setS, { [feld]: h[feld]!.map((y, j) => j === i ? { ...y, anp: { ...y.anp, [x]: undefined } } : y) }) })
  }))
  if (!l.length) return null
  const zeigen = (x: typeof l) => <ul className="boni">{x.map(x => <li key={x.t}><span><b>{x.t}</b> {anpText(x.a.grund === VON_HAND ? { ...x.a, grund: undefined } : x.a)}</span><button aria-label={`${x.t}: Bonus entfernen`} onClick={x.weg}>×</button></li>)}</ul>
  const excel = l.filter(x => x.a.grund === VON_HAND), eigene = l.filter(x => x.a.grund !== VON_HAND)
  return <div className="card"><h2>Boni & feste Werte</h2>{!!eigene.length && zeigen(eigene)}
    {!!excel.length && <details className="boni-excel"><summary>Aus dem Excel-Bogen ({excel.length})</summary><p className="mut">Hier war eine Formel überschrieben. Standard ist der Formelwert, das ist euer Bonus darüber. × nimmt ihn zurück.</p>{zeigen(excel)}</details>}</div>
}
