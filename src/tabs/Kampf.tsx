import { abgeleitet, beAbzug, maxWert, schrittKosten } from '../lib/calc'
import { STANDARD_KAMPFTALENTE } from '../lib/standard'
import { plan, steigereEins } from '../lib/steigerung'
import { Fragment, useState } from 'react'
import { patch, type P } from './props'
import { parseTpKk, tpKk } from '../lib/schaden'
import SchadenBox, { type SchadenQuelle } from './SchadenBox'
import Sel from './Sel'

export default function Kampf({ s, setS, edit }: P) {
  const h = s.held, a = abgeleitet(h)
  const effBe = Math.max(0, h.ruestung.be - h.ruestung.gewoehnung)
  const [neu, setNeu] = useState('')
  const [schaden, setSchaden] = useState<SchadenQuelle | null>(null)
  const [wurf, setWurf] = useState<{ w: string; text: string; ok: boolean | null } | null>(null)
  const ini = a.INI - effBe - 2 * s.status.wunden
  const upW = (name: string, p: Partial<(typeof h.waffen)[number]>) => patch(setS, { waffen: h.waffen.map(y => y.name === name ? { ...y, ...p } : y) })
  const setAt = (name: string, v: number) =>
    setS(x => ({ ...x, held: { ...x.held, kampftalente: x.held.kampftalente.map(k => k.name === name ? { ...k, atPlus: v } : k) } }))
  return (
    <>
      <div className="card"><h2>Rüstung & Initiative</h2>
        <p>{h.ruestung.name}: RS {h.ruestung.rs}, BE {h.ruestung.be}, Rüstungsgewöhnung −{h.ruestung.gewoehnung} → eff. BE <b>{effBe}</b></p>
        <p>INI = INI-Basis {a.INI} − eBE {effBe} − Wunden {2 * s.status.wunden} = <b className="big">{ini}</b> (+1W6)</p>
        <p className="mut">AT-Basis {a.ATB}, PA-Basis {a.PAB}, FK-Basis {a.FKB}. Wunden: AT, PA, GE −2 je Wunde (siehe Bogen).</p></div>
      <div className="card" data-tour="waffen"><h2>Waffen</h2>
        <table><thead><tr><th>Waffe</th><th>Talent</th><th>TP</th><th>DK</th><th className="n">AT</th><th className="n">PA</th><th>WM</th><th>TP/KK</th><th />{edit && <th />}</tr></thead><tbody>
          {h.waffen.map(w => {
            const k = h.kampftalente.find(x => x.name === w.talent)
            const at = k ? a.ATB + (k.atPlus ?? 0) - beAbzug(k.be, effBe) + w.wmAt - 2 * s.status.wunden : null
            const pa = k ? a.PAB + (k.taw - (k.atPlus ?? 0)) - beAbzug(k.be, effBe) + w.wmPa - 2 * s.status.wunden : null
            return <Fragment key={w.name}><tr><td>{w.name}</td><td>{w.talent}</td><td>{w.tp}</td><td>{w.dk}</td>
              <td className="n big">{at ?? '–'}</td><td className="n big">{pa ?? '–'}</td><td className="mut">{edit ? <>
                <input type="number" value={w.wmAt} onChange={e => upW(w.name, { wmAt: Number(e.target.value) })} />/<input type="number" value={w.wmPa} onChange={e => upW(w.name, { wmPa: Number(e.target.value) })} /></> : `${w.wmAt}/${w.wmPa}`}</td>
              <td>{edit ? <input style={{ width: 60 }} value={w.tpkk ?? ''} placeholder="11/5" onChange={e => upW(w.name, { tpkk: e.target.value })} /> : <span className="mut">{w.tpkk ?? ''}</span>}</td>
              <td><button title="Schaden würfeln" onClick={() => {
                const kk = h.eigenschaften.KK.aktuell, p = parseTpKk(w.tpkk)
                setSchaden({ titel: w.name, formel: w.tp, kkBonus: p ? tpKk(kk, p[0], p[1]) : undefined,
                  hinweis: `${p ? '' : 'Kein TP/KK hinterlegt (Bearbeiten-Modus). '}TP/KK: pro vollem Schritt über der Schwelle +1 TP, darunter pro angefangenem Schritt −1 (bitte mit dem Buch abgleichen). Zusatzschaden (z. B. Feuer) bitte einzeln würfeln.` })
              }}>⚔</button>{' '}
                <button title="Attacke würfeln" disabled={at === null} onClick={() => { const d = 1 + Math.floor(Math.random() * 20); setWurf({ w: w.name, ok: d === 1 || d === 20 ? null : d <= at!, text: `Attacke: W20 = ${d} gegen AT ${at} → ${d === 1 ? 'möglicher glücklicher Treffer (Bestätigungswurf)' : d === 20 ? 'möglicher Patzer (Bestätigungswurf)' : d <= at! ? 'Treffer' : 'verfehlt'}` }) }}>AT</button>{' '}
                <button title="Parade würfeln" disabled={pa === null} onClick={() => { const d = 1 + Math.floor(Math.random() * 20); setWurf({ w: w.name, ok: d === 1 || d === 20 ? null : d <= pa!, text: `Parade: W20 = ${d} gegen PA ${pa} → ${d === 1 ? 'mögliche glückliche Parade (Bestätigungswurf)' : d === 20 ? 'möglicher Patzer (Bestätigungswurf)' : d <= pa! ? 'pariert' : 'nicht pariert'}` }) }}>PA</button></td>
              {edit && <td><button onClick={() => patch(setS, { waffen: h.waffen.filter(y => y.name !== w.name) })}>×</button></td>}</tr>
              {wurf?.w === w.name && <tr><td colSpan={10} className="inl"><div className="inline"><b className={wurf.ok === null ? '' : wurf.ok ? 'ok' : 'bad'}>{wurf.text}</b> <button onClick={() => setWurf(null)}>×</button></div></td></tr>}
              {schaden?.titel === w.name && <tr><td colSpan={10} className="inl"><SchadenBox key={schaden.titel} q={schaden} onClose={() => setSchaden(null)} /></td></tr>}
            </Fragment>
          })}
        </tbody></table>
        {edit && <div className="row">
          <input placeholder="Waffenname" value={neu} onChange={e => setNeu(e.target.value)} />
          <button disabled={!neu.trim()} onClick={() => { patch(setS, { waffen: [...h.waffen, { name: neu.trim(), talent: h.kampftalente[0]?.name ?? '', tp: '1W+4', dk: 'N', at: null, pa: null, wmAt: 0, wmPa: 0, ini: 0, bf: '' }] }); setNeu('') }}>+ Waffe</button>
          <span className="mut">Talent/TP/DK danach hier ändern:</span></div>}
        {edit && h.waffen.map(w => <div className="row" key={w.name}><b>{w.name}</b>
          <Sel value={w.talent} onChange={e => upW(w.name, { talent: e.target.value })}>{h.kampftalente.map(k => <option key={k.name}>{k.name}</option>)}</Sel>
          <input style={{ width: 110 }} value={w.tp} onChange={e => upW(w.name, { tp: e.target.value })} />
          <input style={{ width: 50 }} value={w.dk} onChange={e => upW(w.name, { dk: e.target.value })} /></div>)}
        <p className="mut">AT/PA = Basis + Verteilung des TaW − eBE + Waffenmodifikator. Die Werte im Original-Bogen weichen ggf. bei der BE-Anrechnung ab: Vergleiche mit deinem Blatt (Magierstab: AT 10 / PA 9).</p></div>
      <div className="card"><h2>Kampftalente</h2>
        <div className="mut">AP frei: <b>{s.apFrei}</b></div>
        <table><thead><tr><th>Talent</th><th>SKT</th><th>BE</th><th className="n">TaW</th><th className="n">AT+</th><th className="n">PA+</th><th className="n">AP</th><th /></tr></thead><tbody>
          {h.kampftalente.map(k => {
            const pl = plan(s, 'kampf', k.name, k.taw + 1), kost = pl.fehler ? NaN : pl.summe, at = k.atPlus ?? 0
            return <tr key={k.name}><td>{k.name}</td><td><span title={pl.schritte[0]?.teile?.join(' · ') ?? ''}>{pl.schritte[0]?.spalte ?? k.skt}{pl.info?.begabt && ' ★'}{pl.info?.unfaehig && ' ✗'}</span></td><td className="mut">{k.be}</td><td className="n big">{edit ? <input type="number" value={k.taw} onChange={e => patch(setS, { kampftalente: h.kampftalente.map(y => y.name === k.name ? { ...y, taw: Number(e.target.value) } : y) })} /> : k.taw}</td>
              <td className="n"><input type="number" value={at} min={0} max={k.taw} onChange={e => setAt(k.name, Math.min(k.taw, Math.max(0, Number(e.target.value))))} /></td>
              <td className="n">{k.taw - at}</td><td className="n">{Number.isNaN(kost) ? '–' : kost}</td>
              <td><button disabled={!!pl.fehler || kost > s.apFrei} onClick={() => setS(x => steigereEins(x, 'kampf', k.name) ?? x)}>+1</button></td></tr>
          })}
        </tbody></table>
        <p className="mut">AT-Verteilung für Stäbe ist aus deinem Bogen (AT 11 / PA 10) abgeleitet, die anderen Talente sind auf 0 gesetzt: bitte anpassen.</p></div>
    </>
  )
}
