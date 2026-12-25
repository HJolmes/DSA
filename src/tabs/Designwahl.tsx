import { useState } from 'react'
import { DESIGNS, ladeDesign, speichereDesign, type Design } from '../lib/design'

/** Umschalter am Seitenende; gilt für den ganzen Browser. */
export default function Designwahl() {
  const [d, setD] = useState(ladeDesign)
  return <div className="row designwahl" role="group" aria-label="Design wählen"><span>Design:</span>
    {(Object.keys(DESIGNS) as Design[]).map(k => <button key={k} className={k === d ? 'on' : ''} aria-pressed={k === d} onClick={() => { setD(k); speichereDesign(k) }}>{DESIGNS[k]}</button>)}</div>
}
