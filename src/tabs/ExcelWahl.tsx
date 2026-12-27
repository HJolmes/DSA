import { useMemo, useState } from 'react'
import type { Spielstand } from '../lib/types'
import { ladeHeld, type HeldKurz, type StorageLike } from '../lib/helden'
import { aktualisiere, STANDARD_OPT, type AktualisierenOpt } from '../lib/aktualisieren'

interface Props { neu: Spielstand; hinweise: string[]; helden: HeldKurz[]; ziel: string; st: StorageLike; onNeu: () => void; onAktualisieren: (id: string, stand: Spielstand, hinweise: string[]) => void; onAbbrechen: () => void }
const PUNKTE: [keyof AktualisierenOpt, string][] = [['steigerungen', 'Im Tool gekaufte Steigerungen behalten'], ['boni', 'Eigene Boni und feste Werte behalten'], ['zustand', 'Aktuelle LeP, AsP, AuP und Wunden behalten'], ['besitz', 'Geld, Ausrüstung und übrigen Besitz aus dem Tool behalten (sonst aus Excel)']]

/** Excel-Bogen geladen: bestehenden Helden aktualisieren oder als neuen Helden anlegen. */
export default function ExcelWahl({ neu, hinweise, helden, ziel, st, onNeu, onAktualisieren, onAbbrechen }: Props) {
  const [id, setId] = useState(ziel), [opt, setOpt] = useState(STANDARD_OPT), [frei, setFrei] = useState('')
  const alt = useMemo(() => ladeHeld(st, id), [id, st])
  const r = useMemo(() => (alt ? aktualisiere(alt, neu, opt) : null), [alt, neu, opt])
  const anders = alt && alt.held.name.trim().toLowerCase() !== neu.held.name.trim().toLowerCase()
  return <div className="card excelwahl"><h2>Excel-Bogen: {neu.held.name}</h2>
    <p>Bestehenden Helden aktualisieren oder als neuen Helden anlegen?</p>
    <label>Held <select value={id} onChange={e => { setId(e.target.value); setFrei('') }}>{helden.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</select></label>
    {anders && <p className="bad">Achtung: Der Bogen gehört zu „{neu.held.name}“, ausgewählt ist „{alt.held.name}“.</p>}
    {PUNKTE.map(([k, t]) => <label className="haken" key={k}><input type="checkbox" checked={opt[k]} onChange={e => { setOpt({ ...opt, [k]: e.target.checked }); setFrei('') }} /> {t}{k === 'steigerungen' && r && opt.steigerungen ? ` (${r.behalten}, ${r.ap} AP)` : ''}</label>)}
    {r && <>
      <label>Freie AP danach <input type="number" value={frei === '' ? r.stand.apFrei : frei} onChange={e => setFrei(e.target.value)} /></label>
      <p className="mut">Excel-Bogen: {neu.apFrei} frei{r.ap ? `, davon ${r.ap} für behaltene Steigerungen` : ''}. Bisher im Tool: {alt!.apFrei} frei.</p>
      {r.hinweise.length > 0 && <ul>{r.hinweise.map(x => <li key={x}>{x}</li>)}</ul>}</>}
    <div className="row"><button className="on" disabled={!r} onClick={() => r && onAktualisieren(id, { ...r.stand, apFrei: frei === '' ? r.stand.apFrei : Math.max(0, Math.trunc(Number(frei)) || 0) }, [...r.hinweise, ...hinweise.filter(x => !/^Der Bogen weist ein AP-Guthaben/.test(x))])}>„{alt?.held.name}“ aktualisieren</button>
      <button onClick={onNeu}>Als neuen Helden anlegen</button><button onClick={onAbbrechen}>Abbrechen</button></div>
  </div>
}
