import { Fragment, useState } from 'react'
import { abgeleitet, effBe, fkWert, mitAnp } from '../lib/calc'
import { STANDARD_KAMPFTALENTE } from '../lib/standard'
import type { Fernwaffe, Schild } from '../lib/types'
import Anp from './Anp'
import { patch, type P } from './props'
import { formelText, parseFormel } from '../lib/schaden'
import SchadenBox from './SchadenBox'
import Sel from './Sel'
import { Hilfe, Karte, useKlapp } from './Klapp'

const FERN = STANDARD_KAMPFTALENTE.filter(k => k.art === 'Fernkampf')
const teile = (s: string) => s.split('/').map(x => x.trim()).filter(Boolean)

/** Fernkampfwaffen, Schilde und Parierwaffen. Ohne Einträge erscheint beides nur im Bearbeiten-Modus. */
export default function Fernkampf({ s, setS, edit }: P) {
  const h = s.held, a = abgeleitet(h), kl = useKlapp(), w = h.fernwaffen ?? [], schilde = h.schilde ?? []
  const [neu, setNeu] = useState(''), [neuS, setNeuS] = useState('')
  const [mod, setMod] = useState(0), [stufe, setStufe] = useState<Record<number, number>>({})
  const [wurf, setWurf] = useState<{ i: number; text: string; ok: boolean | null } | null>(null)
  const [schaden, setSchaden] = useState<number | null>(null)
  const up = (i: number, p: Partial<Fernwaffe>) => patch(setS, { fernwaffen: w.map((y, j) => j === i ? { ...y, ...p } : y) })
  const upS = (i: number, p: Partial<Schild>) => patch(setS, { schilde: schilde.map((y, j) => j === i ? { ...y, ...p } : y) })
  return <>
    {(edit || !!w.length) && <div className="card"><h2>Fernkampfwaffen</h2>
      {!!w.length && <div className="row"><label title="Entfernung, Zielgröße, Bewegung … Positiv = erschwert.">Erschwernis <input type="number" value={mod} onChange={e => setMod(Number(e.target.value))} /></label></div>}
      {!!w.length && <table className="karten"><thead><tr><th>Waffe</th><th>Talent</th><th>TP</th><th>Entfernung (Schritt)</th><th>Laden</th><th className="n">Geschosse</th><th className="n">FK</th><th />{edit && <th />}</tr></thead><tbody>
        {w.map((x, i) => {
          const std = fkWert(h, x, effBe(h)), wu = 2 * s.status.wunden, fk = mitAnp(x.anp?.fk, std) - wu, ent = teile(x.entfernungen), tpm = teile(x.tpEntfernung)
          const st = Math.min(stufe[i] ?? 0, Math.max(0, ent.length - 1)), bonus = (Number(tpm[st]) || 0) + mitAnp(x.anp?.tp, 0)
          const f0 = parseFormel(x.tp), formel = !bonus ? x.tp : f0 ? formelText({ ...f0, add: f0.add + bonus }) : `${x.tp}${bonus > 0 ? '+' : ''}${bonus}`
          return <Fragment key={i}><tr {...kl.zeile('f' + i)}><td className="titel breit">{kl.titel('f' + i, x.name)}</td><td data-l="Talent">{x.talent}{x.spez && ' ★'}</td><td data-l="TP">{x.tp}{x.wunden && ' *'}{(edit || x.anp?.tp) && <> <Anp name={`${x.name}: TP-Bonus`} std={0} a={x.anp?.tp} edit={edit} nurKnopf={edit} setze={v => up(i, { anp: { ...x.anp, tp: v } })} /></>}</td>
            <td data-l="Entfernung">{ent.length ? <Sel value={String(st)} title={`${x.name}: Entfernung`} onChange={e => { setStufe({ ...stufe, [i]: Number(e.target.value) }); setSchaden(null) }}>{ent.map((d, j) => <option key={j} value={String(j)}>{`bis ${d}${tpm[j] !== undefined ? ` (TP ${tpm[j]})` : ''}`}</option>)}</Sel> : '–'}</td>
            <td data-l="Laden">{!x.laden || x.laden === '0' ? '–' : `${x.laden} Akt.`}</td>
            <td className="n" data-l="Geschosse"><input type="number" min={0} aria-label={`${x.name}: Geschosse`} value={x.geschosse} onChange={e => up(i, { geschosse: Math.max(0, Number(e.target.value)) })} /></td>
            <td className={'n big' + (edit ? '' : ' nurpc')} data-l="FK"><Anp name={`${x.name}: FK`} std={std} abzug={wu} a={x.anp?.fk} edit={edit} setze={v => up(i, { anp: { ...x.anp, fk: v } })} /></td>
            <td className="akt kern wurfknoepfe"><button title="Schaden würfeln" onClick={() => setSchaden(i)}>⚔<span className="nurm"> {formel}</span></button>{' '}
              <button title="Fernkampf würfeln" onClick={() => {
                const d = 1 + Math.floor(Math.random() * 20), ziel = fk - mod
                setWurf({ i, ok: d === 1 || d === 20 ? null : d <= ziel, text: `Fernkampf: W20 = ${d} gegen FK ${ziel} → ${d === 1 ? 'möglicher glücklicher Treffer (Bestätigungswurf)' : d === 20 ? 'möglicher Patzer (Bestätigungswurf)' : d <= ziel ? 'Treffer' : 'verfehlt'}` })
              }}>FK<span className="nurm"> {fk}</span></button></td>
            {edit && <td className="akt unten"><button className="weg" aria-label={`${x.name} entfernen`} onClick={() => { if (confirm(`Waffe „${x.name}“ entfernen?`)) { setWurf(null); setSchaden(null); setStufe({}); patch(setS, { fernwaffen: w.filter((_, j) => j !== i) }) } }}>×</button></td>}</tr>
            {wurf?.i === i && <tr><td colSpan={9} className="inl"><div className="inline"><b className={wurf.ok === null ? '' : wurf.ok ? 'ok' : 'bad'}>{wurf.text}</b> <button aria-label="Ergebnis schließen" onClick={() => setWurf(null)}>×</button></div></td></tr>}
            {schaden === i && <tr><td colSpan={9} className="inl"><SchadenBox key={formel} onClose={() => setSchaden(null)} q={{ titel: x.name, formel, hinweis: `${ent.length ? `Entfernung bis ${ent[st]} Schritt. ` : ''}${x.wunden ? '* Laut Bogen gilt für Wunden KO/2 − 2 statt KO/2: Wunden bitte selbst prüfen.' : ''}` }} /></td></tr>}
          </Fragment>
        })}</tbody></table>}
      {edit && <div className="row"><input placeholder="Fernkampfwaffe" value={neu} onChange={e => setNeu(e.target.value)} />
        <button disabled={!neu.trim()} onClick={() => { patch(setS, { fernwaffen: [...w, { name: neu.trim(), talent: 'Bogen', be: '', tp: '1W+4', entfernungen: '', tpEntfernung: '', laden: '', geschosse: 20 }] }); setNeu('') }}>+ Fernkampfwaffe</button></div>}
      {edit && w.map((x, i) => <div className="row" key={i}><b>{x.name}</b>
        <Sel value={x.talent} onChange={e => up(i, { talent: e.target.value, be: '' })}>{[...new Set([...FERN.map(k => k.name), x.talent])].map(n => <option key={n}>{n}</option>)}</Sel>
        <label>TP <input style={{ width: 80 }} value={x.tp} onChange={e => up(i, { tp: e.target.value })} /></label>
        <label>Entfernungen <input style={{ width: 150 }} placeholder="10/25/50/100/200" value={x.entfernungen} onChange={e => up(i, { entfernungen: e.target.value })} /></label>
        <label>TP je Entfernung <input style={{ width: 130 }} placeholder="+3/+2/+1/+1/0" value={x.tpEntfernung} onChange={e => up(i, { tpEntfernung: e.target.value })} /></label>
        <label>Laden <input style={{ width: 50 }} value={x.laden} onChange={e => up(i, { laden: e.target.value })} /></label>
        <label><input type="checkbox" checked={!!x.spez} onChange={e => up(i, { spez: e.target.checked })} /> Spezialisierung</label></div>)}
      {!!w.length && <Hilfe>FK = FK-Basis {a.FKB} + TaW − eBE, +2 mit Waffenspezialisierung (★), −2 je Wunde. Die Entfernung ändert hier nur die TP; Zuschläge auf den Wurf bitte unter „Erschwernis“ eintragen.</Hilfe>}</div>}
    {(edit || !!schilde.length) && <Karte titel="Schilde & Parierwaffen" info={schilde.length}>
      {!!schilde.length && <table className="karten"><thead><tr><th>Name</th><th>Typ</th><th>WM</th><th>INI</th><th>PA</th><th>BF</th>{edit && <th />}</tr></thead><tbody>
        {schilde.map((x, i) => <tr key={i}><td className="titel breit">{x.name}{x.aktiv && <span className="pill">geführt</span>}</td><td data-l="Typ">{x.typ === 'S' ? 'Schild' : x.typ === 'P' ? 'Parierwaffe' : x.typ}</td>
          {(['wm', 'ini', 'pa', 'bf'] as const).map(k => <td key={k} data-l={k.toUpperCase()}>{edit ? <input style={{ width: 60 }} aria-label={`${x.name}: ${k.toUpperCase()}`} value={x[k]} onChange={e => upS(i, k === 'ini' ? { ini: Number(e.target.value) || 0 } : { [k]: e.target.value })} /> : String(x[k]) || '–'}</td>)}
          {edit && <td className="akt"><button className="weg" aria-label={`${x.name} entfernen`} onClick={() => { if (confirm(`„${x.name}“ entfernen?`)) patch(setS, { schilde: schilde.filter((_, j) => j !== i) }) }}>×</button></td>}</tr>)}
      </tbody></table>}
      {edit && <div className="row"><input placeholder="Schild / Parierwaffe" value={neuS} onChange={e => setNeuS(e.target.value)} />
        <button disabled={!neuS.trim()} onClick={() => { patch(setS, { schilde: [...schilde, { name: neuS.trim(), typ: 'S', wm: '', ini: 0, pa: '', bf: '', aktiv: false }] }); setNeuS('') }}>+ Schild</button></div>}</Karte>}
  </>
}
