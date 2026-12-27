import { useEffect, useRef, useState } from 'react'
import { VON_HAND } from '../lib/boni'
import type { Anpassung } from '../lib/types'
import { mitAnp, mitVollemZustand } from '../lib/calc'
import type { P } from './props'

const vz = (n: number) => (n > 0 ? '+' : '') + String(n).replace('-', '−')
export const anpText = (a: Anpassung) => [a.fest !== undefined && `fester Wert ${a.fest}`, a.bonus && `${a.bonus > 0 ? 'Bonus' : 'Malus'} ${vz(a.bonus)}`, a.grund].filter(Boolean).join(' · ')
/** Wer einen Bonus aus dem Excel-Bogen ändert, macht ihn zum eigenen (bleibt beim Aktualisieren erhalten). */
const eigen = (a?: Anpassung): Anpassung => (a?.grund === VON_HAND ? { ...a, grund: undefined } : { ...a })
/** Leere Anpassungen nicht speichern. */
export const saeubern = (a: Anpassung): Anpassung | undefined => a.fest === undefined && !a.bonus ? (a.grund ? a : undefined) : a

/** Wert mit Standard aus der Berechnung. Im Bearbeiten-Modus öffnet Antippen Bonus/Malus, festen Wert und Grund; ✱ = angepasst. `nurKnopf`: neben einem Eingabefeld nur „±“ zeigen, `abzug`: nachträglich abziehen (Wunden). */
export default function Anp({ name, std, a, setze, edit, nurKnopf, abzug = 0 }: { name: string; std: number; a?: Anpassung; setze: (a: Anpassung | undefined) => void; edit?: boolean; nurKnopf?: boolean; abzug?: number }) {
  const [auf, setAuf] = useState(false), dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (auf) dlg.current?.showModal() }, [auf])
  const wert = mitAnp(a, std) - abzug, stern = a && (a.fest !== undefined || !!a.bonus) ? <sup className="stern" title={`Standard ${std - abzug} · ${anpText(a)}`}>✱</sup> : null
  if (!edit) return <>{name.endsWith('TP-Bonus') ? vz(wert) : wert}{stern}</>
  const zahl = (s: string) => s === '' || !Number.isFinite(Number(s)) ? undefined : Math.trunc(Number(s))
  return <span onClick={e => e.stopPropagation()}>
    <button className="anp" aria-label={`${name}: Bonus oder festen Wert setzen`} title="Bonus oder festen Wert setzen" onClick={() => setAuf(true)}>{nurKnopf ? '±' : <>{wert} ±</>}{stern}</button>
    {auf && <dialog ref={dlg} className="anp-dialog" onClose={() => { setAuf(false); setze(a && saeubern({ ...a, grund: a.fest === undefined && !a.bonus ? undefined : a.grund?.trim() || undefined })) }}>
      <h2>{name}</h2><p>Standard: <b>{std}</b></p>
      <label>Bonus / Malus <input type="number" autoFocus defaultValue={a?.bonus || ''} placeholder="0" onChange={e => setze({ ...eigen(a), bonus: zahl(e.target.value) })} /></label>
      <label>Fester Wert statt Standard <input type="number" defaultValue={a?.fest ?? ''} placeholder={String(std)} onChange={e => setze({ ...eigen(a), fest: zahl(e.target.value) })} /></label>
      <label>Grund <input defaultValue={a?.grund ?? ''} placeholder="z. B. Segen, Bonus vom Spielleiter" onChange={e => setze({ ...a, grund: e.target.value })} /></label>
      <p>Ergebnis: <b className="big">{wert}</b>{abzug ? <span className="mut"> (−{abzug} durch Wunden)</span> : null}</p>
      <div className="row"><button onClick={() => { setze(undefined); setAuf(false) }}>Auf Standard zurücksetzen</button><button className="on" onClick={() => dlg.current?.close()}>Fertig</button></div>
    </dialog>}</span>
}

/** Anpassung unter einem Schlüssel am Helden (E: Eigenschaft, D: abgeleitet, T: Talent, Z: Zauber, R: Rüstung/INI). */
export function HeldAnp({ s, setS, edit, k, name, std, nurKnopf, abzug }: P & { k: string; name: string; std: number; nurKnopf?: boolean; abzug?: number }) {
  return <Anp name={name} std={std} a={s.held.anpassungen?.[k]} edit={edit} nurKnopf={nurKnopf} abzug={abzug} setze={a => setzeAnp(setS, k, a)} />
}
export const setzeAnp = (setS: P['setS'], k: string, a: Anpassung | undefined) => setS(x => {
  const n = { ...x.held.anpassungen }
  if (a) n[k] = a; else delete n[k]
  return mitVollemZustand(x, { ...x.held, anpassungen: n })
})
