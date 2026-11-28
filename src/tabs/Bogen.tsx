import { useState } from 'react'
import { ATTRS, ATTR_NAMES, type Held } from '../lib/types'
import { abgeleitet, eigenschaftMax, schrittKosten, EIGENSCHAFT_SKT } from '../lib/calc'
import { steigere, zuruecknehmen, kaufeSf } from '../lib/steigern'
import { patch, type P } from './props'

const PERSON: [keyof Held, string][] = [['rasse', 'Rasse'], ['kultur', 'Kultur'], ['profession', 'Profession'], ['geschlecht', 'Geschlecht'],
  ['tsatag', 'Alter (Tsatag)'], ['groesse', 'Größe'], ['gewicht', 'Gewicht'], ['haar', 'Haare'], ['augen', 'Augen'], ['spieler', 'Spieler']]

export default function Bogen({ s, setS, edit, regeln }: P) {
  const h = s.held, a = abgeleitet(h)
  const [neuSf, setNeuSf] = useState(''), [neuSpr, setNeuSpr] = useState('')
  const [sfQ, setSfQ] = useState(''), [apEdit, setApEdit] = useState<Record<string, number>>({})
  const set = (k: 'lep' | 'aup' | 'asp' | 'wunden', d: number) =>
    setS(x => ({ ...x, status: { ...x.status, [k]: Math.max(0, x.status[k] + d) } }))
  const setAttr = (k: (typeof ATTRS)[number], v: number) =>
    setS(x => ({ ...x, held: { ...x.held, eigenschaften: { ...x.held.eigenschaften, [k]: { ...x.held.eigenschaften[k], aktuell: v } } } }))
  const setMod = (k: string, v: number) =>
    setS(x => ({ ...x, held: { ...x.held, abgeleitet: { ...x.held.abgeleitet, [k]: { bogen: 0, mod: v } } } }))
  const bar = (label: string, k: 'lep' | 'aup' | 'asp', max: number) => (
    <tr><td>{label}</td>
      <td className="n big">{s.status[k]}</td><td className="mut">/ {max}</td>
      <td><button onClick={() => set(k, -1)}>−1</button> <button onClick={() => set(k, +1)}>+1</button>{' '}
        <button onClick={() => setS(x => ({ ...x, status: { ...x.status, [k]: max } }))}>voll</button></td></tr>)
  const modOf = (k: string) => { const v = h.abgeleitet[k]; return typeof v === 'object' ? v.mod : 0 }
  return (
    <div className="grid">
      <div className="card"><h2>Person</h2>
        <table><tbody>
          {edit && <tr><td className="mut">Name</td><td><input value={h.name} onChange={e => patch(setS, { name: e.target.value })} /></td></tr>}
          {PERSON.map(([k, l]) => <tr key={k}><td className="mut">{l}</td>
            <td>{edit ? <input value={String(h[k] ?? '')} onChange={e => patch(setS, { [k]: e.target.value } as Partial<Held>)} /> : String(h[k] ?? '')}</td></tr>)}
          <tr><td className="mut">Sozialstatus</td><td>{edit ? <input type="number" value={h.sozialstatus} onChange={e => patch(setS, { sozialstatus: Number(e.target.value) })} /> : h.sozialstatus}</td></tr>
        </tbody></table></div>
      <div className="card"><h2>Eigenschaften</h2>
        <table><thead><tr><th>Eigenschaft</th><th className="n">Wert</th><th className="n">Gen.</th><th className="n">Mod</th><th className="n">Max</th><th className="n">AP</th><th /></tr></thead><tbody>
          {ATTRS.map(k => { const e = h.eigenschaften[k]; const max = eigenschaftMax(e), kost = schrittKosten(EIGENSCHAFT_SKT, e.aktuell + 1); return (
            <tr key={k}><td>{ATTR_NAMES[k]} ({k})</td>
              <td className="n big">{edit ? <input type="number" value={e.aktuell} onChange={ev => setAttr(k, Number(ev.target.value))} /> : e.aktuell}</td>
              <td className="n mut">{e.gen}</td><td className="n mut">{e.mod >= 0 ? '+' : ''}{e.mod}</td>
              <td className="n mut">{max}</td><td className="n">{kost}</td>
              <td><button disabled={e.aktuell >= max || kost > s.apFrei} onClick={() => setS(x => steigere(x, 'eigenschaft', k, EIGENSCHAFT_SKT) ?? x)}>+1</button></td></tr>) })}
        </tbody></table>
        <p className="mut">AP frei: {s.apFrei}. Spalte H, Maximum 1,5 × Startwert (aufgerundet). <button disabled={!s.log.length} onClick={() => setS(zuruecknehmen)}>↶ Letzte Steigerung zurück</button></p></div>
      <div className="card"><h2>Zustand</h2>
        <table><tbody>
          {bar('Lebensenergie', 'lep', a.LeP)}{bar('Ausdauer', 'aup', a.AuP)}{a.AsP > 0 && bar('Astralenergie', 'asp', a.AsP)}
          <tr><td>Wunden</td><td className="n big">{s.status.wunden}</td><td />
            <td><button onClick={() => set('wunden', -1)}>−1</button> <button onClick={() => set('wunden', +1)}>+1</button></td></tr>
        </tbody></table>
        <p className="mut">Je Wunde AT, PA, GE, INI −2; GS −1. Wundschwelle {a.Wundschwelle}.</p></div>
      <div className="card"><h2>Abgeleitete Werte</h2>
        <table><tbody>
          {([['LeP', a.LeP, 'LeP'], ['AuP', a.AuP, 'AuP'], ['AsP', a.AsP, 'AsP'], ['MR', a.MR, 'MR'], ['INI-Basis', a.INI, 'INI'],
            ['AT-Basis', a.ATB, 'AT'], ['PA-Basis', a.PAB, 'PA'], ['FK-Basis', a.FKB, 'FK']] as const)
            .map(([l, v, k]) => <tr key={l}><td>{l}</td><td className="n big">{v}</td>
              {edit && <td className="n mut">Mod <input type="number" value={modOf(k)} onChange={e => setMod(k, Number(e.target.value))} /></td>}</tr>)}
        </tbody></table>
        <p className="mut">Basis aus Eigenschaften + Modifikator (Rasse, Kultur, Profession, Vorteile, Zukauf).</p></div>
      <div className="card"><h2>Vorteile</h2>
        {edit ? <textarea rows={3} style={{ width: '100%' }} value={h.vorteile.join(', ')} onChange={e => patch(setS, { vorteile: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} />
          : h.vorteile.map(v => <span className="pill" key={v}>{v}</span>)}</div>
      <div className="card"><h2>Nachteile</h2>
        {edit ? <textarea rows={3} style={{ width: '100%' }} value={h.nachteileText} onChange={e => patch(setS, { nachteileText: e.target.value })} /> : <p>{h.nachteileText}</p>}</div>
      <div className="card"><h2>Sonderfertigkeiten</h2>
        {h.sf.map(v => <span className="pill" key={v}>{v}{edit && <button onClick={() => patch(setS, { sf: h.sf.filter(x => x !== v) })}>×</button>}</span>)}
        {regeln && <details style={{ marginTop: 8 }}><summary>SF kaufen</summary>
          <input style={{ width: '100%' }} placeholder="SF suchen …" value={sfQ} onChange={e => setSfQ(e.target.value)} />
          {sfQ.trim().length >= 2 && <table><tbody>
            {regeln.sf.filter(x => x.name.toLowerCase().includes(sfQ.trim().toLowerCase())).slice(0, 10).map(x => {
              const ap = apEdit[x.name] ?? x.ap ?? 0, hat = h.sf.includes(x.name)
              return <tr key={x.name}><td><b>{x.name}</b><br /><small className="mut">{x.kategorie}</small></td>
                <td className="mut"><small>Kosten: {x.kosten}<br />Voraussetzung: {x.voraussetzungen || '–'}</small></td>
                <td className="n"><input type="number" value={ap} onChange={e => setApEdit({ ...apEdit, [x.name]: Number(e.target.value) })} /> AP</td>
                <td><button disabled={hat || ap > s.apFrei || ap <= 0 && x.ap !== 0} onClick={() => setS(st => kaufeSf(st, x.name, ap) ?? st)}>{hat ? 'vorhanden' : 'Kaufen'}</button></td></tr>
            })}
          </tbody></table>}
          <p className="mut">AP frei: {s.apFrei}. Voraussetzungen werden nicht automatisch geprüft. Bei mehreren Preisen (1./weitere) den Betrag im Feld anpassen.</p></details>}
        {edit && <div className="row"><input value={neuSf} onChange={e => setNeuSf(e.target.value)} placeholder="SF hinzufügen" />
          <button disabled={!neuSf.trim()} onClick={() => { patch(setS, { sf: [...h.sf, neuSf.trim()] }); setNeuSf('') }}>+</button></div>}</div>
      <div className="card"><h2>Sprachen & Schriften</h2>
        <table><tbody>{h.sprachen.map(x => <tr key={x.name}><td>{x.name}</td>
          <td className="n">{edit ? <input type="number" value={x.taw} onChange={e => patch(setS, { sprachen: h.sprachen.map(y => y.name === x.name ? { ...y, taw: Number(e.target.value) } : y) })} /> : <>{x.taw}{x.komp ? ` / ${x.komp}` : ''}</>}</td>
          {edit && <td><button onClick={() => patch(setS, { sprachen: h.sprachen.filter(y => y.name !== x.name) })}>×</button></td>}</tr>)}</tbody></table>
        {edit && <div className="row"><input value={neuSpr} onChange={e => setNeuSpr(e.target.value)} placeholder="Sprache/Schrift" />
          <button disabled={!neuSpr.trim()} onClick={() => { patch(setS, { sprachen: [...h.sprachen, { name: neuSpr.trim(), komp: null, taw: 0 }] }); setNeuSpr('') }}>+</button></div>}</div>
      <div className="card"><h2>Besitz & Rüstung</h2>
        {edit ? <div className="row">{(['D', 'S', 'H', 'K'] as const).map(k => <label key={k}>{k} <input type="number" value={h.geld[k]} onChange={e => patch(setS, { geld: { ...h.geld, [k]: Number(e.target.value) } })} /></label>)}</div>
          : <p>{h.geld.D} D, {h.geld.S} S, {h.geld.H} H, {h.geld.K} K</p>}
        {edit ? <textarea rows={3} style={{ width: '100%' }} value={h.ausruestung.join(', ')} onChange={e => patch(setS, { ausruestung: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} />
          : <p>{h.ausruestung.join(', ')}</p>}
        {edit ? <div className="row">
          <input value={h.ruestung.name} onChange={e => patch(setS, { ruestung: { ...h.ruestung, name: e.target.value } })} />
          {(['rs', 'be', 'gewoehnung'] as const).map(k => <label key={k}>{k === 'gewoehnung' ? 'Gewöhnung' : k.toUpperCase()} <input type="number" value={h.ruestung[k]} onChange={e => patch(setS, { ruestung: { ...h.ruestung, [k]: Number(e.target.value) } })} /></label>)}</div>
          : <p className="mut">Rüstung: {h.ruestung.name} (RS {h.ruestung.rs}, BE {h.ruestung.be})</p>}</div>
    </div>
  )
}
