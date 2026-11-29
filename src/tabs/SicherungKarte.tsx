import { useState } from 'react'
import type { Spielstand } from '../lib/types'
import type { Zugang } from '../lib/teilen'
import { bereinigeCode, STANDARD_URL } from '../lib/teilen'
import { holeFassung, holeSicherung, loescheSicherung, zielVon } from '../lib/sicherung'
import type { useOnlineSicherung } from './useOnlineSicherung'

type Hook = ReturnType<typeof useOnlineSicherung>
interface P {
  s: Spielstand; hook: Hook; zugang: Zugang | null; setZugang: (z: Zugang) => void
  ladeAlsNeuen: (stand: Spielstand, online: string) => void; schliessen: () => void
}
const kopierbar = typeof navigator !== 'undefined' && !!navigator.clipboard?.writeText

/** Karte „Online-Sicherung“: einrichten, mit Code wiederherstellen, Verlauf, beenden, löschen (Admin). */
export default function SicherungKarte({ s, hook, zugang, setZugang, ladeAlsNeuen, schliessen }: P) {
  const code = s.sicherung?.code
  const [neuerCode, setNeuerCode] = useState('')
  const [eingabe, setEingabe] = useState('')
  const [meldung, setMeldung] = useState('')
  const [busy, setBusy] = useState(false)
  const [zeigeCode, setZeigeCode] = useState(false)
  const [verlauf, setVerlauf] = useState<{ von: string; geaendert: string }[] | null>(null)
  const [admin, setAdmin] = useState(zugang?.admin ?? '')
  const ziel = () => zielVon(zugang, s.held.spieler)
  const los = async (f: () => Promise<void>) => { setBusy(true); setMeldung(''); try { await f() } catch (e) { setMeldung(e instanceof Error ? e.message : String(e)) } finally { setBusy(false) } }
  const st = hook.z
  const zeit = (t: string) => new Date(t).toLocaleString('de-DE')

  return (
    <div className="card" id="sicherung-karte"><h2>Online-Sicherung</h2>
      {!code && <>
        <p className="mut">Sichert diesen Helden automatisch online (Cloudflare, kostenlos, ohne Konto). Du bekommst einen Code: Mit ihm kannst du den Helden auf jedem Gerät wiederherstellen. <b>Wer den Code hat, kann den Helden lesen und überschreiben.</b> Der Browser-Speicher bleibt wie bisher.</p>
        <div className="row">
          <button className="on" disabled={busy} onClick={() => los(async () => { setNeuerCode(await hook.einrichten()) })}>Online-Sicherung einrichten</button>
          <span className="mut">oder vorhandene Sicherung wiederherstellen:</span>
          <input placeholder="Sicherungscode" value={eingabe} onChange={e => setEingabe(e.target.value)} style={{ width: 240 }} />
          <button disabled={busy || eingabe.trim().length < 8} onClick={() => los(async () => {
            const c = bereinigeCode(eingabe), o = await holeSicherung(ziel(), c)
            if (!o.daten) throw new Error('Diese Sicherung ist noch leer.')
            ladeAlsNeuen({ ...o.daten, sicherung: { code: c } }, o.geaendert); setEingabe(''); schliessen()
          })}>Als neuen Helden laden</button>
        </div>
      </>}
      {neuerCode && <div className="card warn"><b>Dein Sicherungscode (jetzt aufschreiben oder kopieren):</b>
        <p style={{ fontSize: 20, letterSpacing: 1, fontFamily: 'monospace', wordBreak: 'break-all' }}>{neuerCode}</p>
        <div className="row">{kopierbar && <button onClick={() => navigator.clipboard.writeText(neuerCode)}>Code kopieren</button>}<button onClick={() => setNeuerCode('')}>Ich habe den Code gesichert</button></div>
        <p className="mut">Ohne Code lässt sich die Online-Sicherung nicht wiederherstellen. Der Code steht später auch hier unter „Code anzeigen“.</p></div>}
      {code && <>
        <p>
          {st.status === 'ok' && <b className="ok">✓ Online gesichert{st.zeit ? ` (${st.zeit})` : ''}</b>}
          {st.status === 'wartet' && <b>● Online-Sicherung folgt in Kürze</b>}
          {st.status === 'laeuft' && <b>Sichere …</b>}
          {st.status === 'fehler' && <b className="bad">Online nicht gesichert: {st.text}</b>}
          {(st.status === 'konflikt' || st.status === 'neuer') && <b className="bad">{st.text}</b>}
          <span className="mut"> Automatisch 30 Sekunden nach der letzten Änderung (höchstens alle 3 Minuten) und beim Verlassen der Seite.</span>
        </p>
        {(st.status === 'konflikt' || st.status === 'neuer') && <div className="row">
          <button className="on" onClick={hook.onlineLaden}>Online-Stand laden (ersetzt diesen Stand)</button>
          {st.status === 'konflikt' && <button onClick={() => { if (confirm('Meinen Stand erzwingen? Der Online-Stand wird überschrieben (er bleibt im Verlauf, soweit vorhanden).')) hook.erzwingen() }}>Meinen Stand erzwingen</button>}
        </div>}
        <div className="row">
          <button disabled={busy || st.status === 'laeuft'} onClick={hook.jetzt}>Jetzt sichern</button>
          <button onClick={() => setZeigeCode(v => !v)}>{zeigeCode ? 'Code verbergen' : 'Code anzeigen'}</button>
          <button disabled={busy} onClick={() => los(async () => setVerlauf((await holeSicherung(ziel(), code)).verlauf))}>Frühere Fassungen</button>
          <button onClick={() => { if (confirm('Online-Sicherung für diesen Helden beenden? Die Daten bleiben online erhalten; mit dem Code lassen sie sich weiter laden.')) hook.beenden() }}>Sicherung beenden</button>
        </div>
        {zeigeCode && <p style={{ fontFamily: 'monospace', fontSize: 18, wordBreak: 'break-all' }}>{code} {kopierbar && <button onClick={() => navigator.clipboard.writeText(code)}>kopieren</button>}</p>}
        {verlauf && <div><p className="mut">{verlauf.length ? 'Frühere Fassungen (höchstens eine je 30 Minuten, fünf insgesamt). Laden legt einen neuen Helden an:' : 'Noch keine früheren Fassungen.'}</p>
          {verlauf.map((v, i) => <div key={v.geaendert} className="row"><span>{zeit(v.geaendert)} von {v.von}</span>
            <button disabled={busy} onClick={() => los(async () => { const d = await holeFassung(ziel(), code, i); const { sicherung: _x, ...rest } = d; ladeAlsNeuen({ ...rest, held: { ...d.held, name: `${d.held.name} (Fassung ${zeit(v.geaendert)})` } } as Spielstand, ''); schliessen() })}>Als neuen Helden laden</button></div>)}</div>}
        <details><summary className="mut">Online-Sicherung löschen (Admin)</summary>
          <p className="mut">Löscht die Online-Sicherung samt Verlauf für alle, die den Code haben. Dafür ist der Admin-Code nötig (derselbe wie bei der Gruppe).</p>
          <div className="row"><input type="password" placeholder="Admin-Code" value={admin} onChange={e => setAdmin(e.target.value)} style={{ width: 200 }} />
            <button disabled={busy || !admin} onClick={() => los(async () => {
              if (!confirm('Online-Sicherung endgültig löschen?')) return
              const z = { url: zugang?.url || STANDARD_URL, autor: zugang?.autor || s.held.spieler || 'anonym', admin }
              const f = await loescheSicherung(z, code)
              if (f) throw new Error(f === 'Nur Admin' ? 'Admin-Code falsch' : f)
              setZugang(z); hook.beenden(); setMeldung('Online-Sicherung gelöscht.')
            })}>Endgültig löschen</button></div></details>
      </>}
      {meldung && <p className={meldung.startsWith('Online-Sicherung gelöscht') ? 'ok' : 'bad'}>{meldung}</p>}
    </div>
  )
}
