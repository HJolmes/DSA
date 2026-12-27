import type { P } from './props'
import { patch } from './props'
import { Karte, useKlapp } from './Klapp'

/** Objektrituale und Liturgien, nur wenn der Held welche hat. */
export default function Goettlich({ s, setS, edit }: P) {
  const h = s.held, kl = useKlapp(), rit = h.rituale ?? [], lit = h.liturgien ?? []
  const weg = (name: string, f: () => void) => { if (confirm(`„${name}“ entfernen?`)) f() }
  return <>
    {!!rit.length && <Karte titel="Objektrituale" info={rit.length}>{rit.map(r => <span className="pill" key={r}>{r}{edit && <button aria-label={`${r} entfernen`} onClick={() => weg(r, () => patch(setS, { rituale: rit.filter(x => x !== r) }))}>×</button>}</span>)}</Karte>}
    {!!lit.length && <Karte titel="Liturgien" info={lit.length}>
      <table className="karten"><thead><tr><th>Liturgie</th><th>Grad</th><th>Ziel</th><th>Ritualdauer</th><th>Wirkung</th><th>Reichweite</th><th>Seite</th>{edit && <th />}</tr></thead><tbody>
        {lit.map(l => <tr key={l.name} {...kl.zeile(l.name)}><td className="titel">{kl.titel(l.name, l.name)}</td><td className="kern" data-l="Grad">{l.grad || '–'}</td><td data-l="Ziel">{l.ziel}</td><td data-l="Ritualdauer">{l.dauer}</td><td data-l="Wirkung">{l.wirkung}</td><td data-l="Reichweite">{l.reichweite}</td><td className="mut" data-l="Seite">{l.seite}</td>
          {edit && <td className="akt unten"><button className="weg" aria-label={`${l.name} entfernen`} onClick={() => weg(l.name, () => patch(setS, { liturgien: lit.filter(x => x !== l) }))}>×</button></td>}</tr>)}
      </tbody></table></Karte>}
  </>
}
