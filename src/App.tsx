import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import type { Spielstand } from './lib/types'
import { normalisieren, herunterladen } from './lib/storage'
import { aktiverHeld, dupliziereHeld, fuegeHeldHinzu, heldKey, KEY_INDEX, ladeHeld, ladeIndex, loescheHeld, migriereAlt, setzeAktiv, speichereHeld, type Index, type StorageLike } from './lib/helden'
import HeldenTab from './tabs/Helden'
import Tour, { type TourEnde } from './tabs/Tour'
import { markiereTourGesehen, schalteTourAus, schalteTourAn, erkenneUmgebung, schritteFuer, sollAutomatischStarten, tourAus } from './lib/tour'
import { kannZurueck, zuruecknehmenId } from './lib/steigerung'
import { ausHeldenblatt } from './lib/heldenblatt'
import { istRegeldaten } from './lib/regeln'
import { neuerHeld } from './lib/neu'
import { berechtigt, dateiSicherungMoeglich, dateiWaehlen, handleAlt, handleAltLoeschen, handleLaden, handleSpeichern, inDateiSchreiben } from './lib/backup'
import Bogen from './tabs/Bogen'
import Talente from './tabs/Talente'
import Zauber from './tabs/Zauber'
import Kampf from './tabs/Kampf'
import Wuerfler from './tabs/Wuerfler'
import Regeln from './tabs/Regeln'
import BegleiterTab from './tabs/Begleiter'
import Steigern from './tabs/Steigern'
import { ladeRegeldaten, neuesteVersion, regelnLaden, regelnSpeichern, korrekturenLaden, korrekturenSpeichern, kvLaden, kvSpeichern, type Regeldaten } from './lib/regeln'
import { istKorrekturen, zusammenfuehren, type Korrekturen } from './lib/korrekturen'
import { gruppeZuKorrekturen, holeEintraege, kombiniere, ladeZugang, speichereZugang, type GEintrag, type Gruppe, type Zugang } from './lib/teilen'
import Sel from './tabs/Sel'
import { InfoFenster } from './tabs/Info'
import Designwahl from './tabs/Designwahl'
import { useSchmal } from './tabs/Klapp'
import SucheFeld, { zeige } from './tabs/Suche'
import type { Treffer } from './lib/suche'
import ExcelWahl from './tabs/ExcelWahl'
import SicherungKarte from './tabs/SicherungKarte'
import { useOnlineSicherung } from './tabs/useOnlineSicherung'
import { holeSicherung, pruefsumme, speichereBasis, speichereHash, zielVon } from './lib/sicherung'
import { bereinigeCode } from './lib/teilen'

const TABS = ['Bogen', 'Talente', 'Zauber', 'Kampf', 'Steigern', 'Begleiter', 'Würfler', 'Regeln'] as const
type Tab = (typeof TABS)[number]

/** Speicher des Browsers; fällt auf einen flüchtigen Ersatz zurück, wenn der Zugriff gesperrt ist. */
const sicher = (get: () => Storage): StorageLike => {
  try { const x = get(); x.getItem('x'); return x } catch { const d = new Map<string, string>(); return { getItem: k => d.get(k) ?? null, setItem: (k, v) => void d.set(k, v), removeItem: k => void d.delete(k) } }
}
const LS = sicher(() => localStorage), SS = sicher(() => sessionStorage)

/** Prüfsumme der letzten Sicherungskopie (Export/Datei) je Held, damit die Anzeige auch nach dem Neuladen stimmt. */
const KEY_KOPIE = 'dsa41-kopie:'
const merkeKopie = (id: string, j: string) => { try { LS.setItem(KEY_KOPIE + id, pruefsumme(j)) } catch { /* ignore */ } }

export default function App() {
  // Mehrere Helden: je Held ein eigener Speicherplatz; der aktive Held gilt pro Browser-Tab
  const [boot] = useState(() => {
    const migriert = migriereAlt(LS)
    const id = aktiverHeld(LS, SS) ?? null
    if (id) setzeAktiv(LS, SS, id)
    return { migriert, id, stand: id ? ladeHeld(LS, id) : null, index: ladeIndex(LS) }
  })
  const [index, setIndex] = useState<Index>(boot.index)
  const [aktivId, setAktivId] = useState<string | null>(boot.id)
  const [s, setS] = useState<Spielstand | null>(boot.stand)
  const [verwalten, setVerwalten] = useState(false)
  const [tour, setTour] = useState<{ neu: boolean } | null>(null)
  const tourPruefung = useRef(false)
  const gesichertMap = useRef<Record<string, string>>({})
  const sRef = useRef(s), aktivRef = useRef(aktivId)
  sRef.current = s; aktivRef.current = aktivId
  const [tab, setTab] = useState<Tab>('Bogen')
  const navRef = useRef<HTMLElement>(null)
  const schmal = useSchmal()
  const [menue, setMenue] = useState(false)
  // Beim Scrollen bleibt auf dem Handy genau die Reiterleiste stehen: Kopfhöhe darüber messen (Schriften und Design unterscheiden sich)
  useEffect(() => {
    const n = navRef.current, k = n?.parentElement; if (!n || !k) return
    const o = new ResizeObserver(() => k.style.setProperty('--oben', `${-n.offsetTop}px`))
    o.observe(k); return () => o.disconnect()
  }, [!!s]) // eslint-disable-line react-hooks/exhaustive-deps
  // Schmale Bildschirme: der aktive Reiter bleibt in der wischbaren Leiste sichtbar
  useEffect(() => { const n = navRef.current, b = n?.querySelector<HTMLElement>('.on'); if (n && b) n.scrollTo({ left: b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2 }) }, [tab])
  const [edit, setEdit] = useState(false)
  const [fehler, setFehler] = useState('')
  const [neueVersion, setNeueVersion] = useState(false)
  useEffect(() => { const f = () => setNeueVersion(true); window.addEventListener('sw-update', f); return () => window.removeEventListener('sw-update', f) }, [])
  const [hinweise, setHinweise] = useState<string[]>([])
  // Tour: beim ersten Öffnen eines Heldenbogens automatisch (außer „nicht mehr zeigen“)
  useEffect(() => {
    if (s && !tourPruefung.current) { tourPruefung.current = true; if (sollAutomatischStarten(LS, false)) setTour({ neu: false }) }
  }, [s])
  const tourEnde = (_art: TourEnde, nichtMehr: boolean) => {
    markiereTourGesehen(LS)
    if (nichtMehr) schalteTourAus(LS); else schalteTourAn(LS)
    setTour(null); setTab('Bogen')
  }
  // Nach jeder Buchung kurz anzeigen, was passiert ist, mit „Rückgängig“
  const [toast, setToast] = useState<{ id: string; text: string } | null>(null)
  const logStand = useRef({ held: aktivId, n: s?.log.length ?? 0 })
  useEffect(() => {
    const alt = logStand.current, n = s?.log.length ?? 0, e = s?.log[n - 1]
    logStand.current = { held: aktivId, n }
    if (alt.held === aktivId && n > alt.n && e?.id && Date.now() - Date.parse(e.t) < 3000) setToast({ id: e.id, text: n - alt.n > 1 ? `${n - alt.n} Buchungen übernommen` : `${e.text}${e.ap ? ` (${e.ap} AP)` : ''}` })
    else if (alt.held !== aktivId || n < alt.n) setToast(null)
  }, [s?.log, aktivId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 7000); return () => clearTimeout(t) }, [toast])
  const file = useRef<HTMLInputElement>(null)
  // Regeldaten: lokal gespeichert, bei Start automatisch aktualisiert (max. alle 12 h)
  const [regeln, setRegeln] = useState<Regeldaten | null>(null)
  const [regelnStatus, setRegelnStatus] = useState('')
  const [korr, setKorr] = useState<Korrekturen | null>(null)
  // Gruppe: gehört zum Helden (s.gruppe); Adresse und eigener Name gelten für den ganzen Browser
  const [zugang, setZugang] = useState<Zugang | null>(() => ladeZugang())
  const gruppe = s?.gruppe ?? null
  const setGruppe = (g: Gruppe | null) => upd(x => { const { gruppe: _alt, ...rest } = x; return g ? { ...rest, gruppe: g } : rest })
  const [gEintraege, setGEintraege] = useState<GEintrag[]>([])
  const gSync = async (z: Zugang | null = zugang, code: string | undefined = gruppe?.code): Promise<string> => {
    if (!z || !code) return ''
    try { const l = await holeEintraege(z, code); setGEintraege(l); await kvSpeichern('gruppe-cache:' + code, l); return `Gruppe aktualisiert (${l.length} Einträge).` } catch (e) { return `Gruppe nicht erreichbar: ${e instanceof Error ? e.message : e}. Der gespeicherte Stand bleibt erhalten.` }
  }
  const gruppenCode = gruppe?.code
  useEffect(() => {
    let aktuell = true; setGEintraege([])
    if (!gruppenCode) return
    kvLaden<GEintrag[]>('gruppe-cache:' + gruppenCode).then(l => aktuell && l && setGEintraege(l)); gSync(zugang, gruppenCode)
    return () => { aktuell = false }
  }, [gruppenCode]) // eslint-disable-line react-hooks/exhaustive-deps
  const regelnAlle = useMemo(() => zusammenfuehren(regeln, kombiniere(gruppeZuKorrekturen(gEintraege), korr)), [regeln, korr, gEintraege])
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
  const [dateiFehler, setDateiFehler] = useState('')
  const [gesichert, setGesichert] = useState<string>('')
  const [zeit, setZeit] = useState('')
  const json = s ? JSON.stringify(s) : ''
  const ungesichert = !!s && json !== gesichert && !(aktivId && LS.getItem(KEY_KOPIE + aktivId) === pruefsumme(json))
  useEffect(() => {
    if (!s || !aktivId || LS.getItem(heldKey(aktivId)) === json) return
    speichereHeld(LS, aktivId, s)
    const i = ladeIndex(LS)
    setIndex(alt => (JSON.stringify(alt) === JSON.stringify(i) ? alt : i))
  }, [s]) // eslint-disable-line react-hooks/exhaustive-deps
  // Sicherungsdatei des aktiven Helden (früher gab es nur eine: wird dem ersten Helden zugeordnet)
  useEffect(() => {
    let weg = false
    setHandle(null); setErlaubt(false); setDateiFehler('')
    ;(async () => {
      if (boot.migriert && aktivId === boot.migriert) { const alt = await handleAlt(); if (alt) { await handleSpeichern(boot.migriert, alt); await handleAltLoeschen() } }
      const h = aktivId ? await handleLaden(aktivId) : undefined
      if (h && !weg) { setHandle(h); setErlaubt(await berechtigt(h)) }
    })()
    return () => { weg = true }
  }, [aktivId]) // eslint-disable-line react-hooks/exhaustive-deps
  // Änderungen aus anderen Browser-Tabs übernehmen (Index und aktiver Held)
  useEffect(() => {
    const f = (e: StorageEvent) => {
      if (e.storageArea !== localStorage) return
      if (e.key === KEY_INDEX) setIndex(ladeIndex(LS))
      const id = aktivRef.current
      if (id && e.key === heldKey(id)) {
        if (e.newValue === null) { const i = ladeIndex(LS); wechselZu(i.aktiv ?? null, false); return }   // in anderem Tab gelöscht: nicht wieder anlegen
        try { const n = JSON.parse(e.newValue) as Spielstand; if (JSON.stringify(n) !== JSON.stringify(sRef.current)) setS(n) } catch { /* ignore */ }
      }
    }
    window.addEventListener('storage', f); return () => window.removeEventListener('storage', f)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // gerade geladener Stand gilt als gesichert (kommt aus Datei/Blatt oder Browser)
  const markiere = (j: string) => { if (aktivRef.current) { gesichertMap.current[aktivRef.current] = j; merkeKopie(aktivRef.current, j) } setGesichert(j); setZeit(new Date().toLocaleTimeString('de-DE')) }
  useEffect(() => {
    if (!s || !handle || !erlaubt || json === gesichert) return
    const t = setTimeout(() => {
      inDateiSchreiben(handle, JSON.stringify(s, null, 1)).then(() => { markiere(json); setDateiFehler('') }).catch((e: unknown) => {
        const n = e instanceof Error ? e.name : ''
        // Berechtigung weg: pausieren, beim nächsten Tippen wieder anfragen. Andere Fehler: Grund zeigen, beim nächsten Speichern erneut versuchen.
        if (n === 'NotAllowedError' || n === 'SecurityError') { setErlaubt(false); setDateiFehler('Berechtigung für die Sicherungsdatei abgelaufen.') }
        else setDateiFehler(`Schreiben in die Sicherungsdatei fehlgeschlagen (${n || 'Fehler'}${e instanceof Error && e.message ? `: ${e.message}` : ''}). Nächster Versuch bei der nächsten Änderung.`)
      })
    }, 800)
    return () => clearTimeout(t)
  }, [json, handle, erlaubt, gesichert]) // eslint-disable-line react-hooks/exhaustive-deps
  const dateiVerbinden = async () => {
    if (!aktivId) return
    const h = await dateiWaehlen(aktivId, `${(s?.held.name ?? 'held').replace(/\W+/g, '_')}.json`)
    if (h) { setHandle(h); setErlaubt(true) }
  }
  const dateiErlauben = async () => { if (handle && (await berechtigt(handle, true))) { setErlaubt(true); setDateiFehler('') } }
  // Berechtigung für die Sicherungsdatei verfällt je nach Browser beim Beenden der App: beim ersten Tippen automatisch erneut anfragen
  useEffect(() => {
    if (!handle || erlaubt) return
    const f = () => { berechtigt(handle, true).then(ok => { if (ok) { setErlaubt(true); setDateiFehler('') } }) }
    window.addEventListener('click', f, { once: true, capture: true })
    return () => window.removeEventListener('click', f, true)
  }, [handle, erlaubt])
  // Browser bitten, die lokalen Daten nicht von selbst zu löschen
  useEffect(() => { try { navigator.storage?.persist?.() } catch { /* ignore */ } }, [])
  const dateiLoesen = async () => { if (aktivId) await handleSpeichern(aktivId, null); setHandle(null); setErlaubt(false) }
  const upd = (f: (x: Spielstand) => Spielstand) => setS(x => (x ? f(x) : x))
  /** Zu einem Helden wechseln (aktuellen vorher sichern). */
  function wechselZu(id: string | null, vorherSichern = true) {
    if (vorherSichern && sRef.current && aktivRef.current && aktivRef.current !== id) speichereHeld(LS, aktivRef.current, sRef.current)
    const n = id ? ladeHeld(LS, id) : null
    if (id) setzeAktiv(LS, SS, id)
    setAktivId(n ? id : null); setS(n); setEdit(false); setGesichert(id ? gesichertMap.current[id] ?? '' : ''); setZeit('')
    setIndex(ladeIndex(LS))
  }
  /** Neuen Helden aufnehmen (immer als eigener Eintrag) und öffnen. */
  function neuerEintrag(stand: Spielstand, gesichertJson?: string) {
    const id = fuegeHeldHinzu(LS, stand)
    if (gesichertJson) { gesichertMap.current[id] = gesichertJson; merkeKopie(id, gesichertJson) }
    wechselZu(id); setVerwalten(false); setTab('Bogen')
  }

  // Online-Sicherung (eigener Code je Held)
  const sich = useOnlineSicherung(s, upd, zugang)
  const [sichOffen, setSichOffen] = useState(false)
  const [startCode, setStartCode] = useState(''), [startMeldung, setStartMeldung] = useState('')
  /** Held aus der Online-Sicherung als neuen Eintrag aufnehmen; ist er (gleicher Code) schon vorhanden, wird dieser geöffnet. */
  function ladeAlsNeuen(stand: Spielstand, online: string) {
    const n = normalisieren(stand), c = n.sicherung?.code
    const vorhanden = c ? index.helden.find(h => ladeHeld(LS, h.id)?.sicherung?.code === c) : undefined
    if (vorhanden) { wechselZu(vorhanden.id); setVerwalten(false); return }
    if (c && online) { speichereBasis(c, online); speichereHash(c, pruefsumme(JSON.stringify(n))) }
    neuerEintrag(n, JSON.stringify(n))
  }
  const startLaden = async () => {
    setStartMeldung('Lade …')
    try {
      const c = bereinigeCode(startCode), o = await holeSicherung(zielVon(zugang), c)
      if (!o.daten) throw new Error('Diese Sicherung ist noch leer.')
      ladeAlsNeuen({ ...o.daten, sicherung: { code: c } }, o.geaendert); setStartCode(''); setStartMeldung('')
    } catch (e) { setStartMeldung(e instanceof Error ? e.message : String(e)) }
  }

  // Excel-Bogen bei vorhandenen Helden: erst fragen, ob aktualisiert oder neu angelegt wird
  const [excel, setExcel] = useState<{ stand: Spielstand; hinweise: string[]; ziel: string } | null>(null)
  const excelZiel = useRef<string | null>(null)
  const [vorUpdate, setVorUpdate] = useState<{ id: string; stand: Spielstand } | null>(null)
  const waehleDatei = (ziel: string | null = null) => { excelZiel.current = ziel; file.current?.click() }
  function excelNeu(r: { stand: Spielstand; hinweise: string[] }) { neuerEintrag(r.stand, JSON.stringify(r.stand)); setHinweise(r.hinweise); setExcel(null); setVorUpdate(null) }
  function excelAktualisieren(id: string, stand: Spielstand, h: string[]) {
    if (sRef.current && aktivRef.current) speichereHeld(LS, aktivRef.current, sRef.current)
    const vorher = ladeHeld(LS, id)
    speichereHeld(LS, id, stand); wechselZu(id, false)
    setVorUpdate(vorher && { id, stand: vorher }); setHinweise(h); setExcel(null); setVerwalten(false); setTab('Bogen'); window.scrollTo({ top: 0 })
  }
  // Suche: Sprung zur Fundstelle (der Schlüssel setzt Filter im Reiter zurück)
  const [sprung, setSprung] = useState<{ n: number; t: Treffer } | null>(null)
  const springe = (t: Treffer) => { setVerwalten(false); setTab(t.tab as Tab); setSprung(x => ({ n: (x?.n ?? 0) + 1, t })) }
  useEffect(() => { if (sprung) zeige(sprung.t) }, [sprung])
  const laden_ = async (f?: File) => {
    if (!f) return
    try {
      let j: unknown
      if (/\.xls[xm]$/i.test(f.name)) {
        const r = ausHeldenblatt(new Uint8Array(await f.arrayBuffer()))
        if (!s || !index.helden.length) excelNeu(r)
        else {
          if (aktivId) speichereHeld(LS, aktivId, s)
          const gleich = index.helden.filter(h => h.name.trim().toLowerCase() === r.stand.held.name.trim().toLowerCase())
          setExcel({ ...r, ziel: excelZiel.current ?? (gleich.find(h => h.id === aktivId) ?? gleich[0])?.id ?? aktivId ?? index.helden[0].id }); setVerwalten(false); window.scrollTo({ top: 0 })
        }
      } else if (istKorrekturen(j = JSON.parse(await f.text()))) { await korrekturenSpeichern(j); setKorr(j); setTab('Regeln'); setVerwalten(false)
      } else if (istRegeldaten(j)) { await regelnSpeichern(j); setRegeln(j); setTab('Regeln'); setVerwalten(false)
      } else { const n = normalisieren(j); neuerEintrag(n, JSON.stringify(n)); setHinweise([]) }
      setFehler('')
    } catch (e) { setFehler(e instanceof Error ? e.message : String(e)) }
    excelZiel.current = null
    if (file.current) file.current.value = ''
  }
  const input = <input ref={file} type="file" accept=".xlsx,.xlsm,application/json" hidden onChange={e => laden_(e.target.files?.[0])} />

  const sichProblem = ['konflikt', 'neuer', 'fehler'].includes(sich.z.status)
  const kopieFehlt = ungesichert && sich.z.status !== 'ok'

  if (!s) return (
    <main className="start">
      <div className="card">
        <h2>DSA 4.1 Heldenbogen</h2>
        <p>Digitaler Heldenbogen für DSA 4.1: Steigern mit AP-Kosten, Kampfwerte, Proben-Würfler.</p>
        <p className="mut">Alle Daten bleiben in deinem Browser. Es wird nichts hochgeladen, außer du richtest eine Online-Sicherung oder eine Gruppe ein.</p>
        <div className="row">
          <button className="on" onClick={() => file.current?.click()}>Excel-Heldenblatt laden (.xlsx)</button>
          <button onClick={() => { neuerEintrag(neuerHeld()); setEdit(true); if (sollAutomatischStarten(LS, true)) setTour({ neu: true }) }}>Neuen Helden anlegen</button>
        </div>
        <div className="row"><input placeholder="Online-Sicherungscode" value={startCode} onChange={e => setStartCode(e.target.value)} style={{ width: 240 }} />
          <button disabled={startCode.trim().length < 8} onClick={startLaden}>Held aus Online-Sicherung laden</button>{startMeldung && <span className={startMeldung === 'Lade …' ? 'mut' : 'bad'}>{startMeldung}</span>}</div>
        <p className="mut">Das Excel-Heldenblatt ist das von heldenblatt.ch (Version 3.9x). Auch Tool-Exporte (.json) lassen sich laden.</p>
        {input}
        {fehler && <p className="bad">{fehler}</p>}
      </div>
      <Designwahl />
    </main>
  )
  return (
    <>
      <header>
        {index.helden.length > 1
          ? <Sel value={aktivId ?? ''} onChange={e => wechselZu(e.target.value)} title="Held wechseln" style={{ fontWeight: 700, color: 'var(--acc)', maxWidth: 220 }}>{index.helden.map(h => <option key={h.id} value={h.id}>{h.name}</option>)}</Sel>
          : <h1>{s.held.name}</h1>}
        <span style={{ flex: 1 }} />
        <span className="ap" title="Freie Abenteuerpunkte">AP frei <b>{s.apFrei}</b></span>
        <SucheFeld s={s} regeln={regelnAlle} onSprung={springe} />
        <button className="menue-knopf" aria-expanded={menue} onClick={() => setMenue(m => !m)}>☰ Menü</button>
        <div className={'kopf-menue' + (menue || tour ? ' offen' : '')} onClick={() => setMenue(false)}>
        <button data-tour="helden" className={verwalten ? 'on' : ''} onClick={() => setVerwalten(v => !v)} title="Helden verwalten und hinzufügen">Helden ({index.helden.length})</button>
                <button data-tour="bearbeiten" className={edit ? 'on' : ''} onClick={() => setEdit(e => !e)}>{edit ? 'Bearbeiten: an' : 'Bearbeiten'}</button>
        <button onClick={() => { herunterladen(s); markiere(json) }}>Export</button>
        <button onClick={() => { setVerwalten(false); setTour({ neu: false }) }} title="Geführte Tour durch den Heldenbogen">Tour</button>
        </div>
        {input}
        <nav data-tour="tabs" ref={navRef} aria-label="Bereiche">{TABS.map(t => <button key={t} className={t === tab ? 'on' : ''} aria-current={t === tab ? 'page' : undefined} onClick={() => { setTab(t); window.scrollTo({ top: 0 }) }}>{t}</button>)}</nav>
      </header>
      {tour && <Tour schritte={schritteFuer(tour.neu, erkenneUmgebung())} onTab={setTab} onEnde={tourEnde} nichtMehrVorgabe={tourAus(LS)} />}
      <main>
        {verwalten && <HeldenTab helden={index.helden} aktiv={aktivId} st={LS}
          onOeffnen={id => { wechselZu(id); setVerwalten(false) }}
          onDuplizieren={id => { const n = dupliziereHeld(LS, id); if (n) { wechselZu(n); setVerwalten(false) } }}
          onLoeschen={id => { handleSpeichern(id, null); LS.removeItem(KEY_KOPIE + id); const i = loescheHeld(LS, id); if (id === aktivId) wechselZu(i.aktiv ?? null, false); else setIndex(i) }}
          onExcel={() => waehleDatei()} onExcelFuer={waehleDatei} onLaden={() => waehleDatei()} onNeu={() => { neuerEintrag(neuerHeld()); setEdit(true); if (sollAutomatischStarten(LS, true)) setTour({ neu: true }) }} onSchliessen={() => setVerwalten(false)} />}
        {neueVersion && <div className="card row"><b>Neue Version verfügbar.</b><button className="on" onClick={() => location.reload()}>Jetzt neu laden</button><span className="mut">Dein Held bleibt gespeichert.</span></div>}
        {fehler && <p className="bad">{fehler}</p>}
        {excel && <ExcelWahl key={excel.stand.held.name + excel.ziel} neu={excel.stand} hinweise={excel.hinweise} helden={index.helden} ziel={excel.ziel} st={LS} onNeu={() => excelNeu(excel)} onAktualisieren={excelAktualisieren} onAbbrechen={() => setExcel(null)} />}
        {vorUpdate && vorUpdate.id === aktivId && <div className="card row hinweis"><b>Aus Excel aktualisiert.</b><span style={{ flex: 1 }} /><button onClick={() => { speichereHeld(LS, vorUpdate.id, vorUpdate.stand); wechselZu(vorUpdate.id, false); setVorUpdate(null); setHinweise([]) }}>Rückgängig</button><button onClick={() => setVorUpdate(null)}>Behalten</button></div>}
        {hinweise.length > 0 && (
          <div className="card"><h2>Hinweise zum Import</h2>
            <ul>{hinweise.map(h => <li key={h}>{h}</li>)}</ul>
            <button onClick={() => setHinweise([])}>Ausblenden</button></div>)}
        {(!schmal || tab === 'Bogen' || sichProblem) && <div data-tour="sicherung" className="card row sicherung">
          <b className="ok">✓ Gespeichert</b>
          <span className={kopieFehlt ? '' : 'mut'}>{kopieFehlt ? 'Ohne aktuelle Sicherungskopie' : `Sicherungskopie aktuell${zeit ? ` (${zeit})` : ''}`}{dateiSicherungMoeglich() && handle && (erlaubt ? ` · Datei „${handle.name}“: automatisch` : ' · Datei-Sicherung pausiert: ein Tippen verbindet sie wieder')}</span>
          <span style={{ flex: 1 }} />
          <button className={sichOffen || sich.z.status === 'konflikt' || sich.z.status === 'neuer' ? 'on' : ''} onClick={() => setSichOffen(o => !o)} title="Online-Sicherung dieses Helden">☁ {s.sicherung ? ({ aus: 'Online', wartet: 'Online: folgt', laeuft: 'Online: sichere …', ok: 'Online ✓', fehler: 'Online: Fehler', konflikt: 'Online: Konflikt', neuer: 'Online: neuer Stand' } as Record<string, string>)[sich.z.status] : 'Online-Sicherung'}</button>
          {dateiSicherungMoeglich() ? (
            handle ? (erlaubt ? <button onClick={dateiLoesen}>Datei-Sicherung beenden</button> : <button className="on" onClick={dateiErlauben}>Sicherungsdatei „{handle.name}“ wieder verbinden</button>)
              : <button onClick={dateiVerbinden}>In Datei sichern …</button>
          ) : null}
        </div>}
        {dateiFehler && <p className="bad">{dateiFehler}</p>}
        {((sichOffen && (!schmal || tab === 'Bogen')) || sich.z.status === 'konflikt' || sich.z.status === 'neuer') && <SicherungKarte s={s} hook={sich} zugang={zugang} ladeAlsNeuen={ladeAlsNeuen} schliessen={() => setSichOffen(false)} />}
        {edit && <div className="card row hinweis"><b>Bearbeiten-Modus</b><span>Werte frei eintragen, ohne AP-Kosten.</span><span style={{ flex: 1 }} /><button onClick={() => setEdit(false)}>Fertig</button></div>}
        <InfoFenster s={s} regeln={regelnAlle} laden={() => regelnAktualisieren(false)} status={regelnStatus}>
        <Fragment key={`${aktivId}:${sprung?.n ?? 0}`}>
        {tab === 'Bogen' && <Bogen s={s} setS={upd} edit={edit} regeln={regelnAlle} />}
        {tab === 'Talente' && <Talente s={s} setS={upd} edit={edit} />}
        {tab === 'Zauber' && <Zauber s={s} setS={upd} edit={edit} regeln={regelnAlle} />}
        {tab === 'Kampf' && <Kampf s={s} setS={upd} edit={edit} />}
        {tab === 'Steigern' && <Steigern start={sprung?.t.tab === 'Steigern' && sprung.t.regel ? sprung.t.name : ''} s={s} setS={upd} edit={edit} regeln={regelnAlle} />}
        {tab === 'Begleiter' && <BegleiterTab s={s} setS={upd} edit={edit} />}
        {tab === 'Würfler' && <Wuerfler s={s} />}
        {tab === 'Regeln' && <Regeln suche={sprung?.t.regel && sprung.t.tab === 'Regeln' ? sprung.t.name : ''} regeln={regeln} korr={korr} setKorr={async k => { await korrekturenSpeichern(k); setKorr(k) }} status={regelnStatus} laden={() => regelnAktualisieren(false)} entfernen={async () => { await regelnSpeichern(null); setRegeln(null) }} ausDatei={async r => { await regelnSpeichern(r); setRegeln(r) }} heldName={s?.held.name ?? null} gruppe={gruppe} setGruppe={setGruppe} zugang={zugang} setZugang={z => { speichereZugang(z); setZugang(z) }} gEintraege={gEintraege} gSync={gSync} regelnAlle={regelnAlle} />}
        </Fragment></InfoFenster>
        <Designwahl />
      </main>
      <div role="status" aria-live="polite">{toast && <div className="toast"><span>{toast.text}</span>
        {kannZurueck(s, toast.id) && <button onClick={() => { const id = toast.id; upd(x => zuruecknehmenId(x, id)); setToast(null) }}>Rückgängig</button>}
        <button aria-label="Hinweis schließen" onClick={() => setToast(null)}>×</button></div>}</div>
    </>
  )
}
