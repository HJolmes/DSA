import type { P } from './props'
import { abgeleitet, aendereZustand } from '../lib/calc'

/** LeP, AuP, AsP und Wunden mit Balken; auf dem Bogen und im Kampf-Reiter. */
export default function Zustand({ s, setS }: Pick<P, 's' | 'setS'>) {
  const a = abgeleitet(s.held)
  const max = { lep: a.LeP, aup: a.AuP, asp: a.AsP, wunden: Infinity }
  const set = (k: keyof typeof max, d: number) => setS(x => ({ ...x, status: { ...x.status, [k]: aendereZustand(x.status[k], d, max[k]) } }))
  const bar = (label: string, k: 'lep' | 'aup' | 'asp') => {
    const p = max[k] > 0 ? Math.max(0, Math.min(100, (s.status[k] / max[k]) * 100)) : 0
    return (
      <div className="zustand" key={k}>
        <div className="zustand-kopf"><span>{label}</span><span><b className="big">{s.status[k]}</b> <span className="mut">/ {max[k]}</span></span></div>
        <div className="balken"><span className={`balken-${k}${p <= 33 ? ' tief' : ''}`} style={{ width: `${p}%` }} /></div>
        <div className="knopfreihe">{[-5, -1, 1, 5].map(d => <button key={d} aria-label={`${label} ${d > 0 ? '+' : '−'}${Math.abs(d)}`} disabled={d < 0 ? s.status[k] <= 0 : s.status[k] >= max[k]} onClick={() => set(k, d)}>{d > 0 ? '+' : '−'}{Math.abs(d)}</button>)}
          <button disabled={s.status[k] === max[k]} onClick={() => setS(x => ({ ...x, status: { ...x.status, [k]: max[k] } }))}>voll</button></div>
      </div>)
  }
  return (
    <>
      {bar('Lebensenergie', 'lep')}{bar('Ausdauer', 'aup')}{a.AsP > 0 && bar('Astralenergie', 'asp')}
      <div className="zustand"><div className="zustand-kopf"><span>Wunden</span>
        <span className="row"><button aria-label="Wunden −1" disabled={s.status.wunden <= 0} onClick={() => set('wunden', -1)}>−1</button><b className={'big' + (s.status.wunden ? ' bad' : '')}>{s.status.wunden}</b><button aria-label="Wunden +1" onClick={() => set('wunden', 1)}>+1</button></span></div></div>
      <p className="mut">Je Wunde AT, PA, GE, INI −2; GS −1. Wundschwelle {a.Wundschwelle}.</p>
    </>
  )
}
