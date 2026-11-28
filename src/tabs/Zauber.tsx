import { useState } from 'react'
import { maxWert, schrittKosten, probe as wuerfle, type ProbeErgebnis } from '../lib/calc'
import { steigere } from '../lib/steigern'
import { ProbeBox } from './Talente'
import type { P } from './props'

export default function Zauber({ s, setS }: P) {
  const h = s.held
  const [erg, setErg] = useState<{ t: string; r: ProbeErgebnis } | null>(null)
  const [mr, setMr] = useState(0)
  return (
    <>
      {erg && <ProbeBox r={erg.r} titel={erg.t} />}
      <div className="card"><h2>Zauber</h2>
        <div className="row mut"><span>AP frei: <b>{s.apFrei}</b></span>
          <label>Zusatz (z. B. +MR bzw. Erschwernis) <input type="number" value={mr} onChange={e => setMr(Number(e.target.value))} /></label></div>
        <table><thead><tr><th>Zauber</th><th>Probe</th><th>Merkmal</th><th>Kosten</th><th>Dauer</th><th>SKT</th><th className="n">ZfW</th><th className="n">Max</th><th className="n">AP</th><th /></tr></thead><tbody>
          {h.zauber.map(z => {
            const max = maxWert(h, z.probe), kost = schrittKosten(s, z.skt, z.zfw + 1)
            return (
              <tr key={z.name}>
                <td>{z.name}{z.haus && <span className="pill">Haus</span>}</td>
                <td className="mut">{z.probe.join('/')}<br /><small>{z.probeWerte}</small></td>
                <td className="mut">{z.merkmal}</td><td className="mut">{z.kosten}</td><td className="mut">{z.dauer}</td>
                <td>{z.skt}</td><td className="n big">{z.zfw}</td><td className="n mut">{max}</td><td className="n">{kost}</td>
                <td><button disabled={z.zfw >= max || kost > s.apFrei} onClick={() => setS(x => steigere(x, 'zauber', z.name, z.skt) ?? x)}>+1</button>{' '}
                  <button onClick={() => setErg({ t: z.name, r: wuerfle(z.probe.map(a => h.eigenschaften[a as keyof typeof h.eigenschaften]?.aktuell ?? 10), z.zfw, mr) })}>🎲</button></td>
              </tr>)
          })}
        </tbody></table>
        <p className="mut">Hauszauber und Steigerungsspalten aus dem Bogen. Proben mit Eigenschaft „Eign“ bzw. +MR: bitte Zusatzfeld nutzen.</p>
      </div>
    </>
  )
}
