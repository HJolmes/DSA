import { useMemo, useState } from 'react'
import { ATTRS, ATTR_NAMES, type Abbaubar, type Attr, type Lernmethode, type SktCol } from '../lib/types'
import { SKT_COLS } from '../lib/skt'
import { STANDARD_TALENTE } from '../lib/standard'
import { abbauKosten, aktivierungsKosten, aktiviereTalent, anwenden, baueAb, kannZurueck, korrigiereKonto, METHODEN, mitIds, plan, postenInfo, setzeSE, tage, traegeSfNach, zuruecknehmenId, zuruecknehmenLetzte, ZUKAUF_NAMEN, type PostenArt, type ZukaufName } from '../lib/steigerung'
import { schlageVor, type Vorschlag, type Ziel } from '../lib/vorschlag'
import { erwartung, modellAusEintrag } from '../lib/schadenmodell'
import { gleicherZauber } from '../lib/regeln'
import { lerneZauber } from '../lib/steigern'
import { abgeleitet, normProbe } from '../lib/calc'
import { patch, type P } from './props'
import { useKlapp } from './Klapp'
import Sel, { norm } from './Sel'
import SfKauf from './SfKauf'
import { Name, Titel } from './Info'
import NeuLernen, { neuTreffer } from './NeuLernen'
import { sfAngebot, hatSf } from '../lib/sfliste'

const key = (a: PostenArt, n: string) => `${a}:${n}`
const WARN = <span className="pill" title="Aus Excel-Blatt/Vault, nicht aus deinem Buch bestätigt">⚠ abgleichen</span>
function herunterladen(name: string, inhalt: string, typ: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([inhalt], { type: typ })); a.download = name; a.click(); URL.revokeObjectURL(a.href)
}

const EXTRA = ['Sonderfertigkeiten', 'Neu lernen']
export default function Steigern({ s, setS, regeln, start = '' }: P & { start?: string }) {
  const h = s.held, kl = useKlapp()
  const [ziele, setZiele] = useState<Record<string, number>>({})
  const [suche, setSuche] = useState(start), [grp, setGrp] = useState('Eigenschaften')
  const [akt, setAkt] = useState(''), [aktSE, setAktSE] = useState(false)
  const [apAdd, setApAdd] = useState(0)
  const [begForm, setBegForm] = useState({ was: 'begabung' as 'begabung' | 'unfaehig', typ: 'talente', name: '' })
  const [nForm, setNForm] = useState<{ art: 'nachteil' | 'schlecht'; name: string; gp: number; wert: number }>({ art: 'schlecht', name: '', gp: 1, wert: 1 })
  const [kForm, setKForm] = useState<{ name: string; art: 'ritual' | 'liturgie'; leit: Attr; taw: number; skt: SktCol }>({ name: '', art: 'ritual', leit: 'KL', taw: 3, skt: 'E' })
  const [selbst, setSelbst] = useState(false)
  // AP-Konto, SF nachtragen
  const [kFrei, setKFrei] = useState<string>(''), [kEing, setKEing] = useState<string>(''), [kGrund, setKGrund] = useState('')
  const [sfName, setSfName] = useState(''), [sfNotiz, setSfNotiz] = useState('')
  // Vorschlag und Vergleich
  const [budget, setBudget] = useState<number | ''>(''), [gew, setGew] = useState<Record<Ziel, number>>({ schaden: 50, asp: 50, vielseitigkeit: 0 }), [evalRs, setEvalRs] = useState(0)
  const [vorschlag, setVorschlag] = useState<Vorschlag | null>(null)
  const vergleich = useMemo(() => {
    if (!regeln) return []
    return h.zauber.flatMap(z => {
      const e = regeln.zauber.find(x => gleicherZauber(z.name, x)); const m = e && modellAusEintrag(e)
      if (!e || !m) return []
      const w = z.probe.map(p => h.eigenschaften[normProbe(p) as Attr]?.aktuell ?? 10)
      if (!m.vergleich) return []
      const asp = abgeleitet(h).AsP
      return [{ z, m, e0: erwartung(m, w, z.zfw, 0, 0, asp), e3: erwartung(m, w, z.zfw, 3, 0, asp), e6: erwartung(m, w, z.zfw, 6, 0, asp) }]
    })
  }, [regeln, h])

  const zeilen = useMemo(() => {
    const z: { art: PostenArt; name: string; titel: string; gruppe: string }[] = []
    ATTRS.forEach(a => z.push({ art: 'eigenschaft', name: a, titel: `${ATTR_NAMES[a]} (${a})`, gruppe: 'Eigenschaften' }))
    ;(['LeP', 'AuP', 'AsP', 'MR'] as ZukaufName[]).forEach(k => { if (postenInfo(s, 'zukauf', k)?.max) z.push({ art: 'zukauf', name: k, titel: ZUKAUF_NAMEN[k], gruppe: 'Zukäufe' }) })
    h.talente.forEach(t => z.push({ art: 'talent', name: t.name, titel: t.name, gruppe: 'Talente' }))
    h.sprachen.forEach(t => z.push({ art: 'sprache', name: t.name, titel: t.name, gruppe: 'Sprachen & Schriften' }))
    h.kampftalente.forEach(t => z.push({ art: 'kampf', name: t.name, titel: t.name, gruppe: 'Kampftalente' }))
    h.zauber.forEach(t => z.push({ art: 'zauber', name: t.name, titel: t.name, gruppe: 'Zauber' }))
    ;(h.kenntnisse ?? []).forEach(t => z.push({ art: 'kenntnis', name: t.name, titel: `${t.name} (${t.art === 'ritual' ? 'Ritualkenntnis' : 'Liturgiekenntnis'})`, gruppe: 'Kenntnisse' }))
    return z
  }, [s, h])

  const geplant = zeilen.map(z => ({ z, p: ziele[key(z.art, z.name)] !== undefined ? plan(s, z.art, z.name, ziele[key(z.art, z.name)]) : null })).filter(x => x.p && !x.p.fehler)
  const summe = geplant.reduce((a, x) => a + x.p!.summe, 0)
  const ze = geplant.reduce((a, x) => a + x.p!.ze, 0)
  const uebernehmen = () => {
    setS(st => geplant.reduce<typeof st>((acc, x) => anwenden(acc, x.z.art, x.z.name, ziele[key(x.z.art, x.z.name)]) ?? acc, st))
    setZiele({})
  }
  const setSkt = (art: PostenArt, name: string, col: SktCol) => {
    if (art === 'talent') patch(setS, { talente: h.talente.map(t => (t.name === name ? { ...t, skt: col } : t)) })
    if (art === 'sprache') patch(setS, { sprachen: h.sprachen.map(t => (t.name === name ? { ...t, skt: col } : t)) })
  }
  const sq = norm(suche.trim())
  // Suche blendet nur Zeilen aus; geplante Ziele bleiben im Plan, auch wenn ihre Zeile gerade nicht sichtbar ist
  const sichtbar = sq ? zeilen.filter(z => norm(z.titel).includes(sq) || norm(z.gruppe).includes(sq)) : grp ? zeilen.filter(z => z.gruppe === grp) : zeilen
  const alleGruppen = [...new Set(zeilen.map(z => z.gruppe))]
  const gruppen = [...new Set(sichtbar.map(z => z.gruppe))]
  const angebot = useMemo(() => sfAngebot(h, regeln), [h, regeln])
  const sfHat = sq ? h.sf.filter(x => norm(x).includes(sq)) : h.sf
  const sfNeu = sq.length >= 2 ? angebot.filter(x => norm(x.name).includes(sq) && !hatSf(h, x.name)).length : 0
  const neu = sq.length >= 2 ? neuTreffer(s, regeln, sq) : 0
  const log = mitIds(s.log).slice().reverse()
  const nl = s.log.length ? s.log.reduce((a, e) => a + e.ap, 0) : 0

  const addBeg = () => {
    const n = begForm.name.trim(); if (!n) return
    const b = h.begabungen ?? { talente: [], gruppen: [], zauber: [], merkmale: [] }
    const u = h.unfaehigkeiten ?? { talente: [], gruppen: [], merkmale: [] }
    if (begForm.was === 'begabung') patch(setS, { begabungen: { ...b, [begForm.typ]: [...(b as unknown as Record<string, string[]>)[begForm.typ], n] } })
    else patch(setS, { unfaehigkeiten: { ...u, [begForm.typ]: [...(u as unknown as Record<string, string[]>)[begForm.typ], n] } })
    setBegForm({ ...begForm, name: '' })
  }
  const delBeg = (was: 'begabungen' | 'unfaehigkeiten', typ: string, n: string) => {
    const o = (h[was] ?? {}) as Record<string, string[]>
    patch(setS, { [was]: { ...o, [typ]: (o[typ] ?? []).filter(x => x !== n) } } as never)
  }
  const nachteile = h.nachteile ?? [], schlechte = h.schlechteEigenschaften ?? []
  const ausText = () => {
    const bekannt = new Set(schlechte.map(x => x.name.toLowerCase()))
    const neu: Abbaubar[] = []
    for (const m of h.nachteileText.matchAll(/([A-ZÄÖÜ][A-Za-zäöüß]+(?: [A-Za-zäöüß]+)?) (\d{1,2})(?!\d| D\b)/g)) {
      if (/schulden|verpflichtung/i.test(m[1]) || bekannt.has(m[1].toLowerCase())) continue
      bekannt.add(m[1].toLowerCase()); neu.push({ name: m[1], wert: Number(m[2]), gp: 0 })
    }
    if (neu.length) patch(setS, { schlechteEigenschaften: [...schlechte, ...neu] })
  }

  return (
    <>
      <div className="card" data-tour="steigern"><h2>Steigern</h2>
        <div className="row">
          <span>AP frei: <b className="big">{s.apFrei}</b></span>
          <label>AP gutschreiben <input type="number" value={apAdd} onChange={e => setApAdd(Number(e.target.value))} /></label>
          <button disabled={!apAdd} onClick={() => { setS(x => ({ ...x, apFrei: x.apFrei + apAdd })); setApAdd(0) }}>+ AP</button>
          <label>Lernmethode <Sel value={s.lernmethode ?? 'normal'} onChange={e => setS(x => ({ ...x, lernmethode: e.target.value as Lernmethode }))}>
            {(Object.keys(METHODEN) as Lernmethode[]).map(m => <option key={m} value={m}>{METHODEN[m]}</option>)}</Sel></label>
          {(s.lernmethode ?? 'normal') !== 'normal' && WARN}
          <button disabled={!s.log.length} onClick={() => setS(zuruecknehmenLetzte)}>↶ Letzte Steigerung zurück</button>
        </div>
        <div className="row werkzeug" style={{ marginTop: 8 }}>
          <input type="search" aria-label="Posten suchen" placeholder="Suchen: Talent, Zauber, Sonderfertigkeit …" value={suche} onChange={e => setSuche(e.target.value)} style={{ flex: 1, minWidth: 200 }} />
          {suche && <button onClick={() => setSuche('')}>✕ Suche löschen</button>}
          {sq && <span className="mut">{sichtbar.length + sfHat.length} vorhanden, {sfNeu + neu} zum Lernen{geplant.some(x => !sichtbar.includes(x.z)) && ' (geplante Ziele außerhalb der Suche zählen weiter)'}</span>}
        </div>
        <div className="chips" role="group" aria-label="Bereich wählen">{[...alleGruppen, ...EXTRA, ''].map(g => <button key={g} className={!sq && grp === g ? 'on' : ''} aria-pressed={!sq && grp === g} onClick={() => { setGrp(g); setSuche('') }}>{g || 'Alle'}</button>)}</div>
        <details><summary className="mut">Regeln und Quellen</summary><p className="mut">Lernmethode gilt für Talente, Sprachen, Kampftalente und Zauber, nicht für Eigenschaften und Zukäufe. Aus dem Excel-Blatt bestätigt: Steigerungstabelle, Zukauf-Spalten (LeP H, AuP E, AsP G, MR H) und Höchstwerte, Aktivierung = Faktor × 5. {WARN} Alles andere (Lehrmeister, Selbststudium, Begabung, Unfähigkeit, SE, Zeitaufwand) stammt aus der Vault: bitte mit deinem Buch abgleichen. Zeit: 1 ZE pro AP (Zauber ½), höchstens {4} ZE pro Tag, nur zur Information.</p></details>
      </div>

      {(sq ? sfHat.length + sfNeu > 0 : grp === 'Sonderfertigkeiten') && <div className="card"><h2>Sonderfertigkeiten</h2>
        {sfHat.length > 0 && <p><b>Schon gelernt:</b> {sfHat.map(x => <span className="pill" key={x}>✓ <Name art="sf" name={x} /></span>)}</p>}
        <SfKauf s={s} setS={setS} regeln={regeln} suche={sq ? suche : undefined} /></div>}
      {(sq ? neu > 0 : grp === 'Neu lernen') && <NeuLernen s={s} setS={setS} regeln={regeln} sq={sq} />}
      {sq && !gruppen.length && !sfHat.length && !sfNeu && !neu && <div className="card mut">Keine Treffer für „{suche}“.</div>}
      {gruppen.map(g => (
        <div className="card" key={g}><h2>{g}{['Eigenschaften', 'Zukäufe'].includes(g) ? '' : <> {WARN}</>}</h2>
          <table className="karten"><thead><tr><th>Wert</th><th className="n">Aktuell</th><th className="n">Max</th><th>Spalte</th><th className="n">+1 kostet</th><th title="Spezielle Erfahrung">SE</th><th className="n">Ziel</th><th className="n">Kosten</th><th className="n">ZE</th><th /></tr></thead><tbody>
            {sichtbar.filter(z => z.gruppe === g).map(z => {
              const info = postenInfo(s, z.art, z.name)!
              const n1 = plan(s, z.art, z.name, info.wert + 1)
              const k = key(z.art, z.name), ziel = ziele[k]
              const pl = ziel !== undefined ? plan(s, z.art, z.name, ziel) : null
              const sp = n1.schritte[0]
              const sePost = (['talent', 'zauber', 'kampf', 'sprache'] as PostenArt[]).includes(z.art)
              return (
                <tr key={k} {...kl.zeile(k)}>
                  <td className="titel"><Titel kl={kl} k={k} art={z.art} name={z.name}>{z.titel}</Titel>{info.begabt && <span className="pill" title="Begabung: eine Spalte billiger, Maximum +5">Begabung</span>}{info.unfaehig && <span className="pill" title="Unfähigkeit: eine Spalte teurer">Unfähigkeit</span>}</td>
                  <td className="n big kern">{info.wert}</td>
                  <td className="n mut" data-l="Max" title={info.maxHinweis}>{info.max ?? '–'}</td>
                  <td data-l="Spalte">{info.basis ? <span title={sp?.teile?.join(' · ') ?? ''}>{sp?.spalte ?? info.basis}</span>
                    : <Sel value="" onChange={e => setSkt(z.art, z.name, e.target.value as SktCol)}><option value="">wählen</option>{SKT_COLS.map(c => <option key={c}>{c}</option>)}</Sel>}</td>
                  <td className="n kern" data-l="AP">{n1.fehler ? <span className="mut" title={n1.fehler}>–</span> : n1.summe}</td>
                  <td data-l={sePost ? 'SE' : undefined}>{sePost && <input type="checkbox" checked={info.se} title="Spezielle Erfahrung: nächste Steigerung eine Spalte billiger, danach verbraucht" onChange={e => setS(x => setzeSE(x, z.art as 'talent', z.name, e.target.checked))} />}</td>
                  <td className="n kern" data-l="Ziel"><input type="number" aria-label={`${z.titel}: Zielwert`} placeholder={String(info.wert + 1)} value={ziel ?? ''} onChange={e => { const v = e.target.value; setZiele(x => { const { [k]: _o, ...r } = x; return v === '' ? r : { ...r, [k]: Number(v) } }) }} /></td>
                  <td className="n kern neu" data-l={pl ? 'Kosten' : undefined}>{pl ? (pl.fehler ? <span className="bad" title={pl.fehler}>!</span> : <b>{pl.summe}</b>) : ''}</td>
                  <td className="n mut" data-l={pl && !pl.fehler ? 'ZE' : undefined}>{pl && !pl.fehler ? Math.ceil(pl.ze) : ''}</td>
                  <td className="akt kern neu">{pl && !pl.fehler && <button disabled={pl.summe > s.apFrei} onClick={() => { setS(x => anwenden(x, z.art, z.name, ziel) ?? x); setZiele(x => { const { [k]: _o, ...r } = x; return r }) }}>übernehmen</button>}
                    {pl?.fehler && <small className="bad">{pl.fehler}</small>}</td>
                </tr>)
            })}
          </tbody></table></div>))}

      <div className={'card' + (Object.keys(ziele).length ? ' plan-fest' : '')}><h2>Steigerungsplan</h2>
        <p>{geplant.length} Wert{geplant.length === 1 ? '' : 'e'} geplant · Gesamtkosten <b className="big">{summe}</b> AP · Restguthaben <b className={s.apFrei - summe < 0 ? 'bad big' : 'big'}>{s.apFrei - summe}</b> AP · Zeit ≈ {Math.ceil(ze)} ZE (≈ {tage(ze)} Tage bei 4 ZE/Tag) {WARN}</p>
        <div className="row"><button className="on" disabled={!geplant.length || summe > s.apFrei} onClick={uebernehmen}>Plan übernehmen</button>
          <button disabled={!Object.keys(ziele).length} onClick={() => setZiele({})}>Plan leeren</button></div>
        {!Object.keys(ziele).length && <p className="mut">Zielwerte in der Spalte „Ziel“ eintragen. Jeder Wert wird in einem Protokolleintrag gebucht und kann einzeln zurückgenommen werden.</p>}</div>

      <h2 className="abschnitt">Weitere Werkzeuge</h2>

      <details className="card"><summary><h2>Spezialtalent aktivieren {WARN}</h2></summary>
        <div className="row">
          <Sel value={akt} onChange={e => setAkt(e.target.value)}><option value="">Talent wählen …</option>
            {STANDARD_TALENTE.filter(v => v.typ === 'S' && !h.talente.some(t => t.name === v.name)).map(v => <option key={v.name} value={v.name}>{v.group}: {v.name}</option>)}</Sel>
          <label><input type="checkbox" checked={aktSE} onChange={e => setAktSE(e.target.checked)} /> mit SE (eine Spalte billiger)</label>
          {akt && (() => { const k = aktivierungsKosten(s, akt, aktSE); return k ? <><span>Kosten: <b>{k.kosten}</b> AP (Spalte {k.spalte}, Zeile „Akt.“)</span>
            <button disabled={k.kosten > s.apFrei} onClick={() => { setS(x => aktiviereTalent(x, akt, aktSE) ?? x); setAkt('') }}>Aktivieren</button></> : null })()}
        </div></details>

      <details className="card"><summary><h2>Begabung & Unfähigkeit {WARN}</h2></summary>
        <p className="mut">Wirken automatisch auf alle betroffenen Werte: Begabung −1 Spalte und Maximum +5, Unfähigkeit +1 Spalte (Zauber mit Unfähigkeit für ein Merkmal: Maximum = schlechteste Probeneigenschaft). Merkmale werden an den ersten vier Buchstaben erkannt.</p>
        {(['begabungen', 'unfaehigkeiten'] as const).map(w => (
          <div key={w}><b>{w === 'begabungen' ? 'Begabungen' : 'Unfähigkeiten'}:</b>{' '}
            {Object.entries((h[w] ?? {}) as Record<string, string[]>).flatMap(([typ, l]) => l.map(n => <span className="pill" key={typ + n}>{typ === 'gruppen' ? 'Talentgruppe' : typ === 'merkmale' ? 'Merkmal' : typ === 'zauber' ? 'Zauber' : 'Talent'}: {n} <button onClick={() => delBeg(w, typ, n)}>×</button></span>))}
            {!Object.values((h[w] ?? {}) as Record<string, string[]>).some(l => l.length) && <span className="mut">keine</span>}</div>))}
        <div className="row" style={{ marginTop: 8 }}>
          <Sel value={begForm.was} onChange={e => setBegForm({ ...begForm, was: e.target.value as 'begabung' })}><option value="begabung">Begabung</option><option value="unfaehig">Unfähigkeit</option></Sel>
          <Sel value={begForm.typ} onChange={e => setBegForm({ ...begForm, typ: e.target.value })}><option value="talente">Talent</option><option value="gruppen">Talentgruppe</option><option value="merkmale">Merkmal</option>{begForm.was === 'begabung' && <option value="zauber">Zauber</option>}</Sel>
          <input list="beg-vorschlag" placeholder="Name (z. B. Schaden, Sprachen, Klettern)" value={begForm.name} onChange={e => setBegForm({ ...begForm, name: e.target.value })} />
          <datalist id="beg-vorschlag">{[...h.talente.map(t => t.name), 'Körperlich', 'Gesellschaft', 'Natur', 'Wissen', 'Handwerk', 'Sprachen', 'Kampf', ...h.zauber.map(z => z.name)].map(n => <option key={n} value={n} />)}</datalist>
          <button disabled={!begForm.name.trim()} onClick={addBeg}>+</button></div></details>

      <details className="card"><summary><h2>Ritual- und Liturgiekenntnis {WARN}</h2></summary>
        <p className="mut">Ritualkenntnis: Spalte E (Alchimisten/Scharlatane D), Maximum Leiteigenschaft +3. Liturgiekenntnis: Spalte F, Maximum IN +3. Steigern in der Tabelle oben („Kenntnisse“).</p>
        <div className="row">
          <input placeholder="Name (z. B. Ritualkenntnis Gildenmagie)" value={kForm.name} onChange={e => setKForm({ ...kForm, name: e.target.value })} />
          <Sel value={kForm.art} onChange={e => setKForm({ ...kForm, art: e.target.value as 'ritual', skt: e.target.value === 'ritual' ? 'E' : 'F' })}><option value="ritual">Ritualkenntnis</option><option value="liturgie">Liturgiekenntnis</option></Sel>
          {kForm.art === 'ritual' && <label>Leiteigenschaft <Sel value={kForm.leit} onChange={e => setKForm({ ...kForm, leit: e.target.value as Attr })}>{ATTRS.map(a => <option key={a}>{a}</option>)}</Sel></label>}
          <label>TaW <input type="number" value={kForm.taw} onChange={e => setKForm({ ...kForm, taw: Number(e.target.value) })} /></label>
          <label>Spalte <Sel value={kForm.skt} onChange={e => setKForm({ ...kForm, skt: e.target.value as SktCol })}>{SKT_COLS.map(c => <option key={c}>{c}</option>)}</Sel></label>
          <button disabled={!kForm.name.trim() || (h.kenntnisse ?? []).some(k => k.name === kForm.name.trim())} onClick={() => { patch(setS, { kenntnisse: [...(h.kenntnisse ?? []), { name: kForm.name.trim(), art: kForm.art, taw: kForm.taw, skt: kForm.skt, leit: kForm.art === 'ritual' ? kForm.leit : undefined }] }); setKForm({ ...kForm, name: '' }) }}>+</button></div>
        {(h.kenntnisse ?? []).map(k => <span className="pill" key={k.name}>{k.name} {k.taw} ({k.skt}) <button onClick={() => patch(setS, { kenntnisse: (h.kenntnisse ?? []).filter(x => x.name !== k.name) })}>×</button></span>)}</details>

      <details className="card"><summary><h2>Nachteile & schlechte Eigenschaften abbauen {WARN}</h2></summary>
        <p className="mut">Nachteil: 100 × GP-Wert in AP. Schlechte Eigenschaft: 50 × GP-Wert pro Punkt (Selbststudium 75 ×). Gesellschaftliche Nachteile (z. B. Gesucht, Schulden) sind nicht über AP abbaubar. Ob ein Abbau möglich ist, entscheidet der Meister. Den GP-Wert trägst du aus deinem Buch ein.</p>
        <label><input type="checkbox" checked={selbst} onChange={e => setSelbst(e.target.checked)} /> Selbststudium (schlechte Eigenschaft 75 ×)</label>{' '}
        <button onClick={ausText} title="Liest „Name Zahl“ aus dem Nachteile-Text des Bogens (GP musst du ergänzen)">Schlechte Eigenschaften aus Bogentext übernehmen</button>
        <table><tbody>
          {nachteile.map(x => <tr key={'n' + x.name}><td>{x.name} <small className="mut">Nachteil</small></td><td className="n"><input type="number" value={x.gp} onChange={e => patch(setS, { nachteile: nachteile.map(y => (y === x ? { ...y, gp: Number(e.target.value) } : y)) })} /> GP</td>
            <td className="n">{abbauKosten('nachteil', x.gp)} AP</td><td><button disabled={x.gp <= 0 || abbauKosten('nachteil', x.gp) > s.apFrei} onClick={() => setS(st => baueAb(st, 'nachteil', x.name) ?? st)}>Abbauen</button></td></tr>)}
          {schlechte.map(x => <tr key={'s' + x.name}><td>{x.name} <small className="mut">schlechte Eigenschaft</small> <b>{x.wert}</b></td><td className="n"><input type="number" value={x.gp} onChange={e => patch(setS, { schlechteEigenschaften: schlechte.map(y => (y === x ? { ...y, gp: Number(e.target.value) } : y)) })} /> GP/Punkt</td>
            <td className="n">{abbauKosten('schlecht', x.gp, selbst)} AP</td><td><button disabled={x.gp <= 0 || abbauKosten('schlecht', x.gp, selbst) > s.apFrei} onClick={() => setS(st => baueAb(st, 'schlecht', x.name, selbst) ?? st)}>−1 abbauen</button></td></tr>)}
        </tbody></table>
        <div className="row">
          <Sel value={nForm.art} onChange={e => setNForm({ ...nForm, art: e.target.value as 'nachteil' })}><option value="schlecht">Schlechte Eigenschaft</option><option value="nachteil">Nachteil</option></Sel>
          <input placeholder="Name" value={nForm.name} onChange={e => setNForm({ ...nForm, name: e.target.value })} />
          <label>GP <input type="number" value={nForm.gp} onChange={e => setNForm({ ...nForm, gp: Number(e.target.value) })} /></label>
          {nForm.art === 'schlecht' && <label>Wert <input type="number" value={nForm.wert} onChange={e => setNForm({ ...nForm, wert: Number(e.target.value) })} /></label>}
          <button disabled={!nForm.name.trim()} onClick={() => { const e: Abbaubar = nForm.art === 'schlecht' ? { name: nForm.name.trim(), gp: nForm.gp, wert: nForm.wert } : { name: nForm.name.trim(), gp: nForm.gp }
            patch(setS, nForm.art === 'schlecht' ? { schlechteEigenschaften: [...schlechte, e] } : { nachteile: [...nachteile, e] }); setNForm({ ...nForm, name: '' }) }}>+</button></div></details>

      <details className="card"><summary><h2>AP-Konto korrigieren</h2></summary>
        <p className="mut">Freies Guthaben und eingesetzte AP manuell setzen (mit Protokolleintrag). Aktuell: frei <b>{s.apFrei}</b>, eingesetzt <b>{s.apAusgegeben}</b>.</p>
        <div className="row">
          <label>Freies Guthaben <input type="number" placeholder={String(s.apFrei)} value={kFrei} onChange={e => setKFrei(e.target.value)} /></label>
          <label>Eingesetzte AP <input type="number" placeholder={String(s.apAusgegeben)} value={kEing} onChange={e => setKEing(e.target.value)} /></label>
          <input placeholder="Grund (optional)" value={kGrund} onChange={e => setKGrund(e.target.value)} />
          <button disabled={kFrei === '' && kEing === ''} onClick={() => { setS(x => korrigiereKonto(x, kFrei === '' ? x.apFrei : Number(kFrei), kEing === '' ? x.apAusgegeben : Number(kEing), kGrund) ?? x); setKFrei(''); setKEing(''); setKGrund('') }}>Korrigieren</button>
        </div></details>

      <details className="card"><summary><h2>SF nachtragen (bereits bezahlt)</h2></summary>
        <p className="mut">Trägt die SF ein und protokolliert sie, ohne AP abzuziehen.</p>
        <div className="row">
          <input list="sf-vorschlag" placeholder="SF-Name (z. B. Konzentrationsstärke)" value={sfName} onChange={e => setSfName(e.target.value)} />
          <datalist id="sf-vorschlag">{(regeln?.sf ?? []).map(x => <option key={x.name} value={x.name} />)}</datalist>
          <input placeholder="Notiz (z. B. 200 AP bezahlt)" value={sfNotiz} onChange={e => setSfNotiz(e.target.value)} />
          <button disabled={!sfName.trim() || h.sf.some(x => x.toLowerCase() === sfName.trim().toLowerCase())} onClick={() => { setS(x => traegeSfNach(x, sfName, sfNotiz) ?? x); setSfName(''); setSfNotiz('') }}>Nachtragen</button>
        </div></details>

      <details className="card"><summary><h2>Steigerungsvorschlag</h2></summary>
        <p className="mut">Gierige Auswahl nach Zuwachs pro AP innerhalb jedes Ziels, das Budget wird nach Gewichtung auf die Ziele verteilt. Schaden: Zuwachs des erwarteten Schadens pro Wirken (Fehlschläge zählen 0), nur mit Regeldaten bzw. Buchwerten. AsP: Zukauf. Vielseitigkeit: günstigste neue Zauber und Spezialtalente (Repräsentation/Mentor werden nicht geprüft).</p>
        <div className="row">
          <label>Budget (AP) <input type="number" placeholder={String(s.apFrei)} value={budget} onChange={e => setBudget(e.target.value === '' ? '' : Number(e.target.value))} /></label>
          {(['schaden', 'asp', 'vielseitigkeit'] as Ziel[]).map(z => <label key={z}>{z === 'schaden' ? 'Schaden' : z === 'asp' ? 'AsP' : 'Vielseitigkeit'} % <input type="number" value={gew[z]} onChange={e => setGew({ ...gew, [z]: Number(e.target.value) })} /></label>)}
          <label>Ziel-RS (Schaden) <input type="number" value={evalRs} onChange={e => setEvalRs(Number(e.target.value))} /></label>
          <button className="on" onClick={() => setVorschlag(schlageVor(s, regeln ?? null, budget === '' ? s.apFrei : budget, gew, evalRs))}>Vorschlag berechnen</button>
        </div>
        {vorschlag && <>
          <div className="tw"><table><thead><tr><th>Ziel</th><th>Posten</th><th className="n">Von → Auf</th><th className="n">Kosten</th><th className="n">Effekt</th><th className="n">AP pro Effekt</th><th>Quelle / Hinweis</th><th /></tr></thead><tbody>
            {vorschlag.zeilen.map((z, i) => <tr key={i}><td>{z.ziel === 'schaden' ? 'Schaden' : z.ziel === 'asp' ? 'AsP' : 'Vielseitigkeit'}</td><td>{z.name}</td>
              <td className="n">{z.von !== undefined ? `${z.von} → ${z.bis}` : '–'}</td><td className="n">{z.kosten}</td>
              <td className="n">+{z.effekt.toFixed(z.einheit === 'AsP' || z.einheit === 'neue Fähigkeit' ? 0 : 2)} {z.einheit}</td><td className="n">{z.apProEffekt.toFixed(1)}</td>
              <td className="mut">{z.quelle === 'Vault' ? <b className="bad">⚠ Vault, bitte mit dem Buch abgleichen. </b> : z.quelle === 'Buch' ? 'Buch. ' : ''}{z.hinweis ?? ''}</td>
              <td>{z.art === 'neuTalent' && <button disabled={z.kosten > s.apFrei} onClick={() => setS(x => aktiviereTalent(x, z.name) ?? x)}>aktivieren</button>}
                {z.art === 'neuZauber' && (() => { const e = regeln?.zauber.find(x => x.name === z.name); return e ? <button disabled={z.kosten > s.apFrei} onClick={() => setS(x => lerneZauber(x, e, (e.komplexitaet as SktCol), false) ?? x)}>lernen</button> : null })()}</td></tr>)}
          </tbody></table></div>
          <p>Summe <b className="big">{vorschlag.summe}</b> AP · Restbudget {vorschlag.rest} AP · Restguthaben nach Übernahme <b className={s.apFrei - vorschlag.summe < 0 ? 'bad big' : 'big'}>{s.apFrei - vorschlag.summe}</b> AP</p>
          {vorschlag.hinweise.map(t => <p key={t} className="mut">{t}</p>)}
          <button disabled={!vorschlag.zeilen.some(z => z.art === 'zauber' || z.art === 'zukauf')} onClick={() => setZiele(x => ({ ...x, ...Object.fromEntries(vorschlag.zeilen.filter(z => z.art === 'zauber' || z.art === 'zukauf').map(z => [key(z.art === 'zauber' ? 'zauber' : 'zukauf', z.art === 'zauber' ? z.name : 'AsP'), z.bis!])) }))}>Steigerbare Posten als Plan übernehmen (oben prüfen und buchen)</button>
        </>}
      </details>

      <details className="card"><summary><h2>Schadenszauber-Vergleich</h2></summary>
        {!regeln ? <p className="mut">Regeldaten bzw. Korrekturen laden (Tab „Regeln“), damit die Zauberwerte vorliegen.</p> : <>
          <p className="mut">Erwarteter Schaden pro gewürfeltem Wirken (Fehlschläge zählen 0), mit deinen aktuellen Eigenschaften, ZfW und AsP-Vorrat ({abgeleitet(h).AsP} AsP maximal: begrenzt Punkte und Würfel). Ignifaxius: Annahme so viele Würfel wie ZfW und AsP erlauben (AsP = TP). Fulminictus: 1 AsP je SP. Corpofrigo: SP(A) gehen auf die Ausdauer und sind mit LeP-Schaden nicht direkt vergleichbar. Ignisphaero: Schaden im Zentrum.</p>
          <div className="tw"><table><thead><tr><th>Zauber</th><th className="n">ZfW</th><th className="n">Erfolg</th><th className="n">Ø TaP*</th><th className="n">AsP-Kosten</th><th className="n">Ø Schaden RS 0</th><th className="n">RS 3</th><th className="n">RS 6</th><th className="n">AsP pro Schaden</th><th>Rüstung</th><th>Quelle</th></tr></thead><tbody>
            {vergleich.map(({ z, m, e0, e3, e6 }) => <tr key={z.name}>
              <td>{z.name}</td><td className="n">{z.zfw}</td><td className="n">{(e0.pErfolg * 100).toFixed(0)} %</td><td className="n">{e0.eTap.toFixed(1)}</td>
              <td className="n">{e0.kosten.toFixed(1)}</td><td className="n"><b>{e0.schaden.toFixed(1)}</b>{m.art === 'AuP' ? ' SP(A)' : ''}</td><td className="n">{e3.schaden.toFixed(1)}</td><td className="n">{e6.schaden.toFixed(1)}</td>
              <td className="n">{Number.isFinite(e0.asPProSchaden) ? e0.asPProSchaden.toFixed(2) : '–'}</td>
              <td className="mut">{m.art === 'LeP' && !m.ignoriertRs ? `RS 6: −${((1 - e6.schaden / Math.max(e0.schaden, 1e-9)) * 100).toFixed(0)} %` : m.art === 'AuP' ? 'SP(A): keine Rüstung' : 'ignoriert Rüstung'}</td>
              <td>{m.quelle === 'Buch' ? 'Buch' : <b className="bad" title="Nur Vault-Zusammenfassung">⚠ Vault, bitte mit dem Buch abgleichen</b>}</td></tr>)}
          </tbody></table></div>
          {!vergleich.length && <p className="mut">Keine Schadenszauber mit Regeldaten gefunden.</p>}</>}
      </details>

      <details className="card"><summary><h2>Steigerungsprotokoll</h2></summary>
        <p className="mut">{s.log.length} Einträge · eingesetzt {nl} AP. Zurücknehmen geht nur für den jeweils letzten Eintrag eines Wertes (danach nichts mehr daran geändert).</p>
        <div className="row"><button disabled={!log.length} onClick={() => herunterladen('steigerungsprotokoll.csv', 'Datum;Beschreibung;AP\n' + mitIds(s.log).map(e => `${e.t};${e.text.replace(/;/g, ',')};${e.ap}`).join('\n'), 'text/csv')}>Export CSV</button>
          <button disabled={!log.length} onClick={() => herunterladen('steigerungsprotokoll.json', JSON.stringify(mitIds(s.log), null, 1), 'application/json')}>Export JSON</button></div>
        <div className="tw"><table><thead><tr><th>Datum</th><th>Eintrag</th><th className="n">AP</th><th /></tr></thead><tbody>
          {log.map(e => <tr key={e.id}><td className="mut">{e.t ? new Date(e.t).toLocaleString('de-DE') : '–'}</td><td>{e.text}</td><td className="n">{e.ap}</td>
            <td><button disabled={!kannZurueck(s, e.id!)} title={kannZurueck(s, e.id!) ? 'Diesen Eintrag zurücknehmen' : 'Erst spätere Änderungen an diesem Wert zurücknehmen'} onClick={() => setS(x => zuruecknehmenId(x, e.id!))}>↶</button></td></tr>)}
        </tbody></table></div></details>
    </>
  )
}
