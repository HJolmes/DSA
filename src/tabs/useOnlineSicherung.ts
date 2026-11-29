import { useEffect, useRef, useState } from 'react'
import type { Spielstand } from '../lib/types'
import { erzeugeCode, type Zugang } from '../lib/teilen'
import { holeSicherung, ladeBasis, ladeHash, legeSicherungAn, pruefsumme, sendeSicherung, speichereBasis, speichereHash, wartezeit, zielVon, type Online } from '../lib/sicherung'
import { normalisieren } from '../lib/storage'

export type SStatus = 'aus' | 'wartet' | 'laeuft' | 'ok' | 'fehler' | 'konflikt' | 'neuer'
export interface SZustand { status: SStatus; text: string; zeit: string; online?: Online }

/** Automatische Online-Sicherung des aktiven Helden: 30 s nach der letzten Änderung, höchstens alle 3 Minuten; beim Verlassen der Seite sofort. */
export function useOnlineSicherung(s: Spielstand | null, upd: (f: (x: Spielstand) => Spielstand) => void, zugang: Zugang | null) {
  const code = s?.sicherung?.code
  const json = s ? JSON.stringify(s) : ''
  const [z, setZ] = useState<SZustand>({ status: code ? 'wartet' : 'aus', text: '', zeit: '' })
  const frisch = useRef(''), sRef = useRef(s), zugRef = useRef(zugang), laeuft = useRef(false), letzter = useRef(0), gesendet = useRef('')
  sRef.current = s; zugRef.current = zugang
  const jetzt = () => new Date().toLocaleTimeString('de-DE')

  async function hochladen(erzwingen = false) {
    const cur = sRef.current, c = cur?.sicherung?.code
    if (!cur || !c || laeuft.current) return
    laeuft.current = true; setZ(x => ({ ...x, status: 'laeuft', text: '' }))
    try {
      const j = JSON.stringify(cur)
      const r = await sendeSicherung(zielVon(zugRef.current, cur.held.spieler), c, cur, ladeBasis(c), erzwingen)
      if (r.ok) { speichereBasis(c, r.geaendert); speichereHash(c, pruefsumme(j)); gesendet.current = j; letzter.current = Date.now(); setZ({ status: 'ok', text: '', zeit: jetzt() }) }
      else if ('konflikt' in r) setZ({ status: 'konflikt', text: `Auf einem anderen Gerät wurde der Held zwischenzeitlich geändert (von ${r.konflikt.von}).`, zeit: '', online: { ...r.konflikt, admin: false, verlauf: [] } })
      else setZ({ status: 'fehler', text: r.fehler, zeit: '' })
    } catch { setZ({ status: 'fehler', text: 'Keine Verbindung. Es wird später erneut versucht; der Browser-Speicher ist unberührt.', zeit: '' }) }
    finally { laeuft.current = false }
  }
  const hRef = useRef(hochladen); hRef.current = hochladen

  // Held mit Code geöffnet: Stand der Online-Sicherung prüfen
  async function pruefe() {
    const cur = sRef.current, c = cur?.sicherung?.code
    if (!cur || !c || laeuft.current) return
    try {
      const o = await holeSicherung(zielVon(zugRef.current, cur.held.spieler), c)
      const lokalGeaendert = pruefsumme(JSON.stringify(cur)) !== ladeHash(c)
      if (o.geaendert && o.geaendert !== ladeBasis(c)) {
        if (!lokalGeaendert) { gesendet.current = JSON.stringify(cur); setZ({ status: 'neuer', text: `Neuere Online-Sicherung von ${o.von} (${new Date(o.geaendert).toLocaleString('de-DE')}).`, zeit: '', online: o }) }
        else setZ({ status: 'konflikt', text: `Auf einem anderen Gerät wurde der Held geändert (von ${o.von}), und hier gibt es ebenfalls Änderungen.`, zeit: '', online: o })
      } else if (!lokalGeaendert) { gesendet.current = JSON.stringify(cur); setZ(x => (x.status === 'ok' || x.status === 'wartet' ? { status: 'ok', text: '', zeit: x.zeit || (o.geaendert ? new Date(o.geaendert).toLocaleTimeString('de-DE') : '') } : x)) }
    } catch { /* offline: nichts tun */ }
  }
  useEffect(() => {
    if (code && code === frisch.current) { frisch.current = ''; setZ({ status: 'ok', text: '', zeit: jetzt() }); return } // gerade eingerichtet: Stand ist schon online
    letzter.current = 0; gesendet.current = ''; setZ({ status: code ? 'wartet' : 'aus', text: '', zeit: '' }); if (code) pruefe() }, [code]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!code || z.status === 'konflikt' || z.status === 'neuer') return
    if (json === gesendet.current || pruefsumme(json) === ladeHash(code)) return
    const t = setTimeout(() => hRef.current(), wartezeit(letzter.current, Date.now()))
    return () => clearTimeout(t)
  }, [json, code, z.status])
  useEffect(() => {
    if (!code) return
    const f = () => {
      if (document.visibilityState === 'hidden') { const j = JSON.stringify(sRef.current); if (j !== gesendet.current && pruefsumme(j) !== ladeHash(code) && Date.now() - letzter.current > 20_000) hRef.current() }
      else pruefe()
    }
    document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f)
  }, [code]) // eslint-disable-line react-hooks/exhaustive-deps

  return {
    z: z.status === 'ok' && code && json !== gesendet.current ? { ...z, status: 'wartet' as SStatus } : z, jetzt: () => hochladen(),
    erzwingen: () => hochladen(true),
    /** Neuen Code erzeugen, Sicherung anlegen und sofort hochladen. */
    async einrichten(): Promise<string> {
      const cur = sRef.current; if (!cur) throw new Error('Kein Held')
      const c = erzeugeCode(), ziel = zielVon(zugRef.current, cur.held.spieler)
      await legeSicherungAn(ziel, c)
      const neu: Spielstand = { ...cur, sicherung: { code: c } }
      const r = await sendeSicherung(ziel, c, neu, '')
      if (!r.ok) throw new Error('fehler' in r ? r.fehler : 'Konflikt')
      speichereBasis(c, r.geaendert); speichereHash(c, pruefsumme(JSON.stringify(neu))); gesendet.current = JSON.stringify(neu); letzter.current = Date.now()
      frisch.current = c
      upd(x => ({ ...x, sicherung: { code: c } }))
      return c
    },
    /** Stand der Online-Sicherung übernehmen (überschreibt den lokalen Stand dieses Helden). */
    onlineLaden() {
      const o = z.online, c = code; if (!o?.daten || !c) return
      const n = normalisieren({ ...o.daten, sicherung: { code: c } })
      speichereBasis(c, o.geaendert); speichereHash(c, pruefsumme(JSON.stringify(n))); gesendet.current = JSON.stringify(n)
      upd(() => n); setZ({ status: 'ok', text: '', zeit: jetzt() })
    },
    beenden() { upd(x => { const { sicherung: _s, ...rest } = x; return rest }); setZ({ status: 'aus', text: '', zeit: '' }) },
  }
}
