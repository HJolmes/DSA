import { useEffect, useRef, useState } from 'react'
import type { Spielstand } from './lib/types'
import { laden, speichern, normalisieren, herunterladen } from './lib/storage'
import { ausHeldenblatt } from './lib/heldenblatt'
import { neuerHeld } from './lib/neu'
import Bogen from './tabs/Bogen'
import Talente from './tabs/Talente'
import Zauber from './tabs/Zauber'
import Kampf from './tabs/Kampf'
import Wuerfler from './tabs/Wuerfler'

const TABS = ['Bogen', 'Talente', 'Zauber', 'Kampf', 'Würfler'] as const
type Tab = (typeof TABS)[number]

export default function App() {
  const [s, setS] = useState<Spielstand | null>(() => laden())
  const [tab, setTab] = useState<Tab>('Bogen')
  const [edit, setEdit] = useState(false)
  const [fehler, setFehler] = useState('')
  const [hinweise, setHinweise] = useState<string[]>([])
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => { if (s) speichern(s) }, [s])
  const upd = (f: (x: Spielstand) => Spielstand) => setS(x => (x ? f(x) : x))

  const laden_ = async (f?: File) => {
    if (!f) return
    try {
      if (/\.xls[xm]$/i.test(f.name)) {
        const r = ausHeldenblatt(new Uint8Array(await f.arrayBuffer()))
        setS(r.stand); setHinweise(r.hinweise)
      } else { setS(normalisieren(JSON.parse(await f.text()))); setHinweise([]) }
      setFehler(''); setTab('Bogen')
    } catch (e) { setFehler(e instanceof Error ? e.message : String(e)) }
    if (file.current) file.current.value = ''
  }
  const input = <input ref={file} type="file" accept=".xlsx,.xlsm,application/json" hidden onChange={e => laden_(e.target.files?.[0])} />

  if (!s) return (
    <main>
      <div className="card">
        <h2>DSA 4.1 Heldenbogen</h2>
        <p>Digitaler Heldenbogen für DSA 4.1: Steigern mit AP-Kosten, Kampfwerte, Proben-Würfler.</p>
        <p className="mut">Alle Daten bleiben in deinem Browser. Es wird nichts hochgeladen.</p>
        <div className="row">
          <button className="on" onClick={() => file.current?.click()}>Excel-Heldenblatt laden (.xlsx)</button>
          <button onClick={() => { setS(neuerHeld()); setEdit(true) }}>Neuen Helden anlegen</button>
        </div>
        <p className="mut">Das Excel-Heldenblatt ist das von heldenblatt.ch (Version 3.9x). Auch Tool-Exporte (.json) lassen sich laden.</p>
        {input}
        {fehler && <p className="bad">{fehler}</p>}
      </div>
    </main>
  )
  return (
    <>
      <header>
        <h1>{s.held.name}</h1>
        <nav>{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
        <span style={{ flex: 1 }} />
        <span className="mut">AP frei: <b>{s.apFrei}</b></span>
        <button className={edit ? 'on' : ''} onClick={() => setEdit(e => !e)}>{edit ? 'Bearbeiten: an' : 'Bearbeiten'}</button>
        <button onClick={() => herunterladen(s)}>Export</button>
        <button onClick={() => file.current?.click()}>Laden</button>{input}
        <button onClick={() => { if (confirm('Aktuellen Helden aus diesem Browser entfernen? (Vorher exportieren!)')) { setS(null); setEdit(false) } }}>Schließen</button>
      </header>
      <main>
        {fehler && <p className="bad">{fehler}</p>}
        {hinweise.length > 0 && (
          <div className="card"><h2>Hinweise zum Import</h2>
            <ul>{hinweise.map(h => <li key={h}>{h}</li>)}</ul>
            <button onClick={() => setHinweise([])}>Ausblenden</button></div>)}
        {edit && <p className="mut">Bearbeiten-Modus: Änderungen kosten keine AP.</p>}
        {tab === 'Bogen' && <Bogen s={s} setS={upd} edit={edit} />}
        {tab === 'Talente' && <Talente s={s} setS={upd} edit={edit} />}
        {tab === 'Zauber' && <Zauber s={s} setS={upd} edit={edit} />}
        {tab === 'Kampf' && <Kampf s={s} setS={upd} edit={edit} />}
        {tab === 'Würfler' && <Wuerfler s={s} />}
      </main>
    </>
  )
}
