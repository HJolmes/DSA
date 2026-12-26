import { useState } from 'react'
import type { P } from './props'
import { useSchmal } from './Klapp'
import { abgeleitet, aendereZustand } from '../lib/calc'

/** LeP, AuP, AsP und Wunden: je eine Zeile mit −1/+1, Antippen des Namens zeigt −5/+5/voll; ab Tabletbreite stehen alle Knöpfe direkt unter dem Balken. Auf dem Bogen und im Kampf-Reiter. */
export default function Zustand({ s, setS }: Pick<P, 's' | 'setS'>) {
  const a = abgeleitet(s.held)
  const schmal = useSchmal()
  const [auf, setAuf] = useState('')
  const max = { lep: a.LeP, aup: a.AuP, asp: a.AsP, wunden: Infinity }
  const set = (k: keyof typeof max, d: number) => setS(x => ({ ...x, status: { ...x.status, [k]: aendereZustand(x.status[k], d, max[k]) } }))
  const knopf = (label: string, k: keyof typeof max, d: number) => <button aria-label={`${label} ${d > 0 ? '+' : '−'}${Math.abs(d)}`} disabled={d < 0 ? s.status[k] <= 0 : s.status[k] >= max[k]} onClick={() => set(k, d)}>{d > 0 ? '+' : '−'}{Math.abs(d)}</button>
  const bar = (label: string, k: 'lep' | 'aup' | 'asp') => {
    const p = max[k] > 0 ? Math.max(0, Math.min(100, (s.status[k] / max[k]) * 100)) : 0
    return (
      <div className="zustand">
        <div className="zustand-kopf">{schmal ? <button className="klapp" aria-expanded={auf === k} title="−5, +5 und voll anzeigen" onClick={() => setAuf(auf === k ? '' : k)}>{label}</button> : <span className="zustand-name">{label}</span>}
          {schmal && knopf(label, k, -1)}<span className="zustand-wert"><b className="big">{s.status[k]}</b><span className="mut">/{max[k]}</span></span>{schmal && knopf(label, k, 1)}</div>
        <div className="balken"><span className={`balken-${k}${p <= 33 ? ' tief' : ''}`} style={{ width: `${p}%` }} /></div>
        {(!schmal || auf === k) && <div className="knopfreihe">{knopf(label, k, -5)}{!schmal && <>{knopf(label, k, -1)}{knopf(label, k, 1)}</>}{knopf(label, k, 5)}<button disabled={s.status[k] === max[k]} onClick={() => setS(x => ({ ...x, status: { ...x.status, [k]: max[k] } }))}>voll</button></div>}
      </div>)
  }
  return (
    <>
      {bar('Lebensenergie', 'lep')}{bar('Ausdauer', 'aup')}{a.AsP > 0 && bar('Astralenergie', 'asp')}
      <div className="zustand"><div className="zustand-kopf"><span className="zustand-name">Wunden</span>{knopf('Wunden', 'wunden', -1)}<span className="zustand-wert"><b className={'big' + (s.status.wunden ? ' bad' : '')}>{s.status.wunden}</b></span>{knopf('Wunden', 'wunden', 1)}</div></div>
      <p className="mut klein">Wundschwelle {a.Wundschwelle}{s.status.wunden > 0 && ' · je Wunde AT, PA, GE, INI −2; GS −1'}</p>
    </>
  )
}
