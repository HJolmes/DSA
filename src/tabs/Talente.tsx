import { Fragment, useState } from 'react'
import { SKT_COLS } from '../lib/skt'
import { type Talent } from '../lib/types'
import { HeldAnp } from './Anp'
import { beAbzug, effBe, eig, maxWert, wert, probe as wuerfle, type ProbeErgebnis } from '../lib/calc'
import { plan, steigereEins, zuruecknehmenLetzte } from '../lib/steigerung'
import { STANDARD_TALENTE } from '../lib/standard'
import { patch, type P } from './props'
import { Werte, ProbeInline } from './ProbeUi'
import { Hilfe, Karte, useKlapp, useSchmal } from './Klapp'
import Sel, { norm } from './Sel'

const GRUPPEN: Record<string, string> = { Körperlich: 'Körperliche Talente', Gesellschaft: 'Gesellschaftliche Talente', Natur: 'Naturtalente', Wissen: 'Wissenstalente', Handwerk: 'Handwerkstalente', Eigene: 'Eigene Talente' }

export default function Talente({ s, setS, edit }: P) {
  const h = s.held
  const [erg, setErg] = useState<{ t: string; r: ProbeErgebnis } | null>(null)
  const [be, setBe] = useState(effBe(h))
  const [mod, setMod] = useState(0)
  const kl = useKlapp(), schmal = useSchmal()
  const [suche, setSuche] = useState('')
  const sq = norm(suche.trim())
  const sichtbar = h.talente.filter(t => !sq || norm(t.name).includes(sq))
  const gruppen = [...new Set(sichtbar.map(t => t.group))]
  const w = (t: Talent) => {
    const werte = t.probe.map(a => eig(h, a))
    setErg({ t: t.name, r: wuerfle(werte, wert(h, 'T:' + t.name, t.taw) - beAbzug(t.be, be), mod) })
  }
  return (
    <>
      <div className="card row werkzeug">
        <input type="search" aria-label="Talent suchen" placeholder="Talent suchen …" value={suche} onChange={e => setSuche(e.target.value)} />
        <details className="optionen" open={!schmal}><summary>Erschwernis {mod} · eff. BE {be}</summary><div className="row">
        <label title="Positiv = erschwert, negativ = erleichtert">Erschwernis <input type="number" value={mod} onChange={e => setMod(Number(e.target.value))} /></label>
        <label title="Behinderung nach Rüstungsgewöhnung">eff. BE <input type="number" value={be} onChange={e => setBe(Number(e.target.value))} /></label>
        <button disabled={!s.log.length} onClick={() => setS(zuruecknehmenLetzte)}>↶ Letzte Steigerung zurück</button></div></details>
      </div>
      {!gruppen.length && <div className="card mut">{sq ? `Kein Talent gefunden für „${suche}“.` : 'Noch keine Talente.'}</div>}
      {gruppen.map(g => (
        <Karte key={g + (sq ? '?' : '')} titel={GRUPPEN[g] ?? g} info={sichtbar.filter(t => t.group === g).length} data-tour={g === gruppen[0] ? 'talente' : undefined}>
          <table className="karten"><thead><tr><th>Talent</th><th>Probe (Eigenschaftswerte)</th><th>eBE</th><th>SKT</th><th className="n">TaW</th><th className="n">Max</th><th className="n">AP</th><th /><th /></tr></thead><tbody>
            {sichtbar.filter(t => t.group === g).map(t => {
              const pl = plan(s, 'talent', t.name, t.taw + 1)
              const max = pl.info?.max ?? maxWert(h, t.probe), kost = pl.fehler ? null : pl.summe
              const taw = wert(h, 'T:' + t.name, t.taw), eff = taw - beAbzug(t.be, be)
              return (
                <Fragment key={t.name}>
                <tr {...kl.zeile(t.name)}>
                  <td className="titel">{kl.titel(t.name, t.name)}</td><td data-l="Probe"><Werte h={h} probe={t.probe} /></td><td className="mut" data-l="eBE">{t.be ?? ''}</td>
                  <td data-l="SKT">{t.skt ? <span title={pl.schritte[0]?.teile?.join(' · ') ?? ''}>{pl.schritte[0]?.spalte ?? t.skt}{pl.info?.begabt && ' ★'}{pl.info?.unfaehig && ' ✗'}</span> : <Sel value="" onChange={e => setS(x => ({ ...x, held: { ...x.held, talente: x.held.talente.map(y => y.name === t.name ? { ...y, skt: e.target.value as Talent['skt'] } : y) } }))}><option value="">?</option>{SKT_COLS.map(c => <option key={c}>{c}</option>)}</Sel>}</td>
                  <td className="n big kern" data-l="TaW">{edit ? <input type="number" value={t.taw} onChange={e => patch(setS, { talente: h.talente.map(y => y.name === t.name ? { ...y, taw: Number(e.target.value) } : y) })} /> : null}<HeldAnp s={s} setS={setS} edit={edit} nurKnopf k={'T:' + t.name} name={t.name} std={t.taw} />{eff !== taw && <small className="mut" title="TaW minus Behinderung"> (eff. {String(eff).replace('-', '−')})</small>}</td><td className="n mut" data-l="Max">{max}</td><td className="n nurpc" data-l="AP">{kost ?? '–'}</td>
                  <td className="akt kern"><button title="Probe würfeln" aria-label={`${t.name}: Probe würfeln`} onClick={() => w(t)}>🎲</button></td>
                  <td className="akt unten">{edit ? <button className="weg" title="Talent entfernen" aria-label={`${t.name} entfernen`} onClick={() => { if (confirm(`Talent „${t.name}“ entfernen?`)) patch(setS, { talente: h.talente.filter(y => y.name !== t.name) }) }}>×<span className="nurm"> Entfernen</span></button>
                      : <button aria-label={`${t.name} steigern`} title={pl.fehler ?? (kost! > s.apFrei ? `Zu wenig AP (${kost} nötig)` : `Für ${kost} AP steigern`)} disabled={!t.skt || !!pl.fehler || kost! > s.apFrei} onClick={() => setS(x => steigereEins(x, 'talent', t.name) ?? x)}>+1<span className="nurm"> steigern{kost !== null && ` · ${kost} AP`}</span></button>}</td>
                </tr>
                {erg?.t === t.name && <tr><td colSpan={9} className="inl"><ProbeInline r={erg.r} titel={t.name} namen={t.probe} onClose={() => setErg(null)} /></td></tr>}
                </Fragment>)
            })}
          </tbody></table></Karte>))}
      {edit && <div className="card"><h2>Talent hinzufügen</h2>
        <Sel value="" onChange={e => { const v = STANDARD_TALENTE.find(x => x.name === e.target.value); if (v) patch(setS, { talente: [...h.talente, { ...v, taw: 0 }] }) }}>
          <option value="">Standardtalent wählen …</option>
          {STANDARD_TALENTE.filter(v => !h.talente.some(t => t.name === v.name)).map(v => <option key={v.name} value={v.name}>{v.group}: {v.name}</option>)}
        </Sel></div>}
      <Hilfe>Max = höchste Eigenschaft der Probe +3 (mit Begabung +5). AP = Kosten für den nächsten Punkt. AP gutschreiben: Reiter „Steigern“.</Hilfe>
    </>
  )
}
