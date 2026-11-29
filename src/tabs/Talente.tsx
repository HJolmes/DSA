import { Fragment, useState } from 'react'
import { SKT_COLS } from '../lib/skt'
import { ATTRS, type Talent } from '../lib/types'
import { beAbzug, maxWert, schrittKosten, probe as wuerfle, type ProbeErgebnis } from '../lib/calc'
import { plan, steigereEins, zuruecknehmenLetzte } from '../lib/steigerung'
import { STANDARD_TALENTE } from '../lib/standard'
import { patch, type P } from './props'
import { Werte, ProbeInline } from './ProbeUi'
import Sel from './Sel'

export function ProbeBox({ r, titel }: { r: ProbeErgebnis; titel: string }) {
  return (
    <div className="card"><h2>{titel}</h2>
      <div>{r.wuerfe.map((d, i) => <span key={i} className={'dice ' + (d > r.werte[i] ? 'bad' : 'ok')}>{d}<br /><small className="mut">/{r.werte[i]}</small></span>)}</div>
      <p className={r.erfolg ? 'ok' : 'bad'}><b>{r.erfolg ? `Gelungen, TaP* ${r.tapStern}` : 'Misslungen'}</b>
        {r.kritisch && <> – {r.kritisch}</>}</p>
      <p className="mut">Effektiver Wert {r.effTaw}, Überschuss {r.verbraucht}</p>
    </div>)
}

export default function Talente({ s, setS, edit }: P) {
  const h = s.held
  const [erg, setErg] = useState<{ t: string; r: ProbeErgebnis } | null>(null)
  const [be, setBe] = useState(h.ruestung.be - h.ruestung.gewoehnung)
  const [mod, setMod] = useState(0)
  const gruppen = [...new Set(h.talente.map(t => t.group))]
  const w = (t: Talent) => {
    const werte = t.probe.map(a => h.eigenschaften[a].aktuell)
    setErg({ t: t.name, r: wuerfle(werte, t.taw - beAbzug(t.be, be), mod) })
  }
  return (
    <>
      <div className="card row">
        <span>AP frei: <b>{s.apFrei}</b></span>
        <label>AP hinzufügen <input type="number" id="apadd" defaultValue={0} /></label>
        <button onClick={() => { const v = Number((document.getElementById('apadd') as HTMLInputElement).value); if (v) setS(x => ({ ...x, apFrei: x.apFrei + v })) }}>+ AP</button>
        <span className="mut">ausgegeben seit Import: {s.apAusgegeben}</span>
        <label>eff. BE <input type="number" value={be} onChange={e => setBe(Number(e.target.value))} /></label>
        <label title="Positiv = erschwert, negativ = erleichtert">Erschwernis <input type="number" value={mod} onChange={e => setMod(Number(e.target.value))} /></label>
        <button disabled={!s.log.length} onClick={() => setS(zuruecknehmenLetzte)}>↶ Letzte Steigerung zurück</button>
      </div>
      {gruppen.map(g => (
        <div className="card" key={g} data-tour={g === gruppen[0] ? 'talente' : undefined}><h2>{g}e Talente</h2>
          <table><thead><tr><th>Talent</th><th>Probe (Eigenschaftswerte)</th><th>eBE</th><th>SKT</th><th className="n">TaW</th><th className="n">Max</th><th className="n">Kosten</th><th /></tr></thead><tbody>
            {h.talente.filter(t => t.group === g).map(t => {
              const pl = plan(s, 'talent', t.name, t.taw + 1)
              const max = pl.info?.max ?? maxWert(h, t.probe), kost = pl.fehler ? null : pl.summe
              const eff = t.taw - beAbzug(t.be, be)
              return (
                <Fragment key={t.name}>
                <tr>
                  <td>{t.name}</td><td><Werte h={h} probe={t.probe} /></td><td className="mut">{t.be ?? ''}</td>
                  <td>{t.skt ? <span title={pl.schritte[0]?.teile?.join(' · ') ?? ''}>{pl.schritte[0]?.spalte ?? t.skt}{pl.info?.begabt && ' ★'}{pl.info?.unfaehig && ' ✗'}</span> : <Sel value="" onChange={e => setS(x => ({ ...x, held: { ...x.held, talente: x.held.talente.map(y => y.name === t.name ? { ...y, skt: e.target.value as Talent['skt'] } : y) } }))}><option value="">?</option>{SKT_COLS.map(c => <option key={c}>{c}</option>)}</Sel>}</td>
                  <td className="n big">{edit ? <input type="number" value={t.taw} onChange={e => patch(setS, { talente: h.talente.map(y => y.name === t.name ? { ...y, taw: Number(e.target.value) } : y) })} /> : t.taw}{eff !== t.taw && <small className="mut" title="TaW minus Behinderung"> (eff. {eff})</small>}</td><td className="n mut">{max}</td><td className="n">{kost ?? '–'}</td>
                  <td>{edit && <button onClick={() => patch(setS, { talente: h.talente.filter(y => y.name !== t.name) })}>×</button>}<button disabled={!t.skt || !!pl.fehler || kost! > s.apFrei} onClick={() => setS(x => steigereEins(x, 'talent', t.name) ?? x)}>+1</button>{' '}
                    <button onClick={() => w(t)}>🎲</button></td>
                </tr>
                {erg?.t === t.name && <tr><td colSpan={8} className="inl"><ProbeInline r={erg.r} titel={`${t.name} (${t.probe.join('/')})`} onClose={() => setErg(null)} /></td></tr>}
                </Fragment>)
            })}
          </tbody></table></div>))}
      {edit && <div className="card"><h2>Talent hinzufügen</h2>
        <Sel value="" onChange={e => { const v = STANDARD_TALENTE.find(x => x.name === e.target.value); if (v) patch(setS, { talente: [...h.talente, { ...v, taw: 0 }] }) }}>
          <option value="">Standardtalent wählen …</option>
          {STANDARD_TALENTE.filter(v => !h.talente.some(t => t.name === v.name)).map(v => <option key={v.name} value={v.name}>{v.group}: {v.name}</option>)}
        </Sel></div>}
      <p className="mut">Attribute: {ATTRS.join(', ')}. Max-Wert = höchste Eigenschaft der Probe + 3 (Begabung: +5, noch nicht abgebildet).</p>
    </>
  )
}
