import type { Begleiter, Held, VWert, Vertrauter } from '../lib/types'
import {
  BEGLEITER_ARTEN, V_ANHEBEN, V_NAMEN, V_WERTE, V_ZUKAUF, anhebungKosten, anhebungSumme, artMax, artVon, begleiterNeu, begleiterZeile, bindungKosten, endwert,
  festeWerte, istMachtvoll, leererVertrauter, pruefe, ritualGratis, ritualKosten, ritualVon, ritualkenntnis, startwert, vertrautenAp, vertrautenGp, zukaufKosten,
} from '../lib/begleiter'
import { BEGLEITER_SPALTEN, VERTRAUTENARTEN, VERTRAUTEN_RITUALE } from '../lib/begleiterdaten'
import { patch, type P } from './props'
import Sel from './Sel'

const zahl = (v: string) => { const n = Math.trunc(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0 }
const setze = (o: Partial<Record<VWert, number>>, w: VWert, n: number) => { const r = { ...o }; if (n) r[w] = n; else delete r[w]; return r }

export default function BegleiterTab({ s, setS }: P) {
  const edit = true // eigener Bogen, berührt keine Helden-AP: kein Bearbeiten-Modus nötig
  const h: Held = s.held
  const v = h.vertrauter
  const art = artVon(v?.art)
  const upd = (p: Partial<Vertrauter>) => patch(setS, { vertrauter: { ...(v ?? leererVertrauter()), ...p } })
  const ap = v ? vertrautenAp(h, v) : null
  const fehler = v ? pruefe(v) : null
  const fest = v ? festeWerte(v) : null
  const begleiter = h.begleiter ?? []
  const setBegleiter = (l: Begleiter[]) => patch(setS, { begleiter: l })
  const macht = istMachtvoll(h)

  return (
    <>
      <div className="card" data-tour="begleiter"><h2>Vertrautentier</h2>
        <p className="mut">Für Hexen, Geoden, Schamanen u. Ä. Werte, Kosten und Fehlermeldungen wie im Excel-Heldenblatt. Bitte mit dem Buch abgleichen.</p>
        {!v && <button disabled={!edit} onClick={() => upd({ macht })}>Vertrautentier anlegen</button>}
        {v && <>
          <div className="row">
            <label>Art <Sel value={v.art} disabled={!edit} onChange={e => upd({ art: e.target.value, unterart: '' })}>
              <option value="">– keine –</option>{VERTRAUTENARTEN.map(a => <option key={a.name} value={a.name}>{a.name}</option>)}</Sel></label>
            <label>Rasse <Sel value={v.unterart ?? ''} disabled={!edit || !art} onChange={e => upd({ unterart: e.target.value })}>
              <option value="">–</option>
              {art?.unterarten.map(u => <option key={u} value={u}>{u}</option>)}
              {art?.machtvolle.map(u => <option key={u} value={u}>{u} (machtvoll)</option>)}</Sel></label>
            <label>Name <input value={v.name} disabled={!edit} onChange={e => upd({ name: e.target.value })} /></label>
            <label title="Vorteil „Machtvoller Vertrauter“: Anheben über den Höchstwert, Bindung 120 AP (Bär 200)"><input type="checkbox" checked={v.macht} disabled={!edit} onChange={e => upd({ macht: e.target.checked })} /> Machtvoller Vertrauter{macht && !v.macht ? ' (am Helden vermerkt)' : ''}</label>
            <button disabled={!edit} onClick={() => { if (confirm('Vertrautentier samt Werten und Ritualen entfernen?')) patch(setS, { vertrauter: undefined }) }}>Entfernen</button>
          </div>
          {art && <p className="mut">Größe {art.groesse} · GP-Wert Art {art.gp ?? '–'}, gesamt mit Ritualen {vertrautenGp(v)}{art.besonderes ? ` · Besonderes: ${art.besonderes}` : ''}</p>}
        </>}
      </div>

      {v && art && ap && fehler && fest && <>
        <div className="card"><h2>Vertrauten-AP</h2>
          <div className="row">
            <span>Gesamt (¼ der Helden-AP): <b>{ap.gesamt}</b></span>
            <span>Gesteigert: <b>{ap.gesteigert}</b> <small className="mut">(Zukäufe {ap.zukauf}, Rituale {ap.rituale})</small></span>
            <span className={ap.guthaben < 0 ? 'bad' : ''}>Guthaben: <b>{ap.guthaben}</b></span>
          </div>
          <p className="mut">Kosten der Verbindung: <b>{bindungKosten(v)} AP</b> (Grundpreis {v.macht ? (art.name === 'Bär' ? 200 : 120) : art.ap ?? 0}, Anheben {anhebungSumme(v)}); sie zählen nicht zu den Vertrauten-AP.</p>
          {fehler.global.map(m => <p key={m} className="bad">{m}</p>)}
          {ap.guthaben < 0 && <p className="bad">Vertrauten-AP überschritten.</p>}
        </div>

        <div className="card"><h2>Werte</h2>
          <div style={{ overflowX: 'auto' }}>
            <table><thead><tr><th>Wert</th><th className="n">Start</th><th className="n">Max</th><th className="n" title="Steigerung bei Verbindung">Anheben</th><th className="n">AP</th><th className="n" title="mit Vertrauten-AP hinzugekauft">Zukauf</th><th className="n">AP</th><th className="n">Gesamt</th><th>Hinweis</th></tr></thead><tbody>
              {V_WERTE.map(w => {
                const b = startwert(art, w)
                if (b === null) return null
                const max = artMax(art, w)
                const c = v.verbindung[w] ?? 0, g = v.zukauf[w] ?? 0
                return <tr key={w}>
                  <td>{V_NAMEN[w]}</td><td className="n">{b}</td><td className="n">{max ?? ''}</td>
                  <td className="n">{V_ANHEBEN.includes(w) ? <input type="number" min={0} style={{ width: 56 }} value={c || ''} disabled={!edit} onChange={e => upd({ verbindung: setze(v.verbindung, w, zahl(e.target.value)) })} /> : ''}</td>
                  <td className="n">{c ? anhebungKosten(art, w, c) : ''}</td>
                  <td className="n">{V_ZUKAUF.includes(w) ? <input type="number" min={0} style={{ width: 56 }} value={g || ''} disabled={!edit} onChange={e => upd({ zukauf: setze(v.zukauf, w, zahl(e.target.value)) })} /> : ''}</td>
                  <td className="n">{g ? zukaufKosten(v, w) : ''}</td>
                  <td className="n"><b>{endwert(v, w)}</b></td>
                  <td className="bad">{fehler.wert[w] ?? ''}</td>
                </tr>
              })}
              <tr><td>LO</td><td className="n">15</td><td /><td className="n"><input type="number" style={{ width: 56 }} value={v.lo ?? ''} disabled={!edit} title="Änderungen an LO" onChange={e => upd({ lo: Math.trunc(Number(e.target.value)) || undefined })} /></td><td /><td /><td /><td className="n"><b>{fest.LO}</b></td><td className="mut">Änderung an LO eintragen</td></tr>
            </tbody></table>
          </div>
          <p className="mut">Ohne Steigerung: INI {fest.INI ?? '–'} · RS {fest.RS ?? '–'} · TP Biss {fest.TPBiss || '–'}{fest.TPAndere ? ` · TP Andere ${fest.TPAndere}` : ''}. Zukauf kostet Spalte F der Steigerungstabelle (wie im Excel-Blatt; nicht bei AE, AT Andere, Ausweichen).</p>
        </div>

        <div className="card"><h2>Vertrautenmagie</h2>
          <p>Ritualkenntnis: <b>{ritualkenntnis(v)}</b> <label>Zukauf <input type="number" min={0} style={{ width: 56 }} value={v.rkZukauf || ''} disabled={!edit} onChange={e => upd({ rkZukauf: zahl(e.target.value) || undefined })} /></label> <small className="mut">(Excel rechnet dafür keine Kosten)</small></p>
          <div style={{ overflowX: 'auto' }}><table><thead><tr><th title="bei der Generierung vorhanden (kostenlos)">Gen.</th><th title="mit Vertrauten-AP gekauft">Gekauft</th><th>Ritual</th><th>Probe</th><th>Mod.</th><th>Dauer</th><th>Kosten</th><th className="n">AP</th></tr></thead><tbody>
            {VERTRAUTEN_RITUALE.map(r => {
              const auto = ritualGratis({ ...v, gratis: [] }, r.name), gen = auto || !!v.gratis?.includes(r.name), gekauft = v.rituale.includes(r.name)
              return <tr key={r.name}>
                <td><input type="checkbox" checked={gen} disabled={!edit || auto} onChange={e => upd({ gratis: e.target.checked ? [...(v.gratis ?? []), r.name] : (v.gratis ?? []).filter(n => n !== r.name), rituale: v.rituale.filter(n => n !== r.name) })} /></td>
                <td><input type="checkbox" checked={gekauft && !gen} disabled={!edit || gen} onChange={e => upd({ rituale: e.target.checked ? [...v.rituale, r.name] : v.rituale.filter(n => n !== r.name) })} /></td>
                <td>{r.name}{auto ? <small className="mut"> (kostenlos)</small> : ''}</td><td>{r.probe.join('/')}</td><td>{r.mod}</td><td>{r.dauer}</td><td>{r.kosten}</td>
                <td className="n">{gen || gekauft ? ritualKosten(v, r.name) : ritualVon(r.name)?.ap ?? ''}</td></tr>
            })}
          </tbody></table></div>
        </div>
        <div className="card"><h2>Notizen zum Vertrauten</h2>
          <textarea style={{ width: '100%', minHeight: 70 }} value={v.notizen ?? ''} disabled={!edit} onChange={e => upd({ notizen: e.target.value })} />
        </div>
      </>}

      <div className="card"><h2>Tierische Begleiter (Reittiere, Hunde …)</h2>
        <p className="mut">Wie im Excel-Blatt „Ausrüstung“: Art wählen, Werte kommen aus der Tabelle.</p>
        {begleiter.map((b, i) => {
          const z = begleiterZeile(b.art)
          const aendere = (p: Partial<Begleiter>) => setBegleiter(begleiter.map((x, j) => (j === i ? { ...x, ...p } : x)))
          return <div key={i} style={{ marginBottom: 10 }}>
            <div className="row">
              <label>Name <input value={b.name} disabled={!edit} onChange={e => aendere({ name: e.target.value })} /></label>
              <label>Art <Sel value={b.art} disabled={!edit} onChange={e => aendere({ art: e.target.value })}><option value="">– wählen –</option>{BEGLEITER_ARTEN.map(n => <option key={n} value={n}>{n}</option>)}</Sel></label>
              <button disabled={!edit} onClick={() => setBegleiter(begleiter.filter((_, j) => j !== i))}>Entfernen</button>
            </div>
            {z && <div style={{ overflowX: 'auto' }}><table><thead><tr>{BEGLEITER_SPALTEN.slice(1).map(c => <th key={c}>{c}</th>)}</tr></thead><tbody><tr>{z.slice(1).map((x, k) => <td key={k}>{x}</td>)}</tr></tbody></table></div>}
            <input style={{ width: '100%' }} placeholder="Notizen" value={b.notizen ?? ''} disabled={!edit} onChange={e => aendere({ notizen: e.target.value })} />
          </div>
        })}
        <button disabled={!edit} onClick={() => setBegleiter([...begleiter, begleiterNeu()])}>+ Begleiter hinzufügen</button>
      </div>
    </>
  )
}
