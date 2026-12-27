import { useEffect, useRef, useState } from 'react'
import type { P } from './props'
import { raste, rastFormel, rastRegel, wuerfleRast, type RastWurf } from '../lib/rast'
import { ATTR_NAMES, type Attr, type Status } from '../lib/types'

const ganz = (v: string) => Math.trunc(Number(v)) || 0

/** Nachtruhe: Regeneration nach den Formeln des Excel-Bogens würfeln (oder eigene Würfel eintragen) und gutschreiben. */
export default function Rast({ s, setS }: Pick<P, 's' | 'setS'>) {
  const [auf, setAuf] = useState(false), dlg = useRef<HTMLDialogElement>(null)
  const [modL, setModL] = useState('0'), [modA, setModA] = useState('0'), [au, setAu] = useState(true)
  const [wurf, setWurf] = useState<RastWurf | null>(null), [lep, setLep] = useState(''), [asp, setAsp] = useState('')
  const [fertig, setFertig] = useState<{ text: string; vorher: Status } | null>(null)
  useEffect(() => { if (auf) dlg.current?.showModal() }, [auf])
  const h = s.held, r = rastRegel(h)
  const wuerfeln = () => { const w = wuerfleRast(h, ganz(modL), ganz(modA)); setWurf(w); setLep(String(w.lep)); setAsp(String(w.asp)) }
  const uebernehmen = () => {
    const n = raste(s, ganz(lep), r.asp ? ganz(asp) : 0, au), d = (k: 'lep' | 'asp' | 'aup' | 'kap', t: string) => { const x = (n.status[k] ?? 0) - (s.status[k] ?? 0); return x > 0 ? `+${x} ${t}` : '' }
    setFertig({ vorher: s.status, text: [d('lep', 'LeP'), d('asp', 'AsP'), d('kap', 'KaP'), d('aup', 'AuP')].filter(Boolean).join(', ') || 'alles war schon voll' })
    setS(x => ({ ...x, status: n.status })); dlg.current?.close()
  }
  return <div className="rast">
    <button onClick={() => { setWurf(null); setLep(''); setAsp(''); setAuf(true) }}>🌙 Nachtruhe</button>
    {fertig && <span role="status">{fertig.text} <button onClick={() => { const v = fertig.vorher; setS(x => ({ ...x, status: v })); setFertig(null) }}>Rückgängig</button></span>}
    {auf && <dialog ref={dlg} className="anp-dialog" aria-label="Nachtruhe" onClose={() => setAuf(false)}>
      <h2>Nachtruhe</h2>
      <p><b>LeP:</b> {rastFormel(r.lep)}, +1 bei gelungener KO-Probe{r.teileLep.length > 0 && <small className="mut"><br />{r.teileLep.join(' · ')}</small>}</p>
      {r.asp && <p><b>AsP:</b> {rastFormel(r.asp)}, +1 bei gelungener IN-Probe{r.teileAsp.length > 0 && <small className="mut"><br />{r.teileAsp.join(' · ')}</small>}</p>}
      {r.asp && !r.asp.w6 && <label>Leiteigenschaft <select value={r.leit} onChange={e => { const v = e.target.value as Attr; setWurf(null); setS(x => ({ ...x, held: { ...x.held, leiteigenschaft: v } })) }}>{(['KL', 'IN', 'CH'] as Attr[]).map(a => <option key={a} value={a}>{ATTR_NAMES[a]}</option>)}</select></label>}
      <div className="row"><label title="z. B. schlechter Lagerplatz oder gute Pflege, nach Ansage des Spielleiters">Zu-/Abschlag LeP <input type="number" value={modL} onChange={e => setModL(e.target.value)} /></label>
        {r.asp && <label>Zu-/Abschlag AsP <input type="number" value={modA} onChange={e => setModA(e.target.value)} /></label>}</div>
      <button className={wurf ? '' : 'on'} onClick={wuerfeln}>{wurf ? 'Neu würfeln' : 'Würfeln'}</button>
      {wurf && <p className="mut" role="status">LeP: {wurf.textLep}{r.asp && <><br />AsP: {wurf.textAsp}</>}</p>}
      <div className="row"><label>LeP dazu <input type="number" min={0} value={lep} placeholder="eigener Wurf" onChange={e => setLep(e.target.value)} /></label>
        {r.asp && <label>AsP dazu <input type="number" min={0} value={asp} placeholder="eigener Wurf" onChange={e => setAsp(e.target.value)} /></label>}</div>
      <label className="haken"><input type="checkbox" checked={au} onChange={e => setAu(e.target.checked)} /> Ausdauer auffüllen</label>
      {r.kap && <p className="mut">Dazu 1 KaP pro Tag.</p>}
      <p className="mut">Wunden heilen hier nicht automatisch.</p>
      <div className="row"><button onClick={() => dlg.current?.close()}>Abbrechen</button><button className="on" disabled={lep === '' && asp === ''} onClick={uebernehmen}>Übernehmen</button></div>
    </dialog>}
  </div>
}
