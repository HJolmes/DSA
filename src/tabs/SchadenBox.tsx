import { useState } from 'react'
import { formelText, nachRuestung, parseFormel, wuerfeln, type Formel } from '../lib/schaden'

export interface SchadenQuelle { titel: string; formel: string; hinweis?: string; zfw?: number; kkBonus?: number; maxWuerfel?: number; ignoriertRs?: boolean; text?: string }

/** Würfelt Schaden, zieht RS ab und zeigt Wunden. Formel ist editierbar; Regeltext steht zur Gegenprobe da. */
export default function SchadenBox({ q, onClose }: { q: SchadenQuelle; onClose: () => void }) {
  const f0 = parseFormel(q.formel)
  const [formel, setFormel] = useState(f0 ? formelText(f0) : q.formel)
  const [zfp, setZfp] = useState(q.zfw ? Math.max(1, Math.ceil(q.zfw / 2)) : 0)
  const [wz, setWz] = useState(q.maxWuerfel ?? 0)
  const [rs, setRs] = useState(0), [ko, setKo] = useState(10), [ign, setIgn] = useState(!!q.ignoriertRs)
  const [erg, setErg] = useState<{ w: number[]; f: Formel; tp: number } | null>(null)
  const wuerfle = () => {
    const f = parseFormel(formel)
    if (!f) return
    const n = q.maxWuerfel ? Math.min(wz, q.maxWuerfel) : f.n
    const w = wuerfeln(n, f.s)
    setErg({ w: w.wuerfe, f, tp: w.summe + f.add + (f.zfp ? zfp : 0) + (q.kkBonus ?? 0) })
  }
  const t = erg ? nachRuestung(erg.tp, rs, ko, ign) : null
  return (
    <div className="card"><h2>Schaden: {q.titel}</h2>
      <div className="row">
        <label>Formel <input style={{ width: 130 }} value={formel} onChange={e => setFormel(e.target.value)} /></label>
        {q.maxWuerfel !== undefined && <label>Würfel (max. {q.maxWuerfel}) <input type="number" value={wz} onChange={e => setWz(Number(e.target.value))} /></label>}
        {parseFormel(formel)?.zfp && <label>ZfP* <input type="number" value={zfp} onChange={e => setZfp(Number(e.target.value))} /></label>}
        {q.kkBonus !== undefined && <span className="mut">TP/KK-Bonus {q.kkBonus >= 0 ? '+' : ''}{q.kkBonus}</span>}
        <label>Ziel RS <input type="number" value={rs} onChange={e => setRs(Number(e.target.value))} /></label>
        <label>Ziel KO <input type="number" value={ko} onChange={e => setKo(Number(e.target.value))} /></label>
        <label><input type="checkbox" checked={ign} onChange={e => setIgn(e.target.checked)} /> ignoriert RS</label>
        <button className="on" onClick={wuerfle}>Würfeln</button><button onClick={onClose}>Schließen</button>
      </div>
      {erg && t && <p><b className="big">{t.tp} TP</b> ({erg.w.join('+')}{erg.f.add ? `${erg.f.add > 0 ? '+' : ''}${erg.f.add}` : ''}{erg.f.zfp ? `+${zfp}` : ''}{q.kkBonus ? `${q.kkBonus > 0 ? '+' : ''}${q.kkBonus}` : ''}) − RS {t.rs} = <b className="big">{t.sp} SP</b>
        {t.wunden > 0 ? <b className="bad"> · {t.wunden} Wunde{t.wunden > 1 ? 'n' : ''}</b> : <span className="ok"> · keine Wunde</span>}
        {!ign && t.ruestungVerschleiss > 0 && <span className="mut"> · Rüstung −{t.ruestungVerschleiss} RS (nur bei Feuer-/Ignifaxius-Regel)</span>}</p>}
      {q.hinweis && <p className="mut">{q.hinweis}</p>}
      {q.text && <details><summary className="mut">Regeltext (zur Gegenprobe mit deinem Buch)</summary><p>{q.text}</p></details>}
    </div>
  )
}
