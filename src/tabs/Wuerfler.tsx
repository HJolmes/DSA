import { useState } from 'react'
import { ATTRS, ATTR_NAMES, type Attr, type Spielstand } from '../lib/types'
import { probe as wuerfle, type ProbeErgebnis } from '../lib/calc'
import { Ausgang, Wurf } from './ProbeUi'
import Sel from './Sel'

export default function Wuerfler({ s }: { s: Spielstand }) {
  const h = s.held
  const [sel, setSel] = useState<Attr[]>(['MU', 'KL', 'IN'])
  const [taw, setTaw] = useState(5)
  const [mod, setMod] = useState(0)
  const [r, setR] = useState<{ r: ProbeErgebnis; namen: string[] } | null>(null)
  const [w20, setW20] = useState<number | null>(null)
  const pick = (i: number, a: Attr) => setSel(x => x.map((y, j) => (j === i ? a : y)))
  return (
    <>
      <div className="card" data-tour="wuerfler"><h2>Freie Probe (3W20)</h2>
        <div className="row">
          {sel.map((a, i) => <Sel key={i} value={a} onChange={e => pick(i, e.target.value as Attr)}>{ATTRS.map(k => <option key={k} value={k}>{k} {h.eigenschaften[k].aktuell} – {ATTR_NAMES[k]}</option>)}</Sel>)}
          <label>TaW/ZfW <input type="number" value={taw} onChange={e => setTaw(Number(e.target.value))} /></label>
          <label>Erschwernis <input type="number" value={mod} onChange={e => setMod(Number(e.target.value))} /></label>
          <button className="on" onClick={() => setR({ namen: sel, r: wuerfle(sel.map(a => h.eigenschaften[a].aktuell), taw, mod) })}>Würfeln</button>
        </div>
        <p className="mut">Erschwernis positiv = schwerer, negativ = Erleichterung.</p></div>
      {r && <div className="card"><h2>Ergebnis</h2><div className="probe" role="status"><Wurf r={r.r} namen={r.namen} /><Ausgang r={r.r} /></div></div>}
      <div className="card"><h2>Einzelwürfel</h2>
        <button onClick={() => setW20(1 + Math.floor(Math.random() * 20))}>W20</button>{' '}
        <button onClick={() => setW20(1 + Math.floor(Math.random() * 6))}>W6</button>{' '}
        {w20 !== null && <span className="big">{w20}</span>}</div>
    </>
  )
}
