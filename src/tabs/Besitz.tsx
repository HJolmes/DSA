import { useState } from 'react'
import { patch, type P } from './props'
import { Karte } from './Klapp'

/** Geld, Ausrüstung und Rüstung: ohne Bearbeiten-Modus änderbar (berührt keine AP), eine Zeile je Gegenstand. */
export default function Besitz({ s, setS, edit }: P) {
  const h = s.held, [auf, setAuf] = useState(false), [neu, setNeu] = useState('')
  const offen = auf || !!edit
  const setListe = (f: (l: string[]) => string[]) => setS(x => ({ ...x, held: { ...x.held, ausruestung: f(x.held.ausruestung) } }))
  const dazu = () => { const n = neu.trim(); if (n) { setListe(l => [...l, n]); setNeu('') } }
  const fertig = () => { dazu(); setListe(l => l.map(x => x.trim()).filter(Boolean)); setAuf(false) }
  return <Karte titel="Besitz & Rüstung" info={`${h.geld.D} D · RS ${h.ruestung.rs}`} zu>
    {offen ? <>
      <div className="row">{(['D', 'S', 'H', 'K'] as const).map(k => <label key={k}>{k} <input type="number" min={0} value={h.geld[k]} onChange={e => patch(setS, { geld: { ...h.geld, [k]: Number(e.target.value) } })} /></label>)}</div>
      {h.ausruestung.map((x, i) => <div key={i} className="besitzzeile">
        <input aria-label={`Gegenstand ${i + 1}`} value={x} onChange={e => { const v = e.target.value; setListe(l => l.map((y, j) => j === i ? v : y)) }} />
        <button aria-label={`${x || 'Leere Zeile'} entfernen`} onClick={() => setListe(l => l.filter((_, j) => j !== i))}>×</button></div>)}
      <div className="besitzzeile"><input aria-label="Neuer Gegenstand" placeholder="Neuer Gegenstand" value={neu} onChange={e => setNeu(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') dazu() }} />
        <button aria-label="Gegenstand hinzufügen" disabled={!neu.trim()} onClick={dazu}>+</button></div>
      <div className="row"><label>Rüstung <input value={h.ruestung.name} onChange={e => patch(setS, { ruestung: { ...h.ruestung, name: e.target.value } })} /></label>
        {(['rs', 'be', 'gewoehnung'] as const).map(k => <label key={k}>{k === 'gewoehnung' ? 'Gewöhnung' : k.toUpperCase()} <input type="number" value={h.ruestung[k]} onChange={e => patch(setS, { ruestung: { ...h.ruestung, [k]: Number(e.target.value) } })} /></label>)}</div>
    </> : <>
      <p>{h.geld.D} D, {h.geld.S} S, {h.geld.H} H, {h.geld.K} K</p>
      {h.ausruestung.some(x => x.trim()) ? <ul className="zeilen">{h.ausruestung.map((x, i) => x.trim() && <li key={i}>{x}</li>)}</ul> : <p className="mut">Noch keine Gegenstände eingetragen.</p>}
      <p className="mut">Rüstung: {h.ruestung.name} (RS {h.ruestung.rs}, BE {h.ruestung.be})</p>
    </>}
    {!edit && <button aria-label={offen ? 'Besitz fertig' : 'Besitz ändern'} onClick={() => offen ? fertig() : setAuf(true)}>{offen ? 'Fertig' : 'Ändern'}</button>}
  </Karte>
}
