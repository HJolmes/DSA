import { useEffect, useRef, useState } from 'react'
import type { Spielstand } from './lib/types'
import { laden, speichern, normalisieren, herunterladen } from './lib/storage'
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
  const [fehler, setFehler] = useState('')
  const file = useRef<HTMLInputElement>(null)
  useEffect(() => { if (s) speichern(s) }, [s])
  const upd = (f: (x: Spielstand) => Spielstand) => setS(x => (x ? f(x) : x))

  const importieren = async (f?: File) => {
    if (!f) return
    try { setS(normalisieren(JSON.parse(await f.text()))); setFehler('') }
    catch (e) { setFehler(String(e)) }
  }
  const input = <input ref={file} type="file" accept="application/json" hidden onChange={e => importieren(e.target.files?.[0])} />

  if (!s) return (
    <main>
      <div className="card">
        <h2>DSA 4.1 Heldenbogen</h2>
        <p>Noch kein Held geladen. Die Heldendaten liegen nicht im Repository, sondern nur lokal als JSON-Datei.</p>
        <button onClick={() => file.current?.click()}>Held importieren (JSON)</button>{input}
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
        <button onClick={() => herunterladen(s)}>Export</button>
        <button onClick={() => file.current?.click()}>Import</button>{input}
      </header>
      <main>
        {fehler && <p className="bad">{fehler}</p>}
        {tab === 'Bogen' && <Bogen s={s} setS={upd} />}
        {tab === 'Talente' && <Talente s={s} setS={upd} />}
        {tab === 'Zauber' && <Zauber s={s} setS={upd} />}
        {tab === 'Kampf' && <Kampf s={s} setS={upd} />}
        {tab === 'Würfler' && <Wuerfler s={s} />}
      </main>
    </>
  )
}
