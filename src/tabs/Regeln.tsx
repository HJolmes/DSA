import { useState } from 'react'
import { istRegeldaten, QUELLE, type Regeldaten } from '../lib/regeln'
import { istKorrekturen, type Korrekturen } from '../lib/korrekturen'
import Teilen from './Teilen'
import type { GEintrag, Gruppe, Zugang } from '../lib/teilen'

interface R { suche?: string; korr: Korrekturen | null; setKorr: (k: Korrekturen | null) => void; regeln: Regeldaten | null; status: string; laden: () => void; entfernen: () => void; ausDatei: (r: Regeldaten) => void; heldName: string | null; gruppe: Gruppe | null; setGruppe: (g: Gruppe | null) => void; zugang: Zugang | null; setZugang: (z: Zugang | null) => void; gEintraege: GEintrag[]; gSync: (z: Zugang, code: string) => Promise<string>; regelnAlle: Regeldaten | null }
const sichern = (r: Regeldaten) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(r)], { type: 'application/json' }))
  a.download = `dsa41-regeldaten-${r.version.slice(0, 7)}.json`; a.click(); URL.revokeObjectURL(a.href)
}
export default function Regeln({ korr, setKorr, regeln, status, laden, entfernen, ausDatei, heldName, gruppe, setGruppe, zugang, setZugang, gEintraege, gSync, regelnAlle, suche = '' }: R) {
  const [q, setQ] = useState(suche)
  const [fehler, setFehler] = useState('')
  const lq = q.trim().toLowerCase()
  const z = regeln?.zauber.filter(x => !lq || x.name.toLowerCase().includes(lq)).slice(0, 40) ?? []
  const sf = regeln?.sf.filter(x => !lq || x.name.toLowerCase().includes(lq)).slice(0, 40) ?? []
  return (
    <>
      <div className="card" data-tour="regeln"><h2>Regeldaten</h2>
        <p>Zauber- und SF-Listen aus der DSA-Vault ({QUELLE.owner}/{QUELLE.repo}). Sie werden direkt von GitHub in deinen Browser geladen, nicht von uns verteilt. Es handelt sich um eine KI-Zusammenfassung der Regelwerke: im Zweifel gilt dein Buch.</p>
        {regeln ? <p>Stand: <b>{regeln.version.slice(0, 7)}</b>, geladen {new Date(regeln.geladen).toLocaleString('de-DE')} – {regeln.zauber.length} Zauber, {regeln.sf.length} Sonderfertigkeiten.</p> : <p className="bad">Keine Regeldaten geladen.</p>}
        {status && <p className="mut">{status}</p>}
        <div className="row">
          <button className="on" onClick={laden}>{regeln ? 'Auf Aktualität prüfen / aktualisieren' : 'Regeldaten laden'}</button>
          {regeln && <button onClick={() => sichern(regeln)}>Sichern (Datei)</button>}
          <label><button onClick={e => (e.currentTarget.nextElementSibling as HTMLInputElement).click()}>Aus Datei laden</button>
            <input type="file" accept="application/json" hidden onChange={async e => {
              try { const j = JSON.parse(await e.target.files![0].text()); if (!istRegeldaten(j)) throw new Error('Keine Regeldaten-Datei'); ausDatei(j); setFehler('') } catch (x) { setFehler(String(x)) }
              e.target.value = ''
            }} /></label>
          {regeln && <button onClick={() => { if (confirm('Regeldaten aus diesem Browser entfernen?')) entfernen() }}>Entfernen</button>}
        </div>
        {fehler && <p className="bad">{fehler}</p>}
        <p className="mut">Die App prüft beim Start (höchstens alle 12 Stunden), ob die Vault neuer ist, und aktualisiert dann selbst. Offline bleibt der gesicherte Stand erhalten.</p>
      </div>
      <div className="card"><h2>Eigene Korrekturen (Buchwerte)</h2>
        <p>Zauberwerte aus deinem eigenen Buch. Sie überschreiben die Vault-Werte feldweise und bleiben bei Vault-Updates erhalten. Die Datei bleibt in deinem Browser.</p>
        {korr ? <p>{korr.zauber.length} Zauber{korr.quelle ? ` (${korr.quelle})` : ''}, erstellt {korr.erstellt ? new Date(korr.erstellt).toLocaleDateString('de-DE') : '–'}: {korr.zauber.map(z => z.name).join(', ')}.</p> : <p className="mut">Keine Korrekturen geladen.</p>}
        <div className="row">
          <label><button onClick={e => (e.currentTarget.nextElementSibling as HTMLInputElement).click()}>Korrekturen laden (Datei)</button>
            <input type="file" accept="application/json" hidden onChange={async e => {
              try { const j = JSON.parse(await e.target.files![0].text()); if (!istKorrekturen(j)) throw new Error('Keine Korrekturen-Datei'); setKorr(j); setFehler('') } catch (x) { setFehler(String(x)) }
              e.target.value = ''
            }} /></label>
          {korr && <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(korr, null, 1)], { type: 'application/json' })); a.download = 'dsa41-korrekturen.json'; a.click(); URL.revokeObjectURL(a.href) }}>Sichern (Datei)</button>}
          {korr && <button onClick={() => { if (confirm('Eigene Korrekturen entfernen?')) setKorr(null) }}>Entfernen</button>}
        </div></div>
      <Teilen heldName={heldName} gruppe={gruppe} setGruppe={setGruppe} zugang={zugang} setZugang={setZugang} eintraege={gEintraege} sync={gSync} regeln={regelnAlle} korr={korr} setKorr={setKorr} />
      {regeln && <div className="card"><h2>Nachschlagen</h2>
        <input style={{ width: '100%' }} placeholder="Zauber oder SF suchen …" value={q} onChange={e => setQ(e.target.value)} />
        <h3>Zauber</h3>
        <div className="tw"><table><thead><tr><th>Zauber</th><th>Probe</th><th>Kompl.</th><th>Kosten</th><th>Quelle</th></tr></thead><tbody>
          {z.map(x => <tr key={x.name}><td>{x.name}</td><td className="mut">{x.probe.join('/')}</td><td>{x.komplexitaet}</td><td className="mut">{x.kosten}</td><td className="mut">{x.quelle}</td></tr>)}
        </tbody></table></div>
        <h3>Sonderfertigkeiten</h3>
        <div className="tw"><table><thead><tr><th>SF</th><th>Kosten</th><th>Voraussetzungen</th></tr></thead><tbody>
          {sf.map(x => <tr key={x.name}><td>{x.name}</td><td className="mut">{x.kosten}</td><td className="mut">{x.voraussetzungen}</td></tr>)}
        </tbody></table></div>
        <p className="mut">Gezeigt werden bis zu 40 Treffer.</p></div>}
    </>
  )
}
