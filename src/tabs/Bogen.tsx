import { useState } from 'react'
import { ATTRS, ATTR_NAMES, type Held } from '../lib/types'
import { abgeleitet, abgeleitetStd, basis, mitVollemZustand, setzeEigenschaft, eigenschaftMax, schrittKosten, EIGENSCHAFT_SKT } from '../lib/calc'
import Zustand from './Zustand'
import { Hilfe, Karte, useKlapp, useSchmal } from './Klapp'
import { HeldAnp } from './Anp'
import Boni from './Boni'
import Weiteres from './Weiteres'
import SfKauf from './SfKauf'
import { Name, Titel } from './Info'
import { steigereEins, zuruecknehmenLetzte } from '../lib/steigerung'
import { patch, type P } from './props'

const PERSON: [keyof Held, string][] = [['rasse', 'Rasse'], ['kultur', 'Kultur'], ['profession', 'Profession'], ['geschlecht', 'Geschlecht'],
  ['tsatag', 'Alter (Tsatag)'], ['groesse', 'Größe'], ['gewicht', 'Gewicht'], ['haar', 'Haare'], ['augen', 'Augen'], ['spieler', 'Spieler']]
/** Nur anzeigen, wenn ausgefüllt (oder beim Bearbeiten). */
const PERSON_MEHR: [keyof Held, string][] = [['aussehen', 'Aussehen'], ['stand', 'Stand'], ['titel', 'Titel'], ['herkunft', 'Familie/Herkunft']]

const LEER = <p className="mut">Noch nichts eingetragen. Oben „Bearbeiten“ einschalten.</p>

export default function Bogen({ s, setS, edit, regeln }: P) {
  const h = s.held, a = abgeleitet(h), std = abgeleitetStd(h), kl = useKlapp(), schmal = useSchmal()
  const [neuSf, setNeuSf] = useState(''), [neuSpr, setNeuSpr] = useState('')
  const setMod = (k: string, v: number) =>
    setS(x => { const alt = x.held.abgeleitet[k]; return mitVollemZustand(x, { ...x.held, abgeleitet: { ...x.held.abgeleitet, [k]: { bogen: typeof alt === 'object' ? alt.bogen : 0, mod: v } } }) })
  const modOf = (k: string) => { if (k === 'Wundschwelle') return std.Wundschwelle - basis(h).Wundschwelle; const v = h.abgeleitet[k]; return typeof v === 'object' ? v.mod : 0 }
  return (
    <div className="grid">
      <div className="spalte">
      <div className="card" data-tour="zustand"><h2>Zustand</h2><Zustand s={s} setS={setS} /></div>
      <Boni s={s} setS={setS} />
      <Karte titel="Abgeleitete Werte" info={`MR ${a.MR} · INI ${a.INI}`} zu>
        <table><tbody>
          {([['LeP', 'LeP', 'LeP'], ['AuP', 'AuP', 'AuP'], ['AsP', 'AsP', 'AsP'], ['MR', 'MR', 'MR'], ['INI-Basis', 'INI', 'INI'],
            ['AT-Basis', 'ATB', 'AT'], ['PA-Basis', 'PAB', 'PA'], ['FK-Basis', 'FKB', 'FK'], ['Wundschwelle', 'Wundschwelle', 'Wundschwelle']] as const)
            .map(([l, v, k]) => <tr key={l}><td>{l}</td><td className="n big"><HeldAnp s={s} setS={setS} edit={edit} k={'D:' + v} name={l} std={std[v]} /></td>
              {edit && <td className="n mut">Mod <input type="number" value={modOf(k)} onChange={e => setMod(k, Number(e.target.value))} /></td>}</tr>)}
          {(edit || !!h.karmaenergie) && <tr><td>KaP</td><td className="n big">{h.karmaenergie ?? 0}</td>{edit && <td className="n mut">Max <input type="number" aria-label="Karmaenergie" value={h.karmaenergie ?? 0} onChange={e => patch(setS, { karmaenergie: Math.max(0, Number(e.target.value)) })} /></td>}</tr>}
          {(edit || !!h.geschwindigkeit) && <tr><td>Geschwindigkeit</td><td className="n big"><HeldAnp s={s} setS={setS} edit={edit} k="D:GS" name="Geschwindigkeit" std={h.geschwindigkeit ?? 0} /></td>{edit && <td className="n mut">Wert <input type="number" aria-label="Geschwindigkeit" value={h.geschwindigkeit ?? 0} onChange={e => patch(setS, { geschwindigkeit: Number(e.target.value) })} /></td>}</tr>}
        </tbody></table>
        <Hilfe>Basis aus Eigenschaften + Modifikator (Rasse, Kultur, Profession, Vorteile, Zukauf).</Hilfe></Karte>
      <Karte titel="Sprachen & Schriften" info={h.sprachen.length} zu>
        {!h.sprachen.length && !edit && LEER}<table><tbody>{h.sprachen.map(x => <tr key={x.name}><td>{x.name}</td>
          <td className="n">{edit ? <input type="number" value={x.taw} onChange={e => patch(setS, { sprachen: h.sprachen.map(y => y.name === x.name ? { ...y, taw: Number(e.target.value) } : y) })} /> : <>{x.taw}{x.komp ? ` / ${x.komp}` : ''}</>}</td>
          {edit && <td><button onClick={() => patch(setS, { sprachen: h.sprachen.filter(y => y.name !== x.name) })}>×</button></td>}</tr>)}</tbody></table>
        {edit && <div className="row"><input value={neuSpr} onChange={e => setNeuSpr(e.target.value)} placeholder="Sprache/Schrift" />
          <button disabled={!neuSpr.trim() || h.sprachen.some(x => x.name === neuSpr.trim())} onClick={() => { patch(setS, { sprachen: [...h.sprachen, { name: neuSpr.trim(), komp: null, taw: 0 }] }); setNeuSpr('') }}>+</button></div>}</Karte>
      </div>
      <div className="spalte">
      <div className="card" data-tour="eigenschaften"><h2>Eigenschaften</h2>
        <table className={schmal ? 'karten' : undefined}><thead><tr><th>Eigenschaft</th><th className="n">Wert</th><th className="n" title="Startwert nach der Generierung">Gen.</th><th className="n">Mod</th><th className="n">Max</th>{!edit && <><th className="n">AP</th><th /></>}</tr></thead><tbody>
          {ATTRS.map(k => { const e = h.eigenschaften[k]; const max = eigenschaftMax(e), kost = schrittKosten(EIGENSCHAFT_SKT, e.aktuell + 1); return (
            <tr key={k} {...kl.zeile(k)}><td className="titel"><Titel kl={kl} k={k} art="eigenschaft" name={k}>{`${ATTR_NAMES[k]} (${k})`}</Titel></td>
              <td className="n big kern">{edit ? <input type="number" aria-label={ATTR_NAMES[k]} value={e.aktuell} onChange={ev => { const v = Number(ev.target.value); setS(x => setzeEigenschaft(x, k, v)) }} /> : null}<HeldAnp s={s} setS={setS} edit={edit} nurKnopf k={'E:' + k} name={ATTR_NAMES[k]} std={e.aktuell} /></td>
              {(['gen', 'mod'] as const).map(f => <td key={f} className="n mut" data-l={f === 'gen' ? 'Gen.' : 'Mod'}>{edit ? <input type="number" aria-label={`${ATTR_NAMES[k]} ${f === 'gen' ? 'Startwert' : 'Modifikator'}`} value={e[f]} onChange={ev => { const v = Number(ev.target.value); setS(x => ({ ...x, held: { ...x.held, eigenschaften: { ...x.held.eigenschaften, [k]: { ...x.held.eigenschaften[k], [f]: v } } } })) }} /> : f === 'mod' && e.mod >= 0 ? `+${e.mod}` : e[f]}</td>)}
              <td className="n mut" data-l="Max">{max}</td>{!edit && <><td className="n nurpc">{kost}</td>
              <td className="akt unten"><button aria-label={`${ATTR_NAMES[k]} steigern`} title={e.aktuell >= max ? 'Maximum erreicht' : kost > s.apFrei ? `Zu wenig AP (${kost} nötig)` : `Für ${kost} AP steigern`} disabled={e.aktuell >= max || kost > s.apFrei} onClick={() => setS(x => steigereEins(x, 'eigenschaft', k) ?? x)}>+1<span className="nurm"> steigern · {kost} AP</span></button></td></>}</tr>) })}
        </tbody></table>
        <Hilfe>{edit ? 'Bei einem neuen Helden zieht „Gen.“ (Startwert) mit dem Wert mit. ' : `AP frei: ${s.apFrei}. Spalte H. `}Maximum = 1,5 × (Gen. + Mod), aufgerundet.{edit && ' „±“ setzt einen Bonus oder festen Wert: Bei Eigenschaften wirkt er auf Proben und TP/KK, nicht auf LeP, AT-Basis usw.; die haben eigene ±.'}</Hilfe>{!!s.log.length && <button disabled={!s.log.length} onClick={() => setS(zuruecknehmenLetzte)}>↶ Letzte Steigerung zurück</button>}</div>
      <Karte titel="Sonderfertigkeiten" info={h.sf.length} zu>
        {!h.sf.length && !edit && LEER}{h.sf.map(v => <span className="pill" key={v}><Name art="sf" name={v} />{edit && <button onClick={() => patch(setS, { sf: h.sf.filter(x => x !== v) })}>×</button>}</span>)}
        {(() => {
          const gl = (a: string, b: string) => { const x = a.toLowerCase(), y = b.toLowerCase(); return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ') }
          const PFLICHT = ['Konzentrationsstärke', 'Astrale Meditation']
          const zeilen = h.sf.map(n => ({ n, k: regeln?.sfKorrekturen?.find(x => gl(x.name, n)) })).filter(x => x.k || PFLICHT.some(p => gl(p, x.n)))
          return zeilen.length ? <div style={{ marginTop: 8 }}><b>Wirkung (nur Buchwerte)</b>{zeilen.map(({ n, k }) => <p key={n}><b>{n}:</b> {k ? <>{k.wirkung}{k.quelle && <small className="mut"> ({k.quelle})</small>}</> : <span className="bad">Buchwerte fehlen. Bitte die Buchseite zu dieser SF schicken. Bis dahin zeigt Antippen des Namens oben nur eine Zusammenfassung aus der Vault.</span>}</p>)}</div> : null
        })()}
        <details style={{ marginTop: 8 }}><summary>SF kaufen</summary><SfKauf s={s} setS={setS} regeln={regeln} /></details>
        {edit && <div className="row"><input value={neuSf} onChange={e => setNeuSf(e.target.value)} placeholder="SF hinzufügen" />
          <button disabled={!neuSf.trim() || h.sf.includes(neuSf.trim())} onClick={() => { patch(setS, { sf: [...h.sf, neuSf.trim()] }); setNeuSf('') }}>+</button></div>}</Karte>
      <Karte titel="Vorteile" info={h.vorteile.length} zu>
        {edit ? <textarea rows={3} style={{ width: '100%' }} value={h.vorteile.join(', ')} onChange={e => patch(setS, { vorteile: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} />
          : h.vorteile.length ? h.vorteile.map(v => <span className="pill" key={v}><Name art="teil" name={v} /></span>) : LEER}</Karte>
      <Karte titel="Nachteile" info={h.nachteileText ? '' : '–'} zu>
        {edit ? <textarea rows={3} style={{ width: '100%' }} value={h.nachteileText} onChange={e => patch(setS, { nachteileText: e.target.value })} /> : h.nachteileText ? <p>{h.nachteileText.split(/,(?![^(]*\))/).map((v, i) => <span key={i}>{i > 0 && ', '}<Name art="teil" name={v.trim()} /></span>)}</p> : LEER}</Karte>
      </div>
      <div className="spalte">
      <Karte titel="Person" info={[h.rasse, h.profession].filter(Boolean).join(' · ')} zu>
        <table><tbody>
          {edit && <tr><td className="mut">Name</td><td><input value={h.name} onChange={e => patch(setS, { name: e.target.value })} /></td></tr>}
          {[...PERSON, ...PERSON_MEHR.filter(([k]) => edit || h[k])].map(([k, l]) => <tr key={k}><td className="mut">{l}</td>
            <td>{edit ? <input value={String(h[k] ?? '')} onChange={e => patch(setS, { [k]: e.target.value } as Partial<Held>)} /> : String(h[k] ?? '') || <span className="mut">–</span>}</td></tr>)}
          <tr><td className="mut">Sozialstatus</td><td>{edit ? <input type="number" value={h.sozialstatus} onChange={e => patch(setS, { sozialstatus: Number(e.target.value) })} /> : h.sozialstatus}</td></tr>
        </tbody></table></Karte>
      <Karte titel="Besitz & Rüstung" info={`${h.geld.D} D · RS ${h.ruestung.rs}`} zu>
        {edit ? <div className="row">{(['D', 'S', 'H', 'K'] as const).map(k => <label key={k}>{k} <input type="number" value={h.geld[k]} onChange={e => patch(setS, { geld: { ...h.geld, [k]: Number(e.target.value) } })} /></label>)}</div>
          : <p>{h.geld.D} D, {h.geld.S} S, {h.geld.H} H, {h.geld.K} K</p>}
        {edit ? <textarea rows={3} style={{ width: '100%' }} value={h.ausruestung.join(', ')} onChange={e => patch(setS, { ausruestung: e.target.value.split(',').map(x => x.trim()).filter(Boolean) })} />
          : h.ausruestung.length ? <p>{h.ausruestung.join(', ')}</p> : LEER}
        {edit ? <div className="row">
          <input value={h.ruestung.name} onChange={e => patch(setS, { ruestung: { ...h.ruestung, name: e.target.value } })} />
          {(['rs', 'be', 'gewoehnung'] as const).map(k => <label key={k}>{k === 'gewoehnung' ? 'Gewöhnung' : k.toUpperCase()} <input type="number" value={h.ruestung[k]} onChange={e => patch(setS, { ruestung: { ...h.ruestung, [k]: Number(e.target.value) } })} /></label>)}</div>
          : <p className="mut">Rüstung: {h.ruestung.name} (RS {h.ruestung.rs}, BE {h.ruestung.be})</p>}</Karte>
      <Weiteres s={s} setS={setS} edit={edit} />
      </div>
    </div>
  )
}
