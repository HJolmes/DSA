import { useState } from 'react'
import type { SktCol, Spielstand } from '../lib/types'
import { gleicherZauber, type Regeldaten } from '../lib/regeln'
import { STANDARD_KAMPFTALENTE, STANDARD_TALENTE } from '../lib/standard'
import { type PostenArt, aktivierungsKosten, aktiviereKampftalent, aktiviereTalent, effektiveSpalte, istBegabt, istUnfaehig, kampfAktivierung } from '../lib/steigerung'
import { lerneZauber, spalteLinks } from '../lib/steigern'
import { schrittKosten } from '../lib/calc'
import { norm } from '../lib/suche'
import { Name } from './Info'
import type { P } from './props'

const talente = (s: Spielstand, q: string) => STANDARD_TALENTE.filter(t => !s.held.talente.some(x => x.name === t.name) && norm(t.name).includes(q))
const kampf = (s: Spielstand, q: string) => STANDARD_KAMPFTALENTE.filter(t => !s.held.kampftalente.some(x => x.name === t.name) && norm(t.name).includes(q))
const zauber = (s: Spielstand, r: Regeldaten | null | undefined, q: string) => q.length < 2 ? [] : (r?.zauber ?? []).filter(z => z.probe.length === 3 && norm(z.name + ' ' + (z.alternativ ?? '')).includes(q) && !s.held.zauber.some(y => gleicherZauber(y.name, z)))
export const neuTreffer = (s: Spielstand, r: Regeldaten | null | undefined, q: string) => talente(s, q).length + kampf(s, q).length + zauber(s, r, q).length

/** Talente, Kampftalente und Zauber, die der Held noch nicht hat. */
export default function NeuLernen({ s, setS, regeln, sq }: Pick<P, 's' | 'setS' | 'regeln'> & { sq: string }) {
  const [haus, setHaus] = useState(false), [mk, setMk] = useState(false)
  const z = zauber(s, regeln, sq)
  const zeile = (typ: PostenArt, name: string, art: string, k: { kosten: number; spalte: SktCol } | null, tun: (x: Spielstand) => Spielstand | null) => k &&
    <div className="sfzeile" key={art + name}><span><b><Name art={typ} name={name} /></b> <small className="mut">{art} · Spalte {k.spalte}</small></span><span className="n">{k.kosten} AP</span>
      <button aria-label={`${name} lernen`} disabled={k.kosten > s.apFrei} title={k.kosten > s.apFrei ? 'Zu wenig AP' : ''} onClick={() => setS(x => tun(x) ?? x)}>Lernen</button></div>
  return <div className="card"><h2>Neu lernen</h2>
    <p className="mut">Der Preis ist die Aktivierung, danach steht der Wert auf 0 und lässt sich normal steigern.</p>
    {talente(s, sq).map(t => zeile('talent', t.name, `${t.group} · ${t.probe.join('/')}`, aktivierungsKosten(s, t.name), x => aktiviereTalent(x, t.name)))}
    {kampf(s, sq).map(t => zeile('kampf', t.name, 'Kampftalent', kampfAktivierung(s, t.name), x => aktiviereKampftalent(x, t.name)))}
    {z.length > 0 && <div className="row" style={{ marginTop: 8 }}><b>Zauber</b><label><input type="checkbox" checked={haus} onChange={e => setHaus(e.target.checked)} /> Hauszauber (−1 Spalte)</label>
      <label><input type="checkbox" checked={mk} onChange={e => setMk(e.target.checked)} /> Merkmalskenntnis (−1 Spalte)</label></div>}
    {z.slice(0, 40).map(x => {
      const col = spalteLinks(x.komplexitaet as SktCol, (haus ? 1 : 0) + (mk ? 1 : 0)), fake = { name: x.name, merkmal: x.merkmale.join(', '), zfw: 0, skt: col, haus, probe: x.probe }
      const e = effektiveSpalte(col, { begabt: istBegabt(s.held, 'zauber', fake), unfaehig: istUnfaehig(s.held, 'zauber', fake), se: false, methode: 'normal', von: 0 })
      return zeile('zauber', x.name, `Zauber · ${x.probe.join('/')}`, { kosten: schrittKosten(e.spalte, 0), spalte: e.spalte }, st => lerneZauber(st, x, col, haus))
    })}
    {sq.length < 2 && <p className="mut">{regeln ? 'Zauber: Namen oben ins Suchfeld eingeben.' : 'Neue Zauber: zuerst unter „Regeln“ die Regeldaten laden.'}</p>}
  </div>
}
