import { useMemo, useState } from 'react'
import type { Regeldaten, SfKorrektur } from '../lib/regeln'
import type { Korrektur, Korrekturen } from '../lib/korrekturen'
import { formularZuZauber, holeEintraege, LEERES_FORMULAR, loescheEintrag, sendeEintrag, speichereGruppe, STANDARD_URL, zauberZuFormular, type GEintrag, type Gruppe, type ZauberFormular } from '../lib/teilen'

interface P { gruppe: Gruppe | null; setGruppe: (g: Gruppe | null) => void; eintraege: GEintrag[]; sync: (g?: Gruppe) => Promise<string>; regeln: Regeldaten | null; korr: Korrekturen | null }
const WARN = 'ACHTUNG: Das ändert die Daten für ALLE in der Gruppe.'
const zeit = (t: string) => new Date(t).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })
const LEER_SF: SfKorrektur = { name: '', wirkung: '', kosten: '', voraussetzungen: '', quelle: '' }

export default function Teilen({ gruppe, setGruppe, eintraege, sync, regeln, korr }: P) {
  const [f, setF] = useState<Gruppe>(gruppe ?? { url: STANDARD_URL, code: '', autor: '' })
  const [msg, setMsg] = useState('')
  const [zf, setZf] = useState<ZauberFormular>(LEERES_FORMULAR)
  const [sf, setSf] = useState<SfKorrektur>(LEER_SF)
  const [offen, setOffen] = useState<'' | 'zauber' | 'sf'>('')
  const [busy, setBusy] = useState(false)
  const vorhanden = (typ: 'zauber' | 'sf', name: string) => eintraege.find(e => e.typ === typ && (e.daten as { name: string }).name.trim().toLowerCase() === name.trim().toLowerCase())

  const verbinden = async () => {
    setBusy(true); setMsg('Prüfe …')
    try { await holeEintraege(f); speichereGruppe(f); setGruppe(f); setMsg(await sync(f)) } catch (x) { setMsg(`Fehlgeschlagen: ${x instanceof Error ? x.message : x}`) }
    setBusy(false)
  }
  const senden = async (typ: 'zauber' | 'sf', daten: Korrektur | SfKorrektur) => {
    if (!gruppe) return
    const alt = vorhanden(typ, daten.name)
    const frage = alt
      ? `${WARN}\n\n„${daten.name}“ wurde zuletzt von ${alt.von} am ${zeit(alt.geaendert)} geändert. Dein Stand ersetzt diesen Eintrag für alle (die letzten Fassungen bleiben im Verlauf).\n\nJetzt speichern?`
      : `${WARN}\n\n„${daten.name}“ wird neu angelegt und ist danach für alle in der Gruppe sichtbar.\n\nJetzt speichern?`
    if (!confirm(frage)) return
    setBusy(true)
    let r = await sendeEintrag(gruppe, typ, daten, alt?.geaendert)
    if (!r.ok && 'konflikt' in r && confirm(`${r.konflikt.von} hat „${daten.name}“ inzwischen geändert (${zeit(r.konflikt.geaendert)}). Trotzdem überschreiben? Seine Fassung bleibt im Verlauf.`)) r = await sendeEintrag(gruppe, typ, daten, undefined, true)
    setMsg(r.ok ? `Gespeichert: ${daten.name}. ${await sync()}` : 'konflikt' in r ? 'Abgebrochen, Eintrag wurde nicht geändert.' : `Fehler: ${r.fehler}`)
    if (r.ok) { setOffen(''); setZf(LEERES_FORMULAR); setSf(LEER_SF) }
    setBusy(false)
  }
  const hochladen = async () => {
    if (!gruppe || !korr) return
    const neu: (readonly [("zauber" | "sf"), Korrektur | SfKorrektur])[] = [...korr.zauber.map(z => ['zauber', z] as const), ...(korr.sf ?? []).map(s => ['sf', s] as const)].filter(([t, d]) => !vorhanden(t, d.name))
    const skip = korr.zauber.length + (korr.sf?.length ?? 0) - neu.length
    if (!neu.length) { setMsg(`Nichts zu tun: alle ${skip} Einträge gibt es in der Gruppe schon.`); return }
    if (!confirm(`${WARN}\n\n${neu.length} Einträge aus deinen eigenen Korrekturen werden für alle angelegt (${skip} bereits vorhandene werden übersprungen, nicht überschrieben). Fortfahren?`)) return
    setBusy(true); let ok = 0, fehler = ''
    for (const [t, d] of neu) { const r = await sendeEintrag(gruppe, t, d); if (r.ok) ok++; else fehler = 'fehler' in r ? r.fehler : 'Konflikt' }
    setMsg(`${ok} von ${neu.length} hochgeladen.${fehler ? ` Fehler: ${fehler}` : ''} ${await sync()}`); setBusy(false)
  }
  const bearbeiten = (e: { typ: 'zauber' | 'sf'; daten: Korrektur | SfKorrektur }) => {
    if (e.typ === 'zauber') setZf(zauberZuFormular(e.daten as Korrektur)); else setSf({ ...LEER_SF, ...(e.daten as SfKorrektur) })
    setOffen(e.typ); window.scrollTo({ top: document.getElementById('teilen-form')?.offsetTop ?? 0, behavior: 'smooth' })
  }
  const ausVorhandenem = () => {
    const z = regeln?.zauber.find(x => x.name.toLowerCase() === zf.name.trim().toLowerCase())
    if (z) setZf(zauberZuFormular(z)); else setMsg('Kein vorhandener Zauber mit diesem Namen.')
  }
  const sortiert = useMemo(() => [...eintraege].sort((a, b) => b.geaendert.localeCompare(a.geaendert)), [eintraege])
  const inp = (v: string, set: (s: string) => void, ph: string, w = '100%') => <input style={{ width: w }} placeholder={ph} value={v} onChange={e => set(e.target.value)} />

  if (!gruppe) return (
    <div className="card" data-tour="gruppe"><h2>Gruppe (Daten teilen)</h2>
      <p>Zauber und SF, die du aus deinem Buch einträgst, sind für alle in deiner Gruppe sichtbar. Den Gruppen-Code bekommst du vom Gruppen-Ersteller. Er bleibt in diesem Browser.</p>
      <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
        {inp(f.url, v => setF({ ...f, url: v }), 'Adresse des Gruppen-Speichers')}
        {inp(f.code, v => setF({ ...f, code: v }), 'Gruppen-Code')}
        {inp(f.autor, v => setF({ ...f, autor: v }), 'Dein Name (wird bei Einträgen gezeigt)')}
        <div><button className="on" disabled={busy || !f.url || !f.code || !f.autor.trim()} onClick={verbinden}>Verbinden</button></div>
      </div>
      {msg && <p className="mut">{msg}</p>}
    </div>
  )
  return (
    <>
      <div className="card" data-tour="gruppe"><h2>Gruppe (Daten teilen)</h2>
        <p>Verbunden als <b>{gruppe.autor}</b>. {eintraege.length} geteilte(r) Einträge. Geteilte Einträge gelten wie Buchwerte; deine eigene Korrekturen-Datei hat Vorrang.</p>
        <p className="bad">{WARN} Wer einen Eintrag speichert, ersetzt ihn für alle. Die letzten 5 Fassungen bleiben im Verlauf.</p>
        <div className="row">
          <button className="on" disabled={busy} onClick={async () => { setBusy(true); setMsg(await sync()); setBusy(false) }}>Aktualisieren</button>
          <button onClick={() => { setOffen('zauber'); setZf(LEERES_FORMULAR) }}>Zauber eintragen</button>
          <button onClick={() => { setOffen('sf'); setSf(LEER_SF) }}>SF eintragen</button>
          {korr && <button disabled={busy} onClick={hochladen}>Eigene Korrekturen hochladen</button>}
          <button onClick={() => { if (confirm('Von der Gruppe trennen? Zugangsdaten werden aus diesem Browser entfernt.')) { speichereGruppe(null); setGruppe(null) } }}>Trennen</button>
        </div>
        <details style={{ marginTop: 6 }}><summary className="mut">Admin (Löschen)</summary>
          {inp(gruppe.admin ?? '', v => { const g = { ...gruppe, admin: v || undefined }; speichereGruppe(g); setGruppe(g) }, 'Admin-Code (nur der Gruppen-Ersteller)', '260px')}</details>
        {msg && <p className="mut" style={{ whiteSpace: 'pre-wrap' }}>{msg}</p>}
      </div>
      {offen && <div className="card" id="teilen-form"><h2>{offen === 'zauber' ? 'Zauber eintragen / ändern' : 'Sonderfertigkeit eintragen / ändern'}</h2>
        <p className="mut">Nur Werte aus deinem Buch eintragen. Leere Felder ändern nichts. Der Eintrag wird für alle gespeichert.</p>
        {offen === 'zauber' ? (
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            <div className="row">{inp(zf.name, v => setZf({ ...zf, name: v }), 'Name *', '60%')}<button onClick={ausVorhandenem} title="Felder aus der Vault-/Gruppen-Fassung übernehmen">Aus vorhandenem übernehmen</button></div>
            <div className="row">{inp(zf.probe, v => setZf({ ...zf, probe: v }), 'Probe (z. B. KL/IN/FF)', '30%')}{inp(zf.komplexitaet, v => setZf({ ...zf, komplexitaet: v }), 'Komplexität (A–H)', '30%')}{inp(zf.merkmale, v => setZf({ ...zf, merkmale: v }), 'Merkmale (Komma)', '35%')}</div>
            <div className="row">{inp(zf.kosten, v => setZf({ ...zf, kosten: v }), 'Kosten', '45%')}{inp(zf.dauer, v => setZf({ ...zf, dauer: v }), 'Zauberdauer', '25%')}{inp(zf.reichweite, v => setZf({ ...zf, reichweite: v }), 'Reichweite', '25%')}</div>
            <div className="row">{inp(zf.wirkungsdauer, v => setZf({ ...zf, wirkungsdauer: v }), 'Wirkungsdauer', '45%')}{inp(zf.ziel, v => setZf({ ...zf, ziel: v }), 'Ziel', '45%')}</div>
            {inp(zf.repraesentationen, v => setZf({ ...zf, repraesentationen: v }), 'Repräsentationen mit Verbreitung (z. B. Mag 5, Hex 3)')}
            <div className="row">{inp(zf.schadenFormel, v => setZf({ ...zf, schadenFormel: v }), 'Schadensformel (z. B. 1W6+ZfP*), nur bei Schadenszaubern', '60%')}
              <select value={zf.schadenArt} onChange={e => setZf({ ...zf, schadenArt: e.target.value as ZauberFormular['schadenArt'] })}><option value="">Art</option><option value="LeP">LeP (mit Rüstung)</option><option value="direkt">direkt</option><option value="AuP">AuP</option></select></div>
            <textarea rows={4} placeholder="Wirkung (Text aus dem Buch)" value={zf.wirkung} onChange={e => setZf({ ...zf, wirkung: e.target.value })} />
            {inp(zf.quelle, v => setZf({ ...zf, quelle: v }), 'Quelle (z. B. Liber Cantiones S. 123)')}
            <div className="row"><button className="on" disabled={busy || !zf.name.trim()} onClick={() => senden('zauber', formularZuZauber(zf))}>Für alle speichern</button><button onClick={() => setOffen('')}>Abbrechen</button></div>
          </div>
        ) : (
          <div className="row" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
            {inp(sf.name, v => setSf({ ...sf, name: v }), 'Name *')}
            <div className="row">{inp(sf.kosten ?? '', v => setSf({ ...sf, kosten: v }), 'Kosten (AP)', '30%')}{inp(sf.voraussetzungen ?? '', v => setSf({ ...sf, voraussetzungen: v }), 'Voraussetzungen', '65%')}</div>
            <textarea rows={4} placeholder="Wirkung (Text aus dem Buch)" value={sf.wirkung} onChange={e => setSf({ ...sf, wirkung: e.target.value })} />
            {inp(sf.quelle ?? '', v => setSf({ ...sf, quelle: v }), 'Quelle (z. B. Seite im Buch)')}
            <div className="row"><button className="on" disabled={busy || !sf.name.trim() || !sf.wirkung.trim()} onClick={() => senden('sf', Object.fromEntries(Object.entries(sf).filter(([, v]) => String(v).trim())) as unknown as SfKorrektur)}>Für alle speichern</button><button onClick={() => setOffen('')}>Abbrechen</button></div>
          </div>
        )}
      </div>}
      {!!sortiert.length && <div className="card"><h2>Geteilte Einträge</h2>
        <table><thead><tr><th>Typ</th><th>Name</th><th>Von</th><th>Geändert</th><th></th></tr></thead><tbody>
          {sortiert.map(e => <tr key={e.id}><td className="mut">{e.typ === 'zauber' ? 'Zauber' : 'SF'}</td><td>{(e.daten as { name: string }).name}{korr && (korr.zauber.some(z => z.name.toLowerCase() === (e.daten as { name: string }).name.toLowerCase()) || korr.sf?.some(z => z.name.toLowerCase() === (e.daten as { name: string }).name.toLowerCase())) && <span className="pill" title="Deine eigene Korrektur hat Vorrang">eigene Datei gewinnt</span>}</td><td className="mut">{e.von}</td><td className="mut">{zeit(e.geaendert)}</td>
            <td><button onClick={() => bearbeiten(e)}>Bearbeiten</button>{gruppe.admin && <button onClick={async () => { if (confirm(`„${(e.daten as { name: string }).name}“ für ALLE löschen?`)) { const x = await loescheEintrag(gruppe, e.id); setMsg(x ?? `Gelöscht. ${await sync()}`) } }}>Löschen</button>}</td></tr>)}
        </tbody></table>
        <details><summary className="mut">Verlauf (frühere Fassungen)</summary>
          {sortiert.filter(e => e.verlauf.length).map(e => <p key={e.id}><b>{(e.daten as { name: string }).name}</b>: {e.verlauf.map((v, i) => <span key={i}><button onClick={() => bearbeiten({ typ: e.typ, daten: v.daten })}>{v.von}, {zeit(v.geaendert)}</button> </span>)}</p>)}
          {!sortiert.some(e => e.verlauf.length) && <p className="mut">Noch keine früheren Fassungen.</p>}
          <p className="mut">Eine frühere Fassung wird ins Formular geladen und erst nach „Für alle speichern“ wieder gültig.</p></details>
      </div>}
    </>
  )
}
