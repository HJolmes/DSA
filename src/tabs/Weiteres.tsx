import { useState } from 'react'
import { patch, type P } from './props'
import { Karte } from './Klapp'

/** Übrige Angaben des Bogens (Kleidung, Bücher, Bekannte …): je gefülltem Abschnitt eine Karte, eine Zeile je Eintrag. */
export default function Weiteres({ s, setS, edit }: P) {
  const l = s.held.weiteres ?? [], [neu, setNeu] = useState(''), [auf, setAuf] = useState<string | null>(null)
  const set = (i: number, text: string) => patch(setS, { weiteres: l.map((x, j) => j === i ? { ...x, zeilen: text.split('\n') } : x) })
  return <>
    {l.map((x, i) => (edit || auf === x.titel || x.zeilen.some(z => z.trim())) && <Karte key={x.titel} titel={x.titel} info={x.zeilen.filter(z => z.trim()).length} zu>
      {edit || auf === x.titel ? <><textarea rows={Math.min(10, x.zeilen.length + 1)} style={{ width: '100%' }} aria-label={x.titel} value={x.zeilen.join('\n')} onChange={e => set(i, e.target.value)} />
        <button onClick={() => { if (confirm(`Abschnitt „${x.titel}“ entfernen?`)) patch(setS, { weiteres: l.filter((_, j) => j !== i) }) }}>Abschnitt entfernen</button></>
        : <ul className="zeilen">{x.zeilen.filter(z => z.trim()).map((z, j) => <li key={j}>{z}</li>)}</ul>}
      {!edit && <button aria-label={`${x.titel} ${auf === x.titel ? 'fertig' : 'ändern'}`} onClick={() => setAuf(auf === x.titel ? null : x.titel)}>{auf === x.titel ? 'Fertig' : 'Ändern'}</button>}</Karte>)}
    {edit && <div className="card"><h2>Weiterer Abschnitt</h2><div className="row"><input placeholder="z. B. Kleidung, Bekannte, Notizen" value={neu} onChange={e => setNeu(e.target.value)} />
      <button disabled={!neu.trim() || l.some(x => x.titel === neu.trim())} onClick={() => { patch(setS, { weiteres: [...l, { titel: neu.trim(), zeilen: [] }] }); setNeu('') }}>+</button></div></div>}
  </>
}
