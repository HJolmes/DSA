import { useMemo, useState } from 'react'
import type { Regeldaten, SfKorrektur } from '../lib/regeln'
import type { Korrektur, Korrekturen } from '../lib/korrekturen'
import { bereinigeCode, erstelleGruppe, erzeugeCode, formularZuZauber, holeEintraege, LEERES_FORMULAR, loescheEintrag, sendeEintrag, speichereZugang, STANDARD_URL, zauberZuFormular, type GEintrag, type Gruppe, type Zugang, type ZauberFormular } from '../lib/teilen'
import Sel from './Sel'
import { parseSfScan, parseZauberScan } from '../lib/scan'
import { bildVorbereiten, liesText } from '../lib/ocr'

interface P { heldName: string | null; gruppe: Gruppe | null; setGruppe: (g: Gruppe | null) => void; zugang: Zugang | null; setZugang: (z: Zugang | null) => void; eintraege: GEintrag[]; sync: (z: Zugang, code: string) => Promise<string>; regeln: Regeldaten | null; korr: Korrekturen | null; setKorr: (k: Korrekturen | null) => void }
const WARN = 'ACHTUNG: Das ändert die Daten für ALLE in der Gruppe.'
const zeit = (t: string) => new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })
const LEER_SF: SfKorrektur = { name: '', wirkung: '', kosten: '', voraussetzungen: '', quelle: '' }

export default function Teilen({ heldName, gruppe, setGruppe, zugang, setZugang, eintraege, sync, regeln, korr, setKorr }: P) {
  const [zf0, setZf0] = useState<Zugang>(zugang ?? { url: STANDARD_URL, autor: '' })
  const [gname, setGname] = useState('')
  const [beitritt, setBeitritt] = useState('')
  const [zeigeCode, setZeigeCode] = useState(false)
  const [msg, setMsg] = useState('')
  const [zf, setZf] = useState<ZauberFormular>(LEERES_FORMULAR)
  const [sf, setSf] = useState<SfKorrektur>(LEER_SF)
  const [offen, setOffen] = useState<'' | 'zauber' | 'sf'>('')
  const [busy, setBusy] = useState(false)
  const [ocrStatus, setOcrStatus] = useState('')
  const [rohText, setRohText] = useState('')
  const [geprueft, setGeprueft] = useState(false) // Gescannte Einträge erst nach Abgleich mit dem Buch speicherbar
  const gesperrt = !!rohText && !geprueft
  const vorhanden = (typ: 'zauber' | 'sf', name: string) => eintraege.find(e => e.typ === typ && (e.daten as { name: string }).name.trim().toLowerCase() === name.trim().toLowerCase())

  const code = gruppe?.code ?? ''
  const zug = (): Zugang | null => (zugang ?? (zf0.autor.trim() && zf0.url.trim() ? { ...zf0, autor: zf0.autor.trim() } : null))
  const nimmZugang = (z: Zugang) => { if (!zugang || zugang.autor !== z.autor || zugang.url !== z.url) { speichereZugang({ ...z, admin: zugang?.admin }); setZugang({ ...z, admin: zugang?.admin }) } }
  const erstellen = async () => {
    const z = zug(); if (!z) return setMsg('Bitte zuerst deinen Namen eintragen.')
    const c = erzeugeCode(); setBusy(true); setMsg('Lege Gruppe an …')
    try { await erstelleGruppe(z, c); nimmZugang(z); setGruppe({ code: c, name: gname.trim() || 'Neue Gruppe' }); setZeigeCode(true); setMsg('Gruppe angelegt. Gib den Code an deine Mitspieler weiter (unten sichtbar).'); await sync(z, c) } catch (x) { setMsg(`Fehlgeschlagen: ${x instanceof Error ? x.message : x}`) }
    setBusy(false)
  }
  const beitreten = async () => {
    const z = zug(); if (!z) return setMsg('Bitte zuerst deinen Namen eintragen.')
    const c = bereinigeCode(beitritt); setBusy(true); setMsg('Prüfe Code …')
    try { const l = await holeEintraege(z, c); nimmZugang(z); setGruppe({ code: c, name: gname.trim() || 'Gruppe' }); setBeitritt(''); setMsg(`Beigetreten. ${l.length} geteilte Einträge geladen.`); await sync(z, c) } catch (x) { setMsg(`Fehlgeschlagen: ${x instanceof Error ? x.message : x}`) }
    setBusy(false)
  }
  const verlassen = () => {
    if (confirm(`${heldName ?? 'Der Held'} verlässt die Gruppe „${gruppe?.name}“?\n\nDie Einträge bleiben in der Gruppe erhalten. Dieser Held nutzt sie dann nicht mehr. Mit dem Code kannst du wieder beitreten.`)) { setGruppe(null); setMsg(''); setOffen('') }
  }
  const senden = async (typ: 'zauber' | 'sf', daten: Korrektur | SfKorrektur) => {
    const z = zugang; if (!z || !code) return
    const alt = vorhanden(typ, daten.name)
    const frage = alt
      ? `${WARN}\n\n„${daten.name}“ wurde zuletzt von ${alt.von} am ${zeit(alt.geaendert)} geändert. Dein Stand ersetzt diesen Eintrag für alle (die letzten Fassungen bleiben im Verlauf).\n\nJetzt speichern?`
      : `${WARN}\n\n„${daten.name}“ wird neu angelegt und ist danach für alle in der Gruppe sichtbar.\n\nJetzt speichern?`
    if (!confirm(frage)) return
    setBusy(true)
    let r = await sendeEintrag(z, code, typ, daten, alt?.geaendert)
    if (!r.ok && 'konflikt' in r && confirm(`${r.konflikt.von} hat „${daten.name}“ inzwischen geändert (${zeit(r.konflikt.geaendert)}). Trotzdem überschreiben? Seine Fassung bleibt im Verlauf.`)) r = await sendeEintrag(z, code, typ, daten, undefined, true)
    setMsg(r.ok ? `Gespeichert: ${daten.name}. ${await sync(z, code)}` : 'konflikt' in r ? 'Abgebrochen, Eintrag wurde nicht geändert.' : `Fehler: ${r.fehler}`)
    if (r.ok) { setOffen(''); setZf(LEERES_FORMULAR); setSf(LEER_SF) }
    setBusy(false)
  }
  const hochladen = async () => {
    const z = zugang; if (!z || !code || !korr) return
    const neu: (readonly [("zauber" | "sf"), Korrektur | SfKorrektur])[] = [...korr.zauber.map(z => ['zauber', z] as const), ...(korr.sf ?? []).map(s => ['sf', s] as const)].filter(([t, d]) => !vorhanden(t, d.name))
    const skip = korr.zauber.length + (korr.sf?.length ?? 0) - neu.length
    if (!neu.length) { setMsg(`Nichts zu tun: alle ${skip} Einträge gibt es in der Gruppe schon.`); return }
    if (!confirm(`${WARN}\n\n${neu.length} Einträge aus deinen eigenen Korrekturen werden für alle angelegt (${skip} bereits vorhandene werden übersprungen, nicht überschrieben). Fortfahren?`)) return
    setBusy(true); let ok = 0, fehler = ''
    for (const [t, d] of neu) { const r = await sendeEintrag(z, code, t, d); if (r.ok) ok++; else fehler = 'fehler' in r ? r.fehler : 'Konflikt' }
    setMsg(`${ok} von ${neu.length} hochgeladen.${fehler ? ` Fehler: ${fehler}` : ''} ${await sync(z, code)}`); setBusy(false)
  }
  const bearbeiten = (e: { typ: 'zauber' | 'sf'; daten: Korrektur | SfKorrektur }) => {
    if (e.typ === 'zauber') setZf(zauberZuFormular(e.daten as Korrektur)); else setSf({ ...LEER_SF, ...(e.daten as SfKorrektur) })
    setOffen(e.typ); window.scrollTo({ top: document.getElementById('teilen-form')?.offsetTop ?? 0, behavior: 'smooth' })
  }
  const ausVorhandenem = () => {
    const z = regeln?.zauber.find(x => x.name.toLowerCase() === zf.name.trim().toLowerCase())
    if (z) setZf(zauberZuFormular(z)); else setMsg('Kein vorhandener Zauber mit diesem Namen.')
  }
  const fuelle = (typ: 'zauber' | 'sf', text: string) => {
    if (typ === 'zauber') setZf({ ...LEERES_FORMULAR, ...parseZauberScan(text) }); else setSf({ ...LEER_SF, ...parseSfScan(text) })
  }
  const scanne = async (datei: File) => {
    if (!offen) return
    setBusy(true); setOcrStatus('Bereite Bild vor …')
    try {
      const text = await liesText(await bildVorbereiten(datei), (t, a) => setOcrStatus(`${t} ${Math.round(a * 100)} %`))
      setRohText(text); setGeprueft(false); fuelle(offen, text)
      setOcrStatus(text.trim() ? 'Fertig. Die Erkennung ist nur ein Vorschlag: bitte jedes Feld mit dem Buch abgleichen.' : 'Kein Text erkannt. Foto gerade, scharf und gut beleuchtet aufnehmen.')
    } catch (x) { setOcrStatus(`Erkennung fehlgeschlagen: ${x instanceof Error ? x.message : x}`) }
    setBusy(false)
  }
  const lokalSpeichern = (typ: 'zauber' | 'sf', daten: Korrektur | SfKorrektur) => {
    const basis: Korrekturen = korr ?? { typ: 'korrekturen', version: 1, erstellt: new Date().toISOString(), quelle: 'eigene Eingabe', zauber: [], sf: [] }
    const gl = (a: string) => a.trim().toLowerCase() !== daten.name.trim().toLowerCase()
    setKorr(typ === 'zauber' ? { ...basis, zauber: [...basis.zauber.filter(z => gl(z.name)), daten as Korrektur] } : { ...basis, sf: [...(basis.sf ?? []).filter(z => gl(z.name)), daten as SfKorrektur] })
    setMsg(`„${daten.name}“ in deinen eigenen Korrekturen gespeichert (nur auf diesem Gerät).`); setOffen(''); setZf(LEERES_FORMULAR); setSf(LEER_SF); setRohText(''); setOcrStatus('')
  }
  const sortiert = useMemo(() => [...eintraege].sort((a, b) => b.geaendert.localeCompare(a.geaendert)), [eintraege])
  const inp = (v: string, set: (s: string) => void, ph: string, w = '100%') => <input style={{ width: w }} placeholder={ph} value={v} onChange={e => set(e.target.value)} />

  const formKarte = offen && <div className="card" id="teilen-form"><h2>{offen === 'zauber' ? 'Zauber eintragen / ändern' : 'Sonderfertigkeit eintragen / ändern'}</h2>
        <p className="mut">Nur Werte aus deinem Buch eintragen. Leere Felder ändern nichts.{gruppe && zugang ? ' „Für alle speichern“ gilt für die ganze Gruppe.' : ' Gespeichert wird nur auf diesem Gerät.'}</p>
        <div className="row">
          <label><button disabled={busy} onClick={e => (e.currentTarget.nextElementSibling as HTMLInputElement).click()}>📷 Foto/Scan lesen</button>
            <input type="file" accept="image/*" hidden onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) scanne(f) }} /></label>
          {ocrStatus && <span className={ocrStatus.startsWith('Fertig') || busy ? 'mut' : 'bad'}>{ocrStatus}</span>}
        </div>
        <p className="mut">Das Foto bleibt auf deinem Gerät. Beim ersten Mal lädt die App einmalig die Erkennung (ca. 9 MB), danach geht es auch offline. Am besten eine einzelne Zauberseite, gerade und scharf fotografieren.</p>
        {rohText && <label className="warn card" style={{ display: 'block' }}><input type="checkbox" checked={geprueft} onChange={e => setGeprueft(e.target.checked)} /> <b>Per Foto gelesen.</b> Ich habe jedes Feld mit dem Buch abgeglichen. Erst dann lässt sich speichern.</label>}
        {rohText && <details><summary className="mut">Erkannter Text (zum Prüfen und Korrigieren)</summary>
          <textarea rows={8} style={{ width: '100%' }} value={rohText} onChange={e => setRohText(e.target.value)} />
          <button onClick={() => fuelle(offen, rohText)}>Felder aus diesem Text neu füllen</button></details>}
        {offen === 'zauber' ? (
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div className="row">{inp(zf.name, v => setZf({ ...zf, name: v }), 'Name *', '60%')}<button onClick={ausVorhandenem} title="Felder aus der Vault-/Gruppen-Fassung übernehmen">Aus vorhandenem übernehmen</button></div>
            <div className="row">{inp(zf.probe, v => setZf({ ...zf, probe: v }), 'Probe (z. B. KL/IN/FF)', '30%')}{inp(zf.komplexitaet, v => setZf({ ...zf, komplexitaet: v }), 'Komplexität (A–H)', '30%')}{inp(zf.merkmale, v => setZf({ ...zf, merkmale: v }), 'Merkmale (Komma)', '35%')}</div>
            <div className="row">{inp(zf.kosten, v => setZf({ ...zf, kosten: v }), 'Kosten', '45%')}{inp(zf.dauer, v => setZf({ ...zf, dauer: v }), 'Zauberdauer', '25%')}{inp(zf.reichweite, v => setZf({ ...zf, reichweite: v }), 'Reichweite', '25%')}</div>
            <div className="row">{inp(zf.wirkungsdauer, v => setZf({ ...zf, wirkungsdauer: v }), 'Wirkungsdauer', '45%')}{inp(zf.ziel, v => setZf({ ...zf, ziel: v }), 'Ziel', '45%')}</div>
            {inp(zf.repraesentationen, v => setZf({ ...zf, repraesentationen: v }), 'Repräsentationen mit Verbreitung (z. B. Mag 5, Hex 3)')}
            <div className="row">{inp(zf.schadenFormel, v => setZf({ ...zf, schadenFormel: v }), 'Schadensformel (z. B. 1W6+ZfP*), nur bei Schadenszaubern', '60%')}
              <Sel value={zf.schadenArt} onChange={e => setZf({ ...zf, schadenArt: e.target.value as ZauberFormular['schadenArt'] })}><option value="">Art</option><option value="LeP">LeP (mit Rüstung)</option><option value="direkt">direkt</option><option value="AuP">AuP</option></Sel></div>
            <textarea rows={4} placeholder="Wirkung (Text aus dem Buch)" value={zf.wirkung} onChange={e => setZf({ ...zf, wirkung: e.target.value })} />
            {inp(zf.quelle, v => setZf({ ...zf, quelle: v }), 'Quelle (z. B. Liber Cantiones S. 123)')}
            <div className="row">{gruppe && zugang && <button className="on" disabled={gesperrt || busy || !zf.name.trim()} onClick={() => senden('zauber', formularZuZauber(zf))}>Für alle speichern</button>}<button className={gruppe && zugang ? '' : 'on'} disabled={gesperrt || busy || !zf.name.trim()} onClick={() => lokalSpeichern('zauber', formularZuZauber(zf))}>Nur für mich speichern</button><button onClick={() => setOffen('')}>Abbrechen</button></div>
          </div>
        ) : (
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            {inp(sf.name, v => setSf({ ...sf, name: v }), 'Name *')}
            <div className="row">{inp(sf.kosten ?? '', v => setSf({ ...sf, kosten: v }), 'Kosten (AP)', '30%')}{inp(sf.voraussetzungen ?? '', v => setSf({ ...sf, voraussetzungen: v }), 'Voraussetzungen', '65%')}</div>
            <textarea rows={4} placeholder="Wirkung (Text aus dem Buch)" value={sf.wirkung} onChange={e => setSf({ ...sf, wirkung: e.target.value })} />
            {inp(sf.quelle ?? '', v => setSf({ ...sf, quelle: v }), 'Quelle (z. B. Seite im Buch)')}
            <div className="row">{gruppe && zugang && <button className="on" disabled={gesperrt || busy || !sf.name.trim() || !sf.wirkung.trim()} onClick={() => senden('sf', Object.fromEntries(Object.entries(sf).filter(([, v]) => String(v).trim())) as unknown as SfKorrektur)}>Für alle speichern</button>}<button className={gruppe && zugang ? '' : 'on'} disabled={gesperrt || busy || !sf.name.trim() || !sf.wirkung.trim()} onClick={() => lokalSpeichern('sf', Object.fromEntries(Object.entries(sf).filter(([, v]) => String(v).trim())) as unknown as SfKorrektur)}>Nur für mich speichern</button><button onClick={() => setOffen('')}>Abbrechen</button></div>
          </div>
        )}
      </div>

  if (!heldName) return <div className="card"><h2>Gruppe (Daten teilen)</h2><p className="mut">Zuerst einen Helden öffnen oder anlegen: die Gruppe gehört zum Helden.</p></div>
  if (!gruppe || !zugang) return (
    <>
    <div className="card" data-tour="gruppe"><h2>Gruppe (Daten teilen)</h2>
      <p><b>{heldName}</b> ist in keiner Gruppe. Ein Held kann in genau einer Gruppe sein. Geteilte Zauber und SF der Gruppe sind für alle ihre Helden sichtbar.</p>
      {!zugang && <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
        {inp(zf0.autor, v => setZf0({ ...zf0, autor: v }), 'Dein Name (wird bei Einträgen gezeigt)')}
        <details><summary className="mut">Adresse des Gruppen-Speichers</summary>{inp(zf0.url, v => setZf0({ ...zf0, url: v }), 'Adresse')}</details>
      </div>}
      {inp(gname, setGname, 'Gruppenname (nur zur Anzeige, z. B. „Dienstagsrunde“)')}
      <div className="row" style={{ marginTop: 8, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 220 }}><h3>Neue Gruppe</h3><p className="mut">Erzeugt einen zufälligen Code. Den gibst du an deine Mitspieler weiter.</p>
          <button className="on" disabled={busy || !(zugang || zf0.autor.trim())} onClick={erstellen}>Neue Gruppe erstellen</button></div>
        <div style={{ flex: 1, minWidth: 220 }}><h3>Beitreten</h3>{inp(beitritt, setBeitritt, 'Gruppen-Code einfügen')}
          <button style={{ marginTop: 6 }} disabled={busy || !beitritt.trim() || !(zugang || zf0.autor.trim())} onClick={beitreten}>Beitreten</button></div>
      </div>
      <div className="row" style={{ marginTop: 8 }}><span className="mut">Eigene Einträge ohne Gruppe:</span><button onClick={() => { setOffen('zauber'); setZf(LEERES_FORMULAR) }}>Zauber eintragen</button><button onClick={() => { setOffen('sf'); setSf(LEER_SF) }}>SF eintragen</button></div>
      {msg && <p className="mut" style={{ whiteSpace: 'pre-wrap' }}>{msg}</p>}
    </div>
    {formKarte}
    </>
  )
  return (
    <>
      <div className="card" data-tour="gruppe"><h2>Gruppe: {gruppe.name}</h2>
        <p><b>{heldName}</b> gehört zu dieser Gruppe (als <b>{zugang.autor}</b>). {eintraege.length} geteilte Einträge. Sie gelten wie Buchwerte; deine eigene Korrekturen-Datei hat Vorrang.</p>
        <p className="bad">{WARN} Wer einen Eintrag speichert, ersetzt ihn für alle. Die letzten 5 Fassungen bleiben im Verlauf.</p>
        <div className="row">
          <button className="on" disabled={busy} onClick={async () => { setBusy(true); setMsg(await sync(zugang, code)); setBusy(false) }}>Aktualisieren</button>
          <button onClick={() => { setOffen('zauber'); setZf(LEERES_FORMULAR) }}>Zauber eintragen</button>
          <button onClick={() => { setOffen('sf'); setSf(LEER_SF) }}>SF eintragen</button>
          {korr && <button disabled={busy} onClick={hochladen}>Eigene Korrekturen hochladen</button>}
          <button onClick={verlassen}>Gruppe verlassen</button>
        </div>
        <p className="mut" style={{ marginTop: 6 }}>Gruppen-Code zum Weitergeben: {zeigeCode ? <><code>{code}</code> {typeof navigator !== 'undefined' && navigator.clipboard && <button onClick={() => { navigator.clipboard.writeText(code).then(() => setMsg('Code kopiert.'), () => setMsg('Kopieren nicht möglich, bitte Code markieren.')) }}>Kopieren</button>} <button onClick={() => setZeigeCode(false)}>Verbergen</button></> : <button onClick={() => setZeigeCode(true)}>Anzeigen</button>} Wer den Code kennt, kann lesen und schreiben.</p>
        <details style={{ marginTop: 6 }}><summary className="mut">Admin (Löschen)</summary>
          {inp(zugang.admin ?? '', v => { const z = { ...zugang, admin: v || undefined }; speichereZugang(z); setZugang(z) }, 'Admin-Code (nur der Betreiber des Speichers)', '260px')}</details>
        {msg && <p className="mut" style={{ whiteSpace: 'pre-wrap' }}>{msg}</p>}
      </div>
      {formKarte}
      {!!sortiert.length && <div className="card"><h2>Geteilte Einträge</h2>
        <div className="tw"><table><thead><tr><th>Typ</th><th>Name</th><th>Von</th><th>Geändert</th><th></th></tr></thead><tbody>
          {sortiert.map(e => <tr key={e.id}><td className="mut">{e.typ === 'zauber' ? 'Zauber' : 'SF'}</td><td>{(e.daten as { name: string }).name}{korr && (korr.zauber.some(z => z.name.toLowerCase() === (e.daten as { name: string }).name.toLowerCase()) || korr.sf?.some(z => z.name.toLowerCase() === (e.daten as { name: string }).name.toLowerCase())) && <span className="pill" title="Deine eigene Korrektur hat Vorrang">eigene Datei gewinnt</span>}</td><td className="mut">{e.von}</td><td className="mut">{zeit(e.geaendert)}</td>
            <td><button onClick={() => bearbeiten(e)}>Bearbeiten</button>{zugang.admin && <button onClick={async () => { if (confirm(`„${(e.daten as { name: string }).name}“ für ALLE löschen?`)) { const x = await loescheEintrag(zugang, code, e.id); setMsg(x ?? `Gelöscht. ${await sync(zugang, code)}`) } }}>Löschen</button>}</td></tr>)}
        </tbody></table></div>
        <details><summary className="mut">Verlauf (frühere Fassungen)</summary>
          {sortiert.filter(e => e.verlauf.length).map(e => <p key={e.id}><b>{(e.daten as { name: string }).name}</b>: {e.verlauf.map((v, i) => <span key={i}><button onClick={() => bearbeiten({ typ: e.typ, daten: v.daten })}>{v.von}, {zeit(v.geaendert)}</button> </span>)}</p>)}
          {!sortiert.some(e => e.verlauf.length) && <p className="mut">Noch keine früheren Fassungen.</p>}
          <p className="mut">Eine frühere Fassung wird ins Formular geladen und erst nach „Für alle speichern“ wieder gültig.</p></details>
      </div>}
    </>
  )
}
