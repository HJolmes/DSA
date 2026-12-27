import { Fragment, useState } from 'react'
import { HeldAnp } from './Anp'
import { wert, maxWert, normProbe, schrittKosten, probe as wuerfle, type ProbeErgebnis } from '../lib/calc'
import { effektiveSpalte, istBegabt, istUnfaehig, plan, steigereEins, zuruecknehmenLetzte } from '../lib/steigerung'
import { Werte, ProbeInline, wertListe } from './ProbeUi'
import { ATTRS, type Attr, type Zauber as Z } from '../lib/types'
import { SKT_COLS } from '../lib/skt'
import { patch, type P } from './props'
import { gleicherZauber, type ZauberEintrag } from '../lib/regeln'
import { lerneZauber, spalteLinks } from '../lib/steigern'
import SchadenBox, { type SchadenQuelle } from './SchadenBox'
import Sel from './Sel'
import { Hilfe, useKlapp } from './Klapp'
import Goettlich from './Goettlich'
import { Titel } from './Info'

/** Ohne Regeldaten: Angaben aus dem geladenen Heldenblatt zeigen. */
const ausBogen = (z: Z): ZauberEintrag | undefined => z.reichweite || z.wirkungsdauer ? {
  name: z.name, probe: z.probe, komplexitaet: z.skt, merkmale: [z.merkmal].filter(Boolean), dauer: z.dauer ?? '', kosten: z.kosten ?? '', ziel: '',
  reichweite: z.reichweite ?? '', wirkungsdauer: z.wirkungsdauer ?? '', repraesentationen: {}, quelle: `Heldenblatt${z.seite ? `, S. ${z.seite}` : ''}`,
} as unknown as ZauberEintrag : undefined

/** Regeldaten eines Zaubers, direkt unter der Zeile. */
function Detail({ detail, setDetail }: { detail: ZauberEintrag; setDetail: (x: null) => void }) {
  return <div className="inline"><h2>{detail.name}{detail.alternativ ? ` (${detail.alternativ})` : ''} {detail.buch && <span className="pill">eigenes Buch</span>}</h2>
        <table><tbody>
          <tr><td className="mut">Probe</td><td>{detail.probe.join('/')} {detail.probeZusatz ?? ''}</td></tr>
          <tr><td className="mut">Komplexität</td><td>{detail.komplexitaet}</td></tr>
          <tr><td className="mut">Merkmale</td><td>{detail.merkmale.join(', ')}</td></tr>
          <tr><td className="mut">Zauberdauer</td><td>{detail.dauer}</td></tr>
          <tr><td className="mut">Kosten</td><td>{detail.kosten}</td></tr>
          <tr><td className="mut">Zielobjekt</td><td>{detail.ziel}</td></tr>
          <tr><td className="mut">Reichweite</td><td>{detail.reichweite}</td></tr>
          <tr><td className="mut">Wirkungsdauer</td><td>{detail.wirkungsdauer}</td></tr>
          <tr><td className="mut">Repräsentationen</td><td>{Object.entries(detail.repraesentationen).map(([k, v]) => `${k} ${v}`).join(', ')}</td></tr>
          <tr><td className="mut">Quelle</td><td>{detail.quelle}</td></tr>
        </tbody></table>
        {detail.wirkung && <p>{detail.wirkung}</p>}
        {!!detail.varianten?.length && <><h3>Varianten</h3><ul>{detail.varianten.map(v => <li key={v.name}><b>{v.name}</b>{v.zuschlag ? ` (${v.zuschlag}${v.abZfW ? `; ab ZfW ${v.abZfW}` : ''})` : ''}{v.text ? `: ${v.text}` : ''}</li>)}</ul></>}
        <button onClick={() => setDetail(null)}>Schließen</button></div>
}

export default function Zauber({ s, setS, edit, regeln }: P) {
  const h = s.held, kl = useKlapp()
  const [erg, setErg] = useState<{ t: string; r: ProbeErgebnis } | null>(null)
  const [mr, setMr] = useState(0)
  const [eig, setEig] = useState<Record<string, Attr>>({})
  const [schaden, setSchaden] = useState<SchadenQuelle | null>(null)
  const [detail, setDetail] = useState<{ t: string; e: ZauberEintrag } | null>(null)
  const [suche, setSuche] = useState(''), [haus, setHaus] = useState(false), [mk, setMk] = useState(false)
  const [neu, setNeu] = useState<{ name: string; p: Attr[]; skt: Z['skt']; zfw: number }>({ name: '', p: ['KL', 'IN', 'FF'], skt: 'C', zfw: 0 })
  return (
    <>
      <div className="card" data-tour="zauber"><h2>Zauber</h2>
        <div className="row mut"><span>AP frei: <b>{s.apFrei}</b></span>
          <label title="Positiv = erschwert. Bei Proben mit +MR: Magieresistenz des Ziels eintragen.">Erschwernis / Ziel-MR <input type="number" value={mr} onChange={e => setMr(Number(e.target.value))} /></label></div>
        {!h.zauber.length && <p className="mut">Noch keine Zauber. {regeln ? 'Unten „Zauber lernen“ nutzen' : 'Im Reiter „Regeln“ die Regeldaten laden, dann lassen sich hier Zauber lernen'}, oder über „Bearbeiten“ von Hand eintragen.</p>}
        {!!h.zauber.length && <table className="karten"><thead><tr><th>Zauber</th><th>Probe (Eigenschaftswerte)</th><th>Merkmal</th><th>Kosten</th><th>Dauer</th><th>SKT</th><th className="n">ZfW</th><th className="n">Max</th><th className="n">AP</th><th /><th /></tr></thead><tbody>
          {h.zauber.map(z => {
            const ent = regeln?.zauber.find(x => gleicherZauber(z.name, x))
            const kosten = ent?.kosten || z.kosten, dauer = ent?.dauer || z.dauer
            const zfw = wert(h, 'Z:' + z.name, z.zfw)
            const pl = plan(s, 'zauber', z.name, z.zfw + 1)
            const max = pl.info?.max ?? maxWert(h, z.probe), kost = pl.fehler ? NaN : pl.summe
            const ersatz = eig[z.name] ?? 'KL'
            const offen = z.probe.some(p => !(normProbe(p) in h.eigenschaften))
            return (
              <Fragment key={z.name}>
              <tr {...kl.zeile(z.name)}>
                <td className="titel"><Titel kl={kl} k={z.name} art="zauber" name={z.name} />{z.haus && <span className="pill">Haus</span>}{z.spez && <span className="pill" title="Spezialisierung laut Bogen">{z.spez}</span>}{ent?.buch ? <span className="pill" title="Werte aus deinem Buch">Buch</span> : ent ? <span className="pill" title="Nur Vault: kann von deiner Buchauflage abweichen. Bitte mit dem Buch abgleichen.">⚠ Vault</span> : null}</td>
                <td data-l="Probe"><Werte h={h} probe={z.probe} ersatz={ersatz} />{ent?.probeZusatz && <b className="mut" title="Probe wird um den Wert des Ziels erschwert"> {ent.probeZusatz}</b>}
                  {offen && <Sel value={ersatz} onChange={e => setEig({ ...eig, [z.name]: e.target.value as Attr })} title="Eigenschaft für die Probe wählen">{ATTRS.map(a => <option key={a}>{a}</option>)}</Sel>}</td>
                <td className="mut" data-l="Merkmal">{z.merkmal}</td><td className="mut" data-l="Kosten">{kosten}</td><td className="mut" data-l="Dauer">{dauer}</td>
                <td data-l="SKT"><span title={pl.schritte[0]?.teile?.join(' · ') ?? ''}>{pl.schritte[0]?.spalte ?? z.skt}{pl.info?.begabt && ' ★'}{pl.info?.unfaehig && ' ✗'}</span></td><td className="n big kern" data-l="ZfW">{edit ? <input type="number" value={z.zfw} onChange={e => patch(setS, { zauber: h.zauber.map(y => y.name === z.name ? { ...y, zfw: Number(e.target.value) } : y) })} /> : null}<HeldAnp s={s} setS={setS} edit={edit} nurKnopf k={'Z:' + z.name} name={z.name} std={z.zfw} /></td><td className="n mut" data-l="Max">{max}</td><td className="n" data-l="AP">{Number.isNaN(kost) ? '–' : kost}</td>
                <td className="akt kern"><button title="Zauberprobe würfeln" aria-label={`${z.name}: Probe würfeln`} onClick={() => setErg({ t: z.name, r: wuerfle(wertListe(h, z.probe, ersatz).map(x => x.wert ?? 10), zfw, mr) })}>🎲</button></td>
                <td className="akt unten">{edit ? <button className="weg" title="Zauber entfernen" aria-label={`${z.name} entfernen`} onClick={() => { if (confirm(`Zauber „${z.name}“ entfernen?`)) patch(setS, { zauber: h.zauber.filter(y => y.name !== z.name) }) }}>×<span className="nurm"> Entfernen</span></button> : <button aria-label={`${z.name} steigern`} title={pl.fehler ?? (kost > s.apFrei ? `Zu wenig AP (${kost} nötig)` : `Für ${kost} AP steigern`)} disabled={!!pl.fehler || kost > s.apFrei} onClick={() => setS(x => steigereEins(x, 'zauber', z.name) ?? x)}>+1<span className="nurm"> steigern{!Number.isNaN(kost) && ` · ${kost} AP`}</span></button>}{' '}
                  {(/Scha/i.test(z.merkmal) || regeln?.zauber.find(x => gleicherZauber(z.name, x))?.schaden) && <button title="Schaden würfeln" onClick={() => {
                    const e = regeln?.zauber.find(x => gleicherZauber(z.name, x))
                    const wirk = e?.wirkung ?? ''
                    const sr = e?.schaden
                    if (sr) {
                      setSchaden({ titel: z.name, formel: sr.formel, zfw, zfpVorgabe: erg?.t === z.name && erg.r.erfolg ? erg.r.tapStern : undefined, art: sr.art, ignoriertRs: sr.ignoriertRs, maxWuerfel: sr.wuerfelMaxZfw ? zfw : undefined,
                        hinweis: sr.hinweis, text: wirk, quelle: e?.buch ? `eigenes Buch (${e.quelle})` : 'Vault' })
                      return
                    }
                    const ignifax = /^ignifaxius/i.test(z.name)
                    const treffer = /(\d*W\d*\s*(?:[+-]\s*(?:\d+|ZfP\*?))?)\s*(?:SP|TP|Schaden)/i.exec(wirk) ?? /Schaden:\s*([^.]*)/i.exec(wirk)
                    setSchaden({
                      titel: z.name, formel: ignifax ? '1W6' : (treffer?.[1] ?? '1W6'), zfw, zfpVorgabe: erg?.t === z.name && erg.r.erfolg ? erg.r.tapStern : undefined, maxWuerfel: ignifax ? zfw : undefined,
                      ignoriertRs: /durchdring|ignoriert.*(RS|Rüstung)|ohne.*Rüstung/i.test(wirk), text: wirk || `${e?.kosten ?? z.kosten ?? ''}`, quelle: 'Vault (Zusammenfassung)',
                      hinweis: ignifax ? 'Ignifaxius: Würfelanzahl vorher ansagen (max. ZfW), RS mindert die TP, je 10 TP verliert die Rüstung 1 RS. Kosten = erwürfelte TP in AsP.' : 'Formel aus dem Regeltext vorbelegt: bitte mit dem Buch abgleichen. ZfP* = Punkte aus deiner Zauberprobe.',
                    })
                  }}>⚔</button>}{' '}
                  <button title={ent || ausBogen(z) ? 'Details' : 'Keine Regeldaten zu diesem Zauber'} aria-label={`${z.name}: Details`} disabled={!ent && !ausBogen(z)} onClick={() => { const e = ent ?? ausBogen(z); setDetail(detail?.t === z.name || !e ? null : { t: z.name, e }) }}>ℹ</button></td>
              </tr>
              {detail?.t === z.name && <tr><td colSpan={11} className="inl"><Detail detail={detail.e} setDetail={setDetail} /></td></tr>}
              {erg?.t === z.name && <tr><td colSpan={11} className="inl"><ProbeInline r={erg.r} titel={z.name} namen={wertListe(h, z.probe, ersatz).map(x => x.name)} onClose={() => setErg(null)} />
                {ent?.probeZusatz?.includes('MR') && <div className="mut">Probe +MR: Ziel-MR oben im Feld „Erschwernis / Ziel-MR“ eintragen (aktuell {mr}).</div>}</td></tr>}
              {schaden?.titel === z.name && <tr><td colSpan={11} className="inl"><SchadenBox key={schaden.titel} q={schaden} onClose={() => setSchaden(null)} /></td></tr>}
              </Fragment>)
          })}
        </tbody></table>}
        <Hilfe><b>Buch</b> = Werte aus deinen eigenen Buchseiten (maßgeblich). <b>⚠ Vault</b> = nur Vault-Zusammenfassung, kann von deiner Auflage abweichen: im Zweifel Buch (Korrekturen laden). Hauszauber und Steigerungsspalten aus dem Bogen. Proben mit Eigenschaft „Eign“ bzw. +MR: bitte Zusatzfeld nutzen.</Hilfe>
      </div>
      <Goettlich s={s} setS={setS} edit={edit} />
      {regeln && <div className="card"><h2>Zauber lernen (aus Regeldaten)</h2>
        <div className="row"><input placeholder="Zauber suchen …" value={suche} onChange={e => setSuche(e.target.value)} />
          <label><input type="checkbox" checked={haus} onChange={e => setHaus(e.target.checked)} /> Hauszauber (−1 Spalte)</label>
          <label><input type="checkbox" checked={mk} onChange={e => setMk(e.target.checked)} /> Merkmalskenntnis (−1 Spalte)</label>
          <span className="mut">AP frei: {s.apFrei}</span>
          <button disabled={!s.log.length} onClick={() => setS(zuruecknehmenLetzte)}>↶ Letzte Aktion zurück</button></div>
        {suche.trim().length >= 2 && <div className="tw"><table><thead><tr><th>Zauber</th><th>Probe</th><th>Kompl.</th><th>Spalte</th><th className="n">Aktivierung</th><th /></tr></thead><tbody>
          {regeln.zauber.filter(x => x.name.toLowerCase().includes(suche.trim().toLowerCase())).slice(0, 12).map(x => {
            const col = spalteLinks(x.komplexitaet as never, (haus ? 1 : 0) + (mk ? 1 : 0))
            const fake = { name: x.name, merkmal: x.merkmale.join(', '), zfw: 0, skt: col, haus, probe: x.probe }
            const eff = effektiveSpalte(col, { begabt: istBegabt(h, 'zauber', fake), unfaehig: istUnfaehig(h, 'zauber', fake), se: false, methode: 'normal', von: 0 }), kost = schrittKosten(eff.spalte, 0)
            const hat = h.zauber.some(y => gleicherZauber(y.name, x))
            return <tr key={x.name}><td>{x.name}</td><td className="mut">{x.probe.join('/')}</td><td>{x.komplexitaet}</td><td title={eff.teile.join(' · ')}>{eff.spalte}</td><td className="n">{kost}</td>
              <td><button disabled={hat || kost > s.apFrei || x.probe.length !== 3} onClick={() => setS(st => lerneZauber(st, x, col, haus) ?? st)}>{hat ? 'gelernt' : 'Lernen'}</button></td></tr>
          })}
        </tbody></table></div>}
        <Hilfe>Probe und Komplexität stammen aus den Regeldaten. Begabung/Unfähigkeit (Tab „Steigern“) wirken automatisch. Aktivierung = Faktor × 5. ⚠ Weitere Verbilligungen (Mentor, Lehrmeister) bitte selbst berücksichtigen und mit dem Buch abgleichen.</Hilfe></div>}
      {edit && <div className="card"><h2>Zauber hinzufügen</h2>
        <div className="row">
          <input placeholder="Name" value={neu.name} onChange={e => setNeu({ ...neu, name: e.target.value })} />
          {[0, 1, 2].map(i => <Sel key={i} value={neu.p[i]} onChange={e => setNeu({ ...neu, p: neu.p.map((x, j) => (j === i ? (e.target.value as Attr) : x)) })}>{ATTRS.map(a => <option key={a}>{a}</option>)}</Sel>)}
          <Sel value={neu.skt} onChange={e => setNeu({ ...neu, skt: e.target.value as Z['skt'] })}>{SKT_COLS.map(c => <option key={c}>{c}</option>)}</Sel>
          <label>ZfW <input type="number" value={neu.zfw} onChange={e => setNeu({ ...neu, zfw: Number(e.target.value) })} /></label>
          <button disabled={!neu.name.trim() || h.zauber.some(z => z.name === neu.name.trim())} onClick={() => { patch(setS, { zauber: [...h.zauber, { name: neu.name.trim(), zfw: neu.zfw, skt: neu.skt, haus: false, merkmal: '', probe: neu.p }] }); setNeu({ ...neu, name: '', zfw: 0 }) }}>+</button>
        </div></div>}
    </>
  )
}
