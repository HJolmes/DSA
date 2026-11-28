import { useEffect, useMemo, useRef, useState } from 'react'
import type { Spielstand } from './lib/types'
import { laden, speichern, normalisieren, herunterladen } from './lib/storage'
import { ausHeldenblatt } from './lib/heldenblatt'
import { istRegeldaten } from './lib/regeln'
import { neuerHeld } from './lib/neu'
import { berechtigt, dateiSicherungMoeglich, dateiWaehlen, handleLaden, handleSpeichern, inDateiSchreiben } from './lib/backup'
import Bogen from './tabs/Bogen'
import Talente from './tabs/Talente'
import Zauber from './tabs/Zauber'
import Kampf from './tabs/Kampf'
import Wuerfler from './tabs/Wuerfler'
import Regeln from './tabs/Regeln'
import Steigern from './tabs/Steigern'
import { ladeRegeldaten, neuesteVersion, regelnLaden, regelnSpeichern, korrekturenLaden, korrekturenSpeichern, type Regeldaten } from './lib/regeln'
import { istKorrekturen, zusammenfuehren, type Korrekturen } from './lib/korrekturen'

const TABS = ['Bogen', 'Talente', 'Zauber', 'Kampf', 'Steigern', 'Würfler', 'Regeln'] as const
type Tab = (typeof TABS)[number]

export default function App() {
  const [s, setS] = useState<Spielstand | null>(() => laden())
  const [tab, setTab] = useState<Tab>('Bogen')
  const [edit, setEdit] = useState(false)
  const [fehler, setFehler] = useState('')
  const [neueVersion, setNeueVersion] = useState(false)
  useEffect(() => { const f = () => setNeueVersion(true); window.addEventListener('sw-update', f); return () => window.removeEventListener('sw-update', f) }, [])
  const [hinweise, setHinweise] = useState<string[]>([])
  const file = useRef<HTMLInputElement>(null)
  // Regeldaten: lokal gespeichert, bei Start automatisch aktualisiert (max. alle 12 h)
  const [regeln, setRegeln] = useState<Regeldaten | null>(null)
  const [regelnStatus, setRegelnStatus] = useState('')
  const [korr, setKorr] = useState<Korrekturen | null>(null)
  const regelnAlle = useMemo(() => zusammenfuehren(regeln, korr), [regeln, korr])
  const regelnAktualisieren = async (still = false) => {
    try {
      if (!still) setRegelnStatus('Prüfe …')
      const v = await neuesteVersion()
      const alt = await regelnLaden()
      if (alt && alt.version === v) { if (!still) setRegelnStatus('Bereits aktuell.'); try { localStorage.setItem('dsa41-regeln-check', String(Date.now())) } catch { /* */ } return }
      const neu = await ladeRegeldaten(t => setRegelnStatus(t))
      await regelnSpeichern(neu); setRegeln(neu); setRegelnStatus(`Aktualisiert auf ${neu.version.slice(0, 7)}.`)
      try { localStorage.setItem('dsa41-regeln-check', String(Date.now())) } catch { /* */ }
    } catch (e) { setRegelnStatus(`Konnte nicht laden: ${e instanceof Error ? e.message : e}. Der gespeicherte Stand bleibt erhalten.`) }
  }
  useEffect(() => { korrekturenLaden<Korrekturen>().then(setKorr) }, [])
  useEffect(() => {
    regelnLaden().then(r => {
      setRegeln(r)
      let last = 0; try { last = Number(localStorage.getItem('dsa41-regeln-check') ?? 0) } catch { /* */ }
      if (r && Date.now() - last > 12 * 3600 * 1000) regelnAktualisieren(true)
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Sicherung: letzter gesicherter Stand (Export oder Datei) vs. aktueller Stand
  const [handle, setHandle] = useState<Awaited<ReturnType<typeof handleLaden>> | null>(null)
  const [erlaubt, setErlaubt] = useState(false)
  const [gesichert, setGesichert] = useState<string>('')
  const [zeit, setZeit] = useState('')
  const json = s ? JSON.stringify(s) : ''
  const ungesichert = !!s && json !== gesichert
  useEffect(() => { if (s) speichern(s) }, [s])
  useEffect(() => {
    handleLaden().then(async h => { if (h) { setHandle(h); setErlaubt(await berechtigt(h)) } })
  }, [])
  // gerade geladener Stand gilt als gesichert (kommt aus Datei/Blatt oder Browser)
  const markiere = (j: string) => { setGesichert(j); setZeit(new Date().toLocaleTimeString('de-DE')) }
  useEffect(() => {
    if (!s || !handle || !erlaubt || json === gesichert) return
    const t = setTimeout(() => {
      inDateiSchreiben(handle, JSON.stringify(s, null, 1)).then(() => markiere(json)).catch(() => setErlaubt(false))
    }, 800)
    return () => clearTimeout(t)
  }, [json, handle, erlaubt, gesichert]) // eslint-disable-line react-hooks/exhaustive-deps
  const dateiVerbinden = async () => {
    const h = await dateiWaehlen(`${(s?.held.name ?? 'held').replace(/\W+/g, '_')}.json`)
    if (h) { setHandle(h); setErlaubt(true) }
  }
  const dateiErlauben = async () => { if (handle && (await berechtigt(handle, true))) setErlaubt(true) }
  const dateiLoesen = async () => { await handleSpeichern(null); setHandle(null); setErlaubt(false) }
  const upd = (f: (x: Spielstand) => Spielstand) => setS(x => (x ? f(x) : x))

  const laden_ = async (f?: File) => {
    if (!f) return
    try {
      let j: unknown
      if (/\.xls[xm]$/i.test(f.name)) {
        const r = ausHeldenblatt(new Uint8Array(await f.arrayBuffer()))
        setS(r.stand); markiere(JSON.stringify(r.stand)); setHinweise(r.hinweise)
      } else if (istKorrekturen(j = JSON.parse(await f.text()))) { await korrekturenSpeichern(j); setKorr(j); setTab('Regeln')
      } else if (istRegeldaten(j)) { await regelnSpeichern(j); setRegeln(j); setTab('Regeln')
      } else { const n = normalisieren(j); setS(n); markiere(JSON.stringify(n)); setHinweise([]) }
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
        <button onClick={() => { herunterladen(s); markiere(json) }}>Export</button>
        <button onClick={() => file.current?.click()}>Laden</button>{input}
        <button onClick={() => { if (confirm('Aktuellen Helden aus diesem Browser entfernen? (Vorher exportieren!)')) { setS(null); setEdit(false) } }}>Schließen</button>
      </header>
      <main>
        {neueVersion && <div className="card row"><b>Neue Version verfügbar.</b><button className="on" onClick={() => location.reload()}>Jetzt neu laden</button><span className="mut">Dein Held bleibt gespeichert.</span></div>}
        {fehler && <p className="bad">{fehler}</p>}
        {hinweise.length > 0 && (
          <div className="card"><h2>Hinweise zum Import</h2>
            <ul>{hinweise.map(h => <li key={h}>{h}</li>)}</ul>
            <button onClick={() => setHinweise([])}>Ausblenden</button></div>)}
        <div className={'card row ' + (ungesichert ? 'warn' : '')}>
          <span>{ungesichert ? <b className="bad">● Nicht gesichert</b> : <b className="ok">✓ Gesichert{zeit ? ` (${zeit})` : ''}</b>}</span>
          <span className="mut">Browser-Speicher: automatisch. {handle && erlaubt ? `Datei „${handle.name}“: automatisch.` : 'Datei-Sicherung: aus.'}</span>
          <span style={{ flex: 1 }} />
          {dateiSicherungMoeglich() ? (
            handle ? (erlaubt ? <button onClick={dateiLoesen}>Datei-Sicherung beenden</button> : <button className="on" onClick={dateiErlauben}>Sicherungsdatei „{handle.name}“ wieder verbinden</button>)
              : <button onClick={dateiVerbinden}>Auto-Sicherung in Datei …</button>
          ) : <span className="mut">Auto-Sicherung in Datei nur in Chrome/Edge am PC. Hier: nach dem Spielen „Export“.</span>}
        </div>
        {edit && <p className="mut">Bearbeiten-Modus: Änderungen kosten keine AP.</p>}
        {tab === 'Bogen' && <Bogen s={s} setS={upd} edit={edit} regeln={regelnAlle} />}
        {tab === 'Talente' && <Talente s={s} setS={upd} edit={edit} />}
        {tab === 'Zauber' && <Zauber s={s} setS={upd} edit={edit} regeln={regelnAlle} />}
        {tab === 'Kampf' && <Kampf s={s} setS={upd} edit={edit} />}
        {tab === 'Steigern' && <Steigern s={s} setS={upd} edit={edit} regeln={regelnAlle} />}
        {tab === 'Würfler' && <Wuerfler s={s} />}
        {tab === 'Regeln' && <Regeln regeln={regeln} korr={korr} setKorr={async k => { await korrekturenSpeichern(k); setKorr(k) }} status={regelnStatus} laden={() => regelnAktualisieren(false)} entfernen={async () => { await regelnSpeichern(null); setRegeln(null) }} ausDatei={async r => { await regelnSpeichern(r); setRegeln(r) }} />}
      </main>
    </>
  )
}
