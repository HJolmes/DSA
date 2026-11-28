import { useState } from 'react'
import { maxWert, schrittKosten, probe as wuerfle, type ProbeErgebnis } from '../lib/calc'
import { steigere } from '../lib/steigern'
import { ProbeBox } from './Talente'
import { ATTRS, type Attr, type Zauber as Z } from '../lib/types'
import { SKT_COLS } from '../lib/skt'
import { patch, type P } from './props'

export default function Zauber({ s, setS, edit }: P) {
  const h = s.held
  const [erg, setErg] = useState<{ t: string; r: ProbeErgebnis } | null>(null)
  const [mr, setMr] = useState(0)
  const [neu, setNeu] = useState<{ name: string; p: Attr[]; skt: Z['skt']; zfw: number }>({ name: '', p: ['KL', 'IN', 'FF'], skt: 'C', zfw: 0 })
  return (
    <>
      {erg && <ProbeBox r={erg.r} titel={erg.t} />}
      <div className="card"><h2>Zauber</h2>
        <div className="row mut"><span>AP frei: <b>{s.apFrei}</b></span>
          <label>Zusatz (z. B. +MR bzw. Erschwernis) <input type="number" value={mr} onChange={e => setMr(Number(e.target.value))} /></label></div>
        <table><thead><tr><th>Zauber</th><th>Probe</th><th>Merkmal</th><th>Kosten</th><th>Dauer</th><th>SKT</th><th className="n">ZfW</th><th className="n">Max</th><th className="n">AP</th><th /></tr></thead><tbody>
          {h.zauber.map(z => {
            const max = maxWert(h, z.probe), kost = schrittKosten(z.skt, z.zfw + 1)
            return (
              <tr key={z.name}>
                <td>{z.name}{z.haus && <span className="pill">Haus</span>}</td>
                <td className="mut">{z.probe.join('/')}<br /><small>{z.probeWerte}</small></td>
                <td className="mut">{z.merkmal}</td><td className="mut">{z.kosten}</td><td className="mut">{z.dauer}</td>
                <td>{z.skt}</td><td className="n big">{edit ? <input type="number" value={z.zfw} onChange={e => patch(setS, { zauber: h.zauber.map(y => y.name === z.name ? { ...y, zfw: Number(e.target.value) } : y) })} /> : z.zfw}</td><td className="n mut">{max}</td><td className="n">{kost}</td>
                <td>{edit && <button onClick={() => patch(setS, { zauber: h.zauber.filter(y => y.name !== z.name) })}>×</button>}<button disabled={z.zfw >= max || kost > s.apFrei} onClick={() => setS(x => steigere(x, 'zauber', z.name, z.skt) ?? x)}>+1</button>{' '}
                  <button onClick={() => setErg({ t: z.name, r: wuerfle(z.probe.map(a => h.eigenschaften[a as keyof typeof h.eigenschaften]?.aktuell ?? 10), z.zfw, mr) })}>🎲</button></td>
              </tr>)
          })}
        </tbody></table>
        <p className="mut">Hauszauber und Steigerungsspalten aus dem Bogen. Proben mit Eigenschaft „Eign“ bzw. +MR: bitte Zusatzfeld nutzen.</p>
      </div>
      {edit && <div className="card"><h2>Zauber hinzufügen</h2>
        <div className="row">
          <input placeholder="Name" value={neu.name} onChange={e => setNeu({ ...neu, name: e.target.value })} />
          {[0, 1, 2].map(i => <select key={i} value={neu.p[i]} onChange={e => setNeu({ ...neu, p: neu.p.map((x, j) => (j === i ? (e.target.value as Attr) : x)) })}>{ATTRS.map(a => <option key={a}>{a}</option>)}</select>)}
          <select value={neu.skt} onChange={e => setNeu({ ...neu, skt: e.target.value as Z['skt'] })}>{SKT_COLS.map(c => <option key={c}>{c}</option>)}</select>
          <label>ZfW <input type="number" value={neu.zfw} onChange={e => setNeu({ ...neu, zfw: Number(e.target.value) })} /></label>
          <button disabled={!neu.name.trim()} onClick={() => { patch(setS, { zauber: [...h.zauber, { name: neu.name.trim(), zfw: neu.zfw, skt: neu.skt, haus: false, merkmal: '', probe: neu.p }] }); setNeu({ ...neu, name: '', zfw: 0 }) }}>+</button>
        </div></div>}
    </>
  )
}
