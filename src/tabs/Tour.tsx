import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { erkenneGeraet, hinweisFuer, type TourSchritt, type TourTab } from '../lib/tour'

export type TourEnde = 'fertig' | 'ueberspringen'
interface Props { schritte: TourSchritt[]; onTab: (t: TourTab) => void; onEnde: (art: TourEnde, nichtMehrAutomatisch: boolean) => void; nichtMehrVorgabe?: boolean }
interface Rahmen { top: number; left: number; width: number; height: number }

/** Geführte Tour: hebt Bereiche hervor, Weiter/Zurück, Überspringen jederzeit (auch Esc), am Ende „Fertig“. */
export default function Tour({ schritte, onTab, onEnde, nichtMehrVorgabe = false }: Props) {
  const [i, setI] = useState(0)
  const [rahmen, setRahmen] = useState<Rahmen | null>(null)
  const [nichtMehr, setNichtMehr] = useState(nichtMehrVorgabe)
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null)
  const karte = useRef<HTMLDivElement>(null)
  const weiter = useRef<HTMLButtonElement>(null)
  const sch = schritte[i], letzter = i === schritte.length - 1
  const hinweis = typeof navigator !== 'undefined' ? hinweisFuer(sch.id, erkenneGeraet(navigator.userAgent, navigator.maxTouchPoints)) : null
  const eng = typeof window !== 'undefined' && window.innerWidth < 640

  const messen = () => {
    const el = sch.anker ? document.querySelector<HTMLElement>(`[data-tour="${sch.anker}"]`) : null
    if (!el) { setRahmen(null); return }
    const r = el.getBoundingClientRect()
    // sehr hohe Bereiche (Tabellen): nur den oberen Teil hervorheben, damit die Karte daneben Platz hat
    const maxH = Math.round(window.innerHeight * (eng ? 0.4 : 0.38))
    setRahmen(r.width || r.height ? { top: r.top, left: r.left, width: r.width, height: Math.min(r.height, maxH) } : null)
  }
  // Schritt aktivieren: Reiter wechseln, Element suchen und in Sicht bringen
  useEffect(() => {
    if (sch.tab) onTab(sch.tab)
    const t = setTimeout(() => {
      const el = sch.anker ? document.querySelector<HTMLElement>(`[data-tour="${sch.anker}"]`) : null
      if (el) {
        el.scrollIntoView({ block: eng ? 'start' : 'center' })
        // die feste Kopfleiste (mehrzeilig auf dem Handy) darf den hervorgehobenen Bereich nicht verdecken
        const kopf = document.querySelector('header')?.getBoundingClientRect().height ?? 0
        const top = el.getBoundingClientRect().top
        if (top < kopf + 8) window.scrollBy(0, top - kopf - 8)
      }
      messen()
      weiter.current?.focus()
    }, 80)
    return () => clearTimeout(t)
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = () => messen()
    window.addEventListener('resize', f); window.addEventListener('scroll', f, true)
    return () => { window.removeEventListener('resize', f); window.removeEventListener('scroll', f, true) }
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps
  // Karte neben dem hervorgehobenen Bereich platzieren (unten, sonst oben, sonst mittig)
  useLayoutEffect(() => {
    const c = karte.current; if (!c) return
    const vw = window.innerWidth, vh = window.innerHeight, cw = c.offsetWidth, ch = c.offsetHeight
    if (eng || !rahmen) { setPos(null); return }
    const links = Math.max(8, Math.min(rahmen.left, vw - cw - 8))
    if (rahmen.top + rahmen.height + 12 + ch < vh) setPos({ top: rahmen.top + rahmen.height + 12, left: links })
    else if (rahmen.top - 12 - ch > 0) setPos({ top: rahmen.top - 12 - ch, left: links })
    else setPos(null)
  }, [rahmen, i, eng])
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onEnde('ueberspringen', nichtMehr) }
      else if (e.key === 'ArrowRight') { e.preventDefault(); letzter ? onEnde('fertig', nichtMehr) : setI(x => x + 1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setI(x => Math.max(0, x - 1)) }
    }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  }, [letzter, nichtMehr, onEnde])

  const mittig = !pos
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label="Tour durch den Heldenbogen">
      <div className="tour-sperre" />
      {rahmen ? <div className="tour-loch" style={{ top: rahmen.top - 6, left: rahmen.left - 6, width: rahmen.width + 12, height: rahmen.height + 12 }} /> : <div className="tour-dunkel" />}
      <div ref={karte} className={'tour-karte' + (mittig ? (eng ? ' tour-unten' : ' tour-mitte') : '')} style={pos ? { top: pos.top, left: pos.left } : undefined}>
        <div className="mut"><small>Schritt {i + 1} von {schritte.length}</small></div>
        <h3>{sch.titel}</h3>
        <p>{sch.text}</p>
        {hinweis && <p className="tour-hinweis"><b>Für dein Gerät:</b> {hinweis}</p>}
        <label className="mut"><small><input type="checkbox" checked={nichtMehr} onChange={e => setNichtMehr(e.target.checked)} /> Bei neuen Helden nicht mehr automatisch zeigen</small></label>
        <div className="row" style={{ marginTop: 8 }}>
          {!letzter && <button onClick={() => onEnde('ueberspringen', nichtMehr)}>Überspringen</button>}
          <span style={{ flex: 1 }} />
          <button disabled={i === 0} onClick={() => setI(x => Math.max(0, x - 1))}>Zurück</button>
          {letzter ? <button ref={weiter} className="on" onClick={() => onEnde('fertig', nichtMehr)}>Fertig</button>
            : <button ref={weiter} className="on" onClick={() => setI(x => x + 1)}>Weiter</button>}
        </div>
      </div>
    </div>
  )
}
