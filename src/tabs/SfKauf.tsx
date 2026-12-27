import { useMemo, useState } from 'react'
import { kaufeSf } from '../lib/steigern'
import { fehlend, KEINE_VERBILLIGUNG, kostenMit, preisVorschlag, pruefeVoraussetzungen, type Verbilligung } from '../lib/sf'
import { hatSf, sfAngebot } from '../lib/sfliste'
import { traegeSfNach } from '../lib/steigerung'
import { norm } from '../lib/suche'
import { Name } from './Info'
import type { P } from './props'

/** suche = Suchtext von außen (Reiter „Steigern“), sonst eigenes Suchfeld. */
/** SF kaufen: Voraussetzungen prüfen, Preis vorschlagen (1./weitere), Verbilligungen und Zeitaufwand anzeigen. */
export default function SfKauf({ s, setS, regeln, suche }: Pick<P, 's' | 'setS' | 'regeln'> & { suche?: string }) {
  const h = s.held
  const [eigen, setQ] = useState(''), q = suche ?? eigen
  const [zusatz, setZusatz] = useState<Record<string, string>>({}), [auf, setAuf] = useState<string | null>(null)
  const angebot = useMemo(() => sfAngebot(h, regeln), [h, regeln])
  const [v, setV] = useState<Record<string, Verbilligung>>({})
  const [manuell, setManuell] = useState<Record<string, number>>({})
  if (!angebot.length) return <p className="mut">Noch keine Liste der Sonderfertigkeiten: Excel-Bogen neu einlesen („Helden“ → „Aus Excel aktualisieren“) oder unter „Regeln“ die Regeldaten laden.</p>
  const f = norm(q.trim()), alle = f.length >= 2 ? angebot.filter(x => norm(x.name).includes(f)) : [], treffer = alle.slice(0, 40)
  return (
    <div>
      {suche === undefined && <input type="search" style={{ width: '100%' }} placeholder="SF suchen …" value={q} onChange={e => setQ(e.target.value)} />}
      {treffer.map(x => {
        const vb = v[x.name] ?? KEINE_VERBILLIGUNG
        const pv = x.excel ? { ap: x.excel, hinweis: '' } : preisVorschlag(x, h)
        const basis = pv.ap
        const vorschlag = kostenMit(basis, vb)
        const ap = manuell[x.name] ?? vorschlag
        const pr = pruefeVoraussetzungen(x.voraussetzungen, h, angebot)
        const fehlt = fehlend(pr)
        const z = (zusatz[x.name] ?? '').trim(), name = z ? `${x.name} (${z})` : x.name, hat = z ? h.sf.includes(name) : hatSf(h, x.name)
        if (auf !== x.name) return <div key={x.name} className="sfzeile"><span><b><Name art="sf" name={x.name} /></b> <small className="mut">{x.kategorie}</small></span><span className="n">{vorschlag ? `${vorschlag} AP` : 'Preis offen'}</span>
          <button aria-label={`${x.name} ansehen`} onClick={() => setAuf(x.name)}>{hat ? '✓ vorhanden' : 'Lernen …'}</button></div>
        const ze = vb.se ? 0 : Math.ceil(ap / 5)
        return (
          <div key={x.name} className="card" style={{ margin: '8px 0' }}>
            <b><Name art="sf" name={x.name} /></b> <small className="mut">{x.kategorie}</small> <button onClick={() => setAuf(null)}>Schließen</button>
            <div className="mut"><small>{x.excel ? <>Preis laut deinem Excel-Bogen: <b>{x.excel} AP</b>, dessen Vergünstigungen sind schon enthalten.</> : <>Kosten laut Regeldaten: {x.kosten}</>}{pv.hinweis ? ` → Vorschlag ${basis} AP (${pv.hinweis})` : ''}</small></div>
            <div>{pr.length ? pr.map((p, i) => <span key={i} className="pill" title={p.hinweis} style={{ borderColor: p.status === 'ok' ? 'var(--ok)' : p.status === 'fehlt' ? 'var(--bad)' : undefined }}>{p.status === 'ok' ? '✓' : p.status === 'fehlt' ? '✗' : '?'} {p.text}</span>) : <span className="mut">{x.excel && !x.effekt ? 'Voraussetzungen: Namen antippen oder im Regelbuch prüfen.' : 'Keine Voraussetzungen angegeben.'}</span>}</div>
            {fehlt.length > 0 && <div className="bad"><small>Fehlt: {fehlt.map(f => f.hinweis ?? f.text).join('; ')}. Die SF wäre „ruhend“ (erworben, aber nicht nutzbar).</small></div>}
            <div className="row">
              {([['verbilligt', 'Verbilligte SF der Profession (½)'], ['akademisch', 'Akademische Ausbildung (¾)'], ['se', 'Spezielle Erfahrung (½, keine Zeit)'], ['tabu', 'Tabu (+½)']] as const).filter(([k]) => !x.excel || k === 'se' || k === 'tabu').map(([k, l]) => (
                <label key={k}><input type="checkbox" checked={vb[k]} onChange={e => { setV({ ...v, [x.name]: { ...vb, [k]: e.target.checked } }); setManuell(({ [x.name]: _a, ...r }) => r) }} /> {l}</label>))}
            </div>
            <div className="row">
              <label>Zusatz <input placeholder="z. B. Region, Rüstung" value={zusatz[x.name] ?? ''} onChange={e => setZusatz({ ...zusatz, [x.name]: e.target.value })} /></label>
              <label>Preis <input type="number" value={ap} onChange={e => setManuell({ ...manuell, [x.name]: Number(e.target.value) })} /> AP</label>
              <span className="mut">Zeit ≈ {ze} ZE (AP/5)</span>
              <button disabled={hat || ap > s.apFrei || (ap <= 0 && x.ap !== 0)} onClick={() => setS(st => kaufeSf(st, name, ap, fehlt.length ? 'Voraussetzungen unvollständig' : '') ?? st)}>{hat ? 'vorhanden' : `Für ${ap} AP lernen`}</button>
              <button disabled={hat} title="Eintragen, ohne AP abzuziehen" onClick={() => setS(st => traegeSfNach(st, name) ?? st)}>Schon bezahlt: nachtragen</button>
            </div>
          </div>)
      })}
      {alle.length > treffer.length && <p className="mut">{alle.length - treffer.length} weitere: Suche genauer eingeben.</p>}
      <p className="mut">AP frei: {s.apFrei}. ⚠ Verbilligungsfaktoren und Zeitaufwand stammen aus der Vault, nicht aus deinem Buch: bitte abgleichen. Voraussetzungen werden nur geprüft, wenn sie als Eigenschaft, Talent/Zauber oder SF lesbar sind („?“ = bitte selbst prüfen).</p>
    </div>
  )
}
