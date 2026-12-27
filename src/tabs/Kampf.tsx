import Anp, { HeldAnp } from './Anp'
import { abgeleitet, beNahkampf, talentWert, effBe as effBeVon, effBeStd, eig, mitAnp, wert, maxWert, schrittKosten } from '../lib/calc'
import { STANDARD_KAMPFTALENTE } from '../lib/standard'
import { Titel } from './Info'
import { plan, steigereEins } from '../lib/steigerung'
import { Fragment, useState } from 'react'
import { patch, type P } from './props'
import { parseTpKk, tpKk } from '../lib/schaden'
import SchadenBox, { type SchadenQuelle } from './SchadenBox'
import Sel from './Sel'
import Zustand from './Zustand'
import Fernkampf from './Fernkampf'
import { Hilfe, Karte, useKlapp, useSchmal } from './Klapp'

const FERN = new Set(STANDARD_KAMPFTALENTE.filter(k => k.art === 'Fernkampf').map(k => k.name))

export default function Kampf({ s, setS, edit }: P) {
  const h = s.held, a = abgeleitet(h), kl = useKlapp(), schmal = useSchmal()
  const [alleKt, setAlleKt] = useState(false)
  // Handy: ungelernte Kampftalente ausblenden, bis man sie braucht
  const ktSichtbar = !schmal || edit || alleKt ? h.kampftalente : h.kampftalente.filter(k => talentWert(h, k) > 0 || h.waffen.some(w => w.talent === k.name) || !!h.fernwaffen?.some(w => w.talent === k.name))
  const effBe = effBeVon(h), wu = 2 * s.status.wunden, rs = wert(h, 'R:RS', h.ruestung.rs)
  const [neu, setNeu] = useState('')
  const [schaden, setSchaden] = useState<(SchadenQuelle & { i: number }) | null>(null)
  const [wurf, setWurf] = useState<{ w: number; text: string; ok: boolean | null } | null>(null)
  const iniStd = a.INI - effBe, ini = wert(h, 'R:INI', iniStd) - wu
  const upW = (i: number, p: Partial<(typeof h.waffen)[number]>) => patch(setS, { waffen: h.waffen.map((y, j) => j === i ? { ...y, ...p } : y) })
  const setAt = (name: string, v: number) =>
    setS(x => ({ ...x, held: { ...x.held, kampftalente: x.held.kampftalente.map(k => k.name === name ? { ...k, atPlus: v } : k) } }))
  return (
    <>
      <div className="grid"><div className="card"><h2>Zustand</h2><Zustand s={s} setS={setS} /></div>
      <Karte titel="Rüstung & Initiative" info={`INI ${ini} · RS ${rs}`} zu>
        <p>{h.ruestung.name}: RS <b><HeldAnp s={s} setS={setS} edit={edit} k="R:RS" name="Rüstungsschutz (RS)" std={h.ruestung.rs} /></b>, BE {h.ruestung.be}, Rüstungsgewöhnung −{h.ruestung.gewoehnung} → eff. BE <b><HeldAnp s={s} setS={setS} edit={edit} k="R:BE" name="Behinderung (eff. BE)" std={effBeStd(h)} /></b></p>
        <p>INI = INI-Basis {a.INI} − eBE {effBe} − Wunden {2 * s.status.wunden} = <b className="big"><HeldAnp s={s} setS={setS} edit={edit} k="R:INI" name="Initiative" std={iniStd} abzug={wu} /></b> (+1W6)</p>
        <p className="mut">AT-Basis {a.ATB}, PA-Basis {a.PAB}, FK-Basis {a.FKB}. AT und PA unten enthalten schon −2 je Wunde.</p></Karte></div>
      <div className="card" data-tour="waffen"><h2>Waffen</h2>
        {!h.waffen.length && <p className="mut">Noch keine Waffen. Über „Bearbeiten“ hinzufügen.</p>}
        {!!h.waffen.length && <table className="karten"><thead><tr><th>Waffe</th><th>Talent</th><th>TP</th><th>DK</th><th className="n">AT</th><th className="n">PA</th><th>WM</th><th>TP/KK</th><th />{edit && <th />}</tr></thead><tbody>
          {h.waffen.map((w, i) => {
            const k = h.kampftalente.find(x => x.name === w.talent)
            const atStd = k ? a.ATB + (k.atPlus ?? 0) - beNahkampf(k.be, effBe).at + w.wmAt : null
            const paStd = k ? a.PAB + (talentWert(h, k) - (k.atPlus ?? 0)) - beNahkampf(k.be, effBe).pa + w.wmPa : null
            const eff = (std: number | null, x: 'at' | 'pa') => std === null && w.anp?.[x]?.fest === undefined ? null : mitAnp(w.anp?.[x], std ?? 0) - wu
            const at = eff(atStd, 'at'), pa = eff(paStd, 'pa'), tpB = mitAnp(w.anp?.tp, 0)
            const feld = (x: 'at' | 'pa' | 'tp', std: number, name: string, knopf?: boolean) => <Anp name={`${w.name}: ${name}`} std={std} abzug={x === 'tp' ? 0 : wu} a={w.anp?.[x]} edit={edit} nurKnopf={knopf} setze={v => upW(i, { anp: { ...w.anp, [x]: v } })} />
            return <Fragment key={i}><tr {...kl.zeile('w' + i)}><td className="titel breit">{kl.titel('w' + i, w.name)}</td><td data-l="Talent">{w.talent}</td><td data-l="TP">{w.tp}{(edit || w.anp?.tp) && <> {feld('tp', 0, 'TP-Bonus', edit)}</>}</td><td data-l="DK">{w.dk}</td>
              <td className={'n big' + (edit ? '' : ' nurpc')} data-l="AT">{at === null && !edit ? '–' : feld('at', atStd ?? 0, 'AT')}</td><td className={'n big' + (edit ? '' : ' nurpc')} data-l="PA">{pa === null && !edit ? '–' : feld('pa', paStd ?? 0, 'PA')}</td><td className="mut" data-l="WM">{edit ? <>
                <input type="number" value={w.wmAt} onChange={e => upW(i, { wmAt: Number(e.target.value) })} />/<input type="number" value={w.wmPa} onChange={e => upW(i, { wmPa: Number(e.target.value) })} /></> : `${w.wmAt}/${w.wmPa}`}</td>
              <td data-l="TP/KK">{edit ? <input style={{ width: 60 }} value={w.tpkk ?? ''} placeholder="11/5" onChange={e => upW(i, { tpkk: e.target.value })} /> : <span className="mut">{w.tpkk ?? ''}</span>}</td>
              <td className="akt kern wurfknoepfe"><button title="Schaden würfeln" onClick={() => {
                const kk = eig(h, 'KK'), p = parseTpKk(w.tpkk)
                setSchaden({ i, titel: w.name, formel: w.tp, kkBonus: p || tpB ? (p ? tpKk(kk, p[0], p[1]) : 0) + tpB : undefined,
                  hinweis: `${p ? '' : 'Kein TP/KK hinterlegt (Bearbeiten-Modus). '}TP/KK: pro vollem Schritt über der Schwelle +1 TP, darunter pro angefangenem Schritt −1 (bitte mit dem Buch abgleichen). Zusatzschaden (z. B. Feuer) bitte einzeln würfeln.` })
              }}>⚔<span className="nurm"> {w.tp}{tpB ? (tpB > 0 ? '+' : '') + tpB : ''}</span></button>{' '}
                <button title="Attacke würfeln" disabled={at === null} onClick={() => { const d = 1 + Math.floor(Math.random() * 20); setWurf({ w: i, ok: d === 1 || d === 20 ? null : d <= at!, text: `Attacke: W20 = ${d} gegen AT ${at} → ${d === 1 ? 'möglicher glücklicher Treffer (Bestätigungswurf)' : d === 20 ? 'möglicher Patzer (Bestätigungswurf)' : d <= at! ? 'Treffer' : 'verfehlt'}` }) }}>AT<span className="nurm"> {at ?? '–'}</span></button>{' '}
                <button title="Parade würfeln" disabled={pa === null} onClick={() => { const d = 1 + Math.floor(Math.random() * 20); setWurf({ w: i, ok: d === 1 || d === 20 ? null : d <= pa!, text: `Parade: W20 = ${d} gegen PA ${pa} → ${d === 1 ? 'mögliche glückliche Parade (Bestätigungswurf)' : d === 20 ? 'möglicher Patzer (Bestätigungswurf)' : d <= pa! ? 'pariert' : 'nicht pariert'}` }) }}>PA<span className="nurm"> {pa ?? '–'}</span></button></td>
              {edit && <td className="akt unten"><button className="weg" title="Waffe entfernen" aria-label={`${w.name} entfernen`} onClick={() => { if (confirm(`Waffe „${w.name}“ entfernen?`)) { setWurf(null); setSchaden(null); patch(setS, { waffen: h.waffen.filter((_, j) => j !== i) }) } }}>×</button></td>}</tr>
              {wurf?.w === i && <tr><td colSpan={10} className="inl"><div className="inline"><b className={wurf.ok === null ? '' : wurf.ok ? 'ok' : 'bad'}>{wurf.text}</b> <button onClick={() => setWurf(null)}>×</button></div></td></tr>}
              {schaden?.i === i && <tr><td colSpan={10} className="inl"><SchadenBox key={schaden.titel} q={schaden} onClose={() => setSchaden(null)} /></td></tr>}
            </Fragment>
          })}
        </tbody></table>}
        {edit && <div className="row">
          <input placeholder="Waffenname" value={neu} onChange={e => setNeu(e.target.value)} />
          <button disabled={!neu.trim()} onClick={() => { patch(setS, { waffen: [...h.waffen, { name: neu.trim(), talent: h.kampftalente[0]?.name ?? '', tp: '1W+4', dk: 'N', at: null, pa: null, wmAt: 0, wmPa: 0, ini: 0, bf: '' }] }); setNeu('') }}>+ Waffe</button>
          <span className="mut">Talent/TP/DK danach hier ändern:</span></div>}
        {edit && h.waffen.map((w, i) => <div className="row" key={i}><b>{w.name}</b>
          <Sel value={w.talent} onChange={e => upW(i, { talent: e.target.value })}>{h.kampftalente.map(k => <option key={k.name}>{k.name}</option>)}</Sel>
          <input style={{ width: 110 }} value={w.tp} onChange={e => upW(i, { tp: e.target.value })} />
          <input style={{ width: 50 }} value={w.dk} onChange={e => upW(i, { dk: e.target.value })} /></div>)}
        <Hilfe>AT/PA = Basis + Verteilung des TaW − halbe eBE (AT abgerundet, PA gerundet) + Waffenmodifikator. ⚔ würfelt den Schaden.</Hilfe></div>
      <Fernkampf s={s} setS={setS} edit={edit} />
      <Karte titel="Kampftalente" info={`${ktSichtbar.length} von ${h.kampftalente.length}`}>
        <table className="karten"><thead><tr><th>Talent</th><th>SKT</th><th>BE</th><th className="n">TaW</th><th className="n">AT+</th><th className="n">PA+</th><th className="n">AP</th><th /></tr></thead><tbody>
          {ktSichtbar.map(k => {
            const pl = plan(s, 'kampf', k.name, k.taw + 1), kost = pl.fehler ? NaN : pl.summe, at = k.atPlus ?? 0, taw = talentWert(h, k)
            return <tr key={k.name} {...kl.zeile(k.name)}><td className="titel"><Titel kl={kl} k={k.name} art="kampf" name={k.name} /></td><td data-l="SKT"><span title={pl.schritte[0]?.teile?.join(' · ') ?? ''}>{pl.schritte[0]?.spalte ?? k.skt}{pl.info?.begabt && ' ★'}{pl.info?.unfaehig && ' ✗'}</span></td><td className="mut" data-l="BE">{k.be}</td><td className="n big kern" data-l="TaW">{edit ? <input type="number" value={k.taw} onChange={e => patch(setS, { kampftalente: h.kampftalente.map(y => y.name === k.name ? { ...y, taw: Number(e.target.value) } : y) })} /> : null}<HeldAnp s={s} setS={setS} edit={edit} nurKnopf k={'T:' + k.name} name={k.name} std={k.taw} /></td>
              <td className="n" data-l="AT+">{FERN.has(k.name) ? <span className="mut" title="Fernkampf: der ganze TaW zählt für FK">FK</span> : <input type="number" aria-label={`${k.name}: AT-Anteil`} value={at} min={Math.min(0, at)} max={Math.max(taw, at)} onChange={e => setAt(k.name, Math.min(Math.max(taw, at), Math.max(Math.min(0, at), Number(e.target.value))))} />}</td>
              <td className="n" data-l="PA+">{FERN.has(k.name) ? '–' : taw - at}</td><td className="n" data-l="AP">{Number.isNaN(kost) ? '–' : kost}</td>
              <td className="akt unten"><button aria-label={`${k.name} steigern`} title={pl.fehler ?? (kost > s.apFrei ? `Zu wenig AP (${kost} nötig)` : `Für ${kost} AP steigern`)} disabled={edit || !!pl.fehler || kost > s.apFrei} onClick={() => setS(x => steigereEins(x, 'kampf', k.name) ?? x)}>+1<span className="nurm"> steigern{!Number.isNaN(kost) && ` · ${kost} AP`}</span></button></td></tr>
          })}
        </tbody></table>
        {schmal && !edit && (alleKt || ktSichtbar.length < h.kampftalente.length) && <button onClick={() => setAlleKt(x => !x)}>{alleKt ? 'Nur gelernte zeigen' : `Alle ${h.kampftalente.length} Kampftalente zeigen`}</button>}
        <Hilfe>„AT+“ = Punkte des TaW, die auf die Attacke gehen; der Rest geht auf die Parade. Bitte je Talent selbst verteilen.</Hilfe></Karte>
    </>
  )
}
