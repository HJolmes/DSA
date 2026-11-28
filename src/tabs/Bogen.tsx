import { ATTRS, ATTR_NAMES } from '../lib/types'
import { abgeleitet } from '../lib/calc'
import type { P } from './props'

export default function Bogen({ s, setS }: P) {
  const h = s.held, a = abgeleitet(h)
  const set = (k: 'lep' | 'aup' | 'asp' | 'wunden', d: number) =>
    setS(x => ({ ...x, status: { ...x.status, [k]: Math.max(0, x.status[k] + d) } }))
  const bar = (label: string, k: 'lep' | 'aup' | 'asp', max: number) => (
    <tr><td>{label}</td>
      <td className="n big">{s.status[k]}</td><td className="mut">/ {max}</td>
      <td><button onClick={() => set(k, -1)}>−1</button> <button onClick={() => set(k, +1)}>+1</button>{' '}
        <button onClick={() => setS(x => ({ ...x, status: { ...x.status, [k]: max } }))}>voll</button></td></tr>)
  return (
    <div className="grid">
      <div className="card"><h2>Person</h2>
        <table><tbody>
          {([['Rasse', h.rasse], ['Kultur', h.kultur], ['Profession', h.profession], ['Geschlecht', h.geschlecht],
            ['Alter (Tsatag)', h.tsatag], ['Größe', h.groesse], ['Gewicht', h.gewicht], ['Haare', h.haar],
            ['Augen', h.augen], ['Sozialstatus', String(h.sozialstatus)], ['Spieler', h.spieler]] as const)
            .map(([k, v]) => <tr key={k}><td className="mut">{k}</td><td>{v}</td></tr>)}
        </tbody></table></div>
      <div className="card"><h2>Eigenschaften</h2>
        <table><thead><tr><th>Eigenschaft</th><th className="n">Wert</th><th className="n">Gen.</th><th className="n">Mod</th></tr></thead><tbody>
          {ATTRS.map(k => { const e = h.eigenschaften[k]; return (
            <tr key={k}><td>{ATTR_NAMES[k]} ({k})</td><td className="n big">{e.aktuell}</td>
              <td className="n mut">{e.gen}</td><td className="n mut">{e.mod >= 0 ? '+' : ''}{e.mod}</td></tr>) })}
        </tbody></table></div>
      <div className="card"><h2>Zustand</h2>
        <table><tbody>
          {bar('Lebensenergie', 'lep', a.LeP)}{bar('Ausdauer', 'aup', a.AuP)}{bar('Astralenergie', 'asp', a.AsP)}
          <tr><td>Wunden</td><td className="n big">{s.status.wunden}</td><td />
            <td><button onClick={() => set('wunden', -1)}>−1</button> <button onClick={() => set('wunden', +1)}>+1</button></td></tr>
        </tbody></table>
        <p className="mut">Je Wunde AT, PA, GE, INI −2; GS −1. Wundschwelle {a.Wundschwelle}.</p></div>
      <div className="card"><h2>Abgeleitete Werte</h2>
        <table><tbody>
          {([['LeP', a.LeP], ['AuP', a.AuP], ['AsP', a.AsP], ['MR', a.MR], ['INI-Basis', a.INI],
            ['AT-Basis', a.ATB], ['PA-Basis', a.PAB], ['FK-Basis', a.FKB]] as const)
            .map(([k, v]) => <tr key={k}><td>{k}</td><td className="n big">{v}</td></tr>)}
        </tbody></table>
        <p className="mut">Basis aus Eigenschaften + Modifikator aus dem Bogen (Rasse, Kultur, Profession, Vorteile).</p></div>
      <div className="card"><h2>Vorteile</h2>{h.vorteile.map(v => <span className="pill" key={v}>{v}</span>)}
        <p className="mut">Der Bogen kürzt den letzten Eintrag ab (Begabung für Merkmal …). Bitte prüfen.</p></div>
      <div className="card"><h2>Nachteile</h2><p>{h.nachteileText}</p></div>
      <div className="card"><h2>Sonderfertigkeiten</h2>{h.sf.map(v => <span className="pill" key={v}>{v}</span>)}
        <p className="mut">Aus dem Bogen erkannt. Bitte auf Vollständigkeit prüfen.</p></div>
      <div className="card"><h2>Sprachen & Schriften</h2>
        <table><tbody>{h.sprachen.map(x => <tr key={x.name}><td>{x.name}</td><td className="n">{x.taw}{x.komp ? ` / ${x.komp}` : ''}</td></tr>)}</tbody></table></div>
      <div className="card"><h2>Besitz</h2>
        <p>{h.geld.D} D, {h.geld.S} S, {h.geld.H} H, {h.geld.K} K</p>
        <p>{h.ausruestung.join(', ')}</p></div>
    </div>
  )
}
