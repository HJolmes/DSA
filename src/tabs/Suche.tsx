import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Spielstand } from '../lib/types'
import type { Regeldaten } from '../lib/regeln'
import { norm, sammle, sammleRegeln, suche, type Treffer } from '../lib/suche'

const MAX = 60
/** Fundstelle im sichtbaren Reiter aufklappen, ins Bild holen und kurz markieren. */
export function zeige(t: Treffer, versuch = 0) {
  const nochmal = () => { if (versuch < 8) setTimeout(() => zeige(t, versuch + 1), 60) }
  const main = document.querySelector('main'); if (!main) return
  const karte = [...main.querySelectorAll<HTMLElement>('.card')].find(c => norm(c.querySelector('h2')?.textContent ?? '').includes(norm(t.karte)))
  if (!karte) return nochmal()
  const kopf = karte.querySelector<HTMLButtonElement>('h2>button[aria-expanded=false]')
  if (kopf) { kopf.click(); return nochmal() }
  const a = norm(t.anker), text = (e: Element) => norm([e.textContent, ...[...e.querySelectorAll('input')].map(i => i.value)].join(' '))
  const ziel = [...karte.querySelectorAll<HTMLElement>('tr,.pill,li,p,label,.zustand-wert,div')].filter(e => !e.querySelector('table') && text(e).includes(a)).sort((x, y) => text(x).length - text(y).length)[0]
  if (!ziel) {
    const mehr = [...karte.querySelectorAll('button')].find(b => /^Alle \d+ .* zeigen$/.test(b.textContent ?? ''))
    if (mehr) { mehr.click(); return nochmal() }
  }
  const e = ziel?.closest<HTMLElement>('tr') ?? ziel ?? karte
  e.querySelector<HTMLButtonElement>('.klapp[aria-expanded=false]')?.click()
  e.scrollIntoView({ block: 'center' })
  e.dataset.fund = ''; setTimeout(() => { delete e.dataset.fund }, 2600) // kein Klassenname: den überschreibt React beim Aufklappen
}

export default function Suche({ s, regeln, onSprung }: { s: Spielstand; regeln: Regeldaten | null; onSprung: (t: Treffer) => void }) {
  const [auf, setAuf] = useState(false), [q, setQ] = useState(''), dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (auf) dlg.current?.showModal() }, [auf])
  const liste = useMemo(() => (auf ? [...sammle(s), ...sammleRegeln(s, regeln)] : []), [auf, s, regeln])
  const treffer = useMemo(() => suche(liste, q), [liste, q])
  const hin = (t: Treffer) => { dlg.current?.close(); onSprung(t) }
  return <>
    <button className="suchknopf" aria-label="Alles durchsuchen" onClick={() => setAuf(true)}>🔍<span className="lang"> Alles durchsuchen …</span><span className="kurz"> Suche</span></button>
    {auf && createPortal(<dialog ref={dlg} className="anp-dialog suchdialog" aria-label="Alles durchsuchen" onClose={() => setAuf(false)} onClick={e => { if (e.target === dlg.current) dlg.current?.close() }}>
      <form className="row" onSubmit={e => { e.preventDefault(); if (treffer[0]) hin(treffer[0]) }}>
        <input type="search" autoFocus aria-label="Suchbegriff" placeholder="Talent, Zauber, Wert, Gegenstand …" value={q} onChange={e => setQ(e.target.value)} onFocus={e => e.target.select()} />
        <button type="button" onClick={() => dlg.current?.close()}>Schließen</button></form>
      <div className="suchliste" role="status">
        {!q.trim() ? <p className="mut">Durchsucht den ganzen Helden{regeln ? ' und die Regeldaten' : ''}. Antippen springt zur Stelle.</p> : !treffer.length && <p className="mut">Nichts gefunden für „{q.trim()}“.</p>}
        {treffer.slice(0, MAX).map((t, i) => <button key={i} className="treffer" onClick={() => hin(t)}><span><b>{t.name}</b><small>{t.tab === t.karte ? t.tab : `${t.tab} › ${t.karte}`}{t.mehr && ` · ${t.mehr}`}</small></span>{t.wert && <strong>{t.wert}</strong>}</button>)}
        {treffer.length > MAX && <p className="mut">{treffer.length - MAX} weitere Treffer: Suche genauer eingeben.</p>}</div>
    </dialog>, document.body)}
  </>
}
