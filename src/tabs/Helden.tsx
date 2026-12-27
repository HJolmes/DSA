import { useEffect, useState } from 'react'
import type { Spielstand } from '../lib/types'
import { ladeHeld, type HeldKurz, type StorageLike } from '../lib/helden'
import { herunterladen } from '../lib/storage'

interface Props {
  helden: HeldKurz[]; aktiv: string | null; st: StorageLike
  onOeffnen: (id: string) => void; onDuplizieren: (id: string) => void; onLoeschen: (id: string) => void
  onExcel: () => void; onExcelFuer: (id: string) => void; onNeu: () => void; onLaden: () => void; onSchliessen: () => void
}
/** Heldenverwaltung: alle Helden dieses Browsers; jeder Browser-Tab kann einen eigenen Helden zeigen. */
export default function Helden({ helden, aktiv, st, onOeffnen, onDuplizieren, onLoeschen, onExcel, onExcelFuer, onNeu, onLaden, onSchliessen }: Props) {
  const [daten, setDaten] = useState<Record<string, Spielstand | null>>({})
  useEffect(() => { setDaten(Object.fromEntries(helden.map(h => [h.id, ladeHeld(st, h.id)]))) }, [helden, st])
  return (
    <div className="card"><h2>Helden ({helden.length})</h2>
      <div className="tw"><table className="heldenliste"><thead><tr><th>Name</th><th>Profession</th><th className="n">AP frei</th><th className="n">Eingesetzt</th><th /></tr></thead><tbody>
        {helden.map(h => { const s = daten[h.id]; return (
          <tr key={h.id}>
            <td>{h.id === aktiv ? <b>▶ {h.name}</b> : h.name}</td>
            <td className="mut">{s?.held.profession ?? ''}</td><td className="n">{s?.apFrei ?? ''}</td><td className="n">{s?.apAusgegeben ?? ''}</td>
            <td><button disabled={h.id === aktiv} onClick={() => onOeffnen(h.id)}>Öffnen</button>{' '}
              <button onClick={() => onExcelFuer(h.id)} title="Neuen Stand des Excel-Bogens in diesen Helden übernehmen">Aus Excel aktualisieren</button>{' '}
              <button onClick={() => onDuplizieren(h.id)} title="Unabhängige Kopie, z. B. zum Ausprobieren von Steigerungen">Duplizieren</button>{' '}
              <button disabled={!s} onClick={() => s && herunterladen(s)}>Export</button>{' '}
              <button onClick={() => { if (confirm(`„${h.name}“ aus diesem Browser entfernen? Vorher exportieren!`)) onLoeschen(h.id) }}>Löschen</button></td>
          </tr>) })}
      </tbody></table></div>
      <div className="row" style={{ marginTop: 8 }}>
        <b>Held hinzufügen:</b>
        <button onClick={onExcel}>Excel-Heldenblatt (.xlsx)</button>
        <button onClick={onLaden}>JSON-Export laden</button>
        <button onClick={onNeu}>Neuer leerer Held</button>
        <span style={{ flex: 1 }} /><button onClick={onSchliessen}>Schließen</button>
      </div>
      <p className="mut">Jeder Held ist unabhängig gespeichert (Browser-Speicher, ohne Cloud). Regeldaten und Korrekturen gelten für alle. Mehrere Browser-Tabs können gleichzeitig verschiedene Helden zeigen; derselbe Held in zwei Tabs: der zuletzt gespeicherte Stand gilt, der andere Tab übernimmt ihn automatisch.</p>
    </div>
  )
}
