import { useState } from 'react'
import { kaufeSf } from '../lib/steigern'
import { fehlend, KEINE_VERBILLIGUNG, kostenMit, preisVorschlag, pruefeVoraussetzungen, type Verbilligung } from '../lib/sf'
import type { P } from './props'

/** SF kaufen: Voraussetzungen prüfen, Preis vorschlagen (1./weitere), Verbilligungen und Zeitaufwand anzeigen. */
export default function SfKauf({ s, setS, regeln }: P) {
  const h = s.held
  const [q, setQ] = useState('')
  const [v, setV] = useState<Record<string, Verbilligung>>({})
  const [manuell, setManuell] = useState<Record<string, number>>({})
  if (!regeln) return <p className="mut">Für den SF-Kauf zuerst unter „Regeln“ die Regeldaten laden.</p>
  const treffer = q.trim().length >= 2 ? regeln.sf.filter(x => x.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : []
  return (
    <div>
      <input style={{ width: '100%' }} placeholder="SF suchen …" value={q} onChange={e => setQ(e.target.value)} />
      {treffer.map(x => {
        const vb = v[x.name] ?? KEINE_VERBILLIGUNG
        const pv = preisVorschlag(x, h)
        const basis = pv.ap
        const vorschlag = kostenMit(basis, vb)
        const ap = manuell[x.name] ?? vorschlag
        const pr = pruefeVoraussetzungen(x.voraussetzungen, h, regeln.sf)
        const fehlt = fehlend(pr)
        const hat = h.sf.includes(x.name)
        const ze = vb.se ? 0 : Math.ceil(ap / 5)
        return (
          <div key={x.name} className="card" style={{ marginTop: 8 }}>
            <b>{x.name}</b> <small className="mut">{x.kategorie}</small>
            <div className="mut"><small>Kosten laut Regeldaten: {x.kosten}{pv.hinweis ? ` → Vorschlag ${basis} AP (${pv.hinweis})` : ''}</small></div>
            <div>{pr.length ? pr.map((p, i) => <span key={i} className="pill" title={p.hinweis} style={{ borderColor: p.status === 'ok' ? 'var(--ok)' : p.status === 'fehlt' ? 'var(--bad)' : undefined }}>{p.status === 'ok' ? '✓' : p.status === 'fehlt' ? '✗' : '?'} {p.text}</span>) : <span className="mut">Keine Voraussetzungen angegeben.</span>}</div>
            {fehlt.length > 0 && <div className="bad"><small>Fehlt: {fehlt.map(f => f.hinweis ?? f.text).join('; ')}. Die SF wäre „ruhend“ (erworben, aber nicht nutzbar).</small></div>}
            <div className="row">
              {([['verbilligt', 'Verbilligte SF der Profession (½)'], ['akademisch', 'Akademische Ausbildung (¾)'], ['se', 'Spezielle Erfahrung (½, keine Zeit)'], ['tabu', 'Tabu (+½)']] as const).map(([k, l]) => (
                <label key={k}><input type="checkbox" checked={vb[k]} onChange={e => { setV({ ...v, [x.name]: { ...vb, [k]: e.target.checked } }); setManuell(({ [x.name]: _a, ...r }) => r) }} /> {l}</label>))}
            </div>
            <div className="row">
              <label>Preis <input type="number" value={ap} onChange={e => setManuell({ ...manuell, [x.name]: Number(e.target.value) })} /> AP</label>
              <span className="mut">Zeit ≈ {ze} ZE (AP/5)</span>
              <button disabled={hat || ap > s.apFrei || (ap <= 0 && x.ap !== 0)} onClick={() => setS(st => kaufeSf(st, x.name, ap, fehlt.length ? 'Voraussetzungen unvollständig' : '') ?? st)}>{hat ? 'vorhanden' : 'Kaufen'}</button>
            </div>
          </div>)
      })}
      <p className="mut">AP frei: {s.apFrei}. ⚠ Verbilligungsfaktoren und Zeitaufwand stammen aus der Vault, nicht aus deinem Buch: bitte abgleichen. Voraussetzungen werden nur geprüft, wenn sie als Eigenschaft, Talent/Zauber oder SF lesbar sind („?“ = bitte selbst prüfen).</p>
    </div>
  )
}
