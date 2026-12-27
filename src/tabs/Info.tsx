import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Spielstand } from '../lib/types'
import { gleicherZauber, type Regeldaten } from '../lib/regeln'
import { STANDARD_KAMPFTALENTE } from '../lib/standard'
import { bnorm, findeBeschreibung, ladeBeschreibungen, type Beschreibung } from '../lib/beschreibung'
import { sfErgaenzung } from '../lib/sfergaenzung'
import { attrName, gewinn } from '../lib/gewinn'
import { WOFUER } from '../lib/wofuer'
import { sfAngebot } from '../lib/sfliste'
import type { PostenArt } from '../lib/steigerung'
import { useSchmal, type useKlapp } from './Klapp'

export type InfoArt = PostenArt | 'sf' | 'teil'
type Ziel = { art: InfoArt; name: string }
const Ctx = createContext<(z: Ziel) => void>(() => {})
const FERN = new Set(STANDARD_KAMPFTALENTE.filter(k => k.art === 'Fernkampf').map(k => k.name))
const ARTNAME: Record<InfoArt, string> = { talent: 'Talent', zauber: 'Zauber', kampf: 'Kampftalent', eigenschaft: 'Eigenschaft', zukauf: 'Zukauf', sprache: 'Sprache oder Schrift', kenntnis: 'Kenntnis', sf: 'Sonderfertigkeit', teil: 'Vor- oder Nachteil' }

/** Name zum Antippen: öffnet das Info-Fenster. */
export function Name({ art, name, children }: Ziel & { children?: ReactNode }) {
  const zeige = useContext(Ctx)
  return <button className="name-info" title="Was bringt das?" onClick={e => { e.stopPropagation(); zeige({ art, name }) }}>{children ?? name}</button>
}
/** Titelzelle: Tablet/PC tippt auf den Namen, auf dem Handy klappt der Name die Zeile auf und ⓘ zeigt die Info. */
export function Titel({ kl, k, art, name, children }: Ziel & { kl: ReturnType<typeof useKlapp>; k: string; children?: ReactNode }) {
  const zeige = useContext(Ctx), schmal = useSchmal(), text = children ?? name
  return schmal ? <>{kl.titel(k, text)}<button className="info-knopf" aria-label={`${name}: Was bringt das?`} onClick={() => zeige({ art, name })}>ⓘ</button></> : <Name art={art} name={name}>{text}</Name>
}

const pz = (n: number) => `${n < 10 && n > 0 ? n.toFixed(1).replace('.', ',') : Math.round(n)} %`
function Gewinn({ s, z }: { s: Spielstand; z: Ziel }) {
  const g = useMemo(() => z.art === 'sf' || z.art === 'teil' ? null : gewinn(s, z.art, z.name, FERN.has(z.name)), [s, z])
  if (!g) return null
  const voll = g.max !== null && g.wert >= g.max
  return <section className="gewinn"><h3>{voll ? `Wert ${g.zeigt}: Maximum erreicht` : <>+1 bringt dir <small>({g.zeigt} → {g.zeigt + 1}{g.ap !== null && `, ${g.ap} AP`})</small></>}</h3>
    {g.chance && <p>Probe gelingt zu <b className="big">{pz(g.chance[0])}</b>{!voll && <> → <b className="big ok">{pz(g.chance[1])}</b></>}<br /><small className="mut">Ohne Zu- oder Abschläge{g.abzug ? `, mit ${g.abzug} Abzug durch deine Rüstung` : ''}{z.art === 'zauber' && ', ohne Magieresistenz des Ziels'}.</small></p>}
    {!voll && <ul>{g.zeilen.map(t => <li key={t}>{t}</li>)}</ul>}</section>
}

function Text({ s, z, regeln, laden, status }: { s: Spielstand; z: Ziel; regeln: Regeldaten | null; laden: () => void; status: string }) {
  const brauchtB = z.art === 'talent' || z.art === 'sf' || z.art === 'teil'
  const [l, setL] = useState<Beschreibung[] | null>(null), [fehler, setFehler] = useState(false), [n, setN] = useState(0)
  useEffect(() => { let da = true; if (brauchtB) { setFehler(false); ladeBeschreibungen().then(x => da && setL(x), () => da && setFehler(true)) } return () => { da = false } }, [brauchtB, n])
  if (z.art === 'zauber') {
    const e = regeln?.zauber.find(x => gleicherZauber(z.name, x)), h = s.held.zauber.find(x => x.name === z.name)
    const d = [['Kosten', e?.kosten || h?.kosten], ['Zauberdauer', e?.dauer || h?.dauer], ['Reichweite', e?.reichweite || h?.reichweite], ['Wirkungsdauer', e?.wirkungsdauer || h?.wirkungsdauer]].filter(x => x[1])
    return <>{e?.wirkung ? <p className="absatz">{e.wirkung}</p> : <p className="mut">{regeln?.zauber.length ? 'In den Regeldaten steht zu diesem Zauber keine Wirkung.' : <>Die Wirkung steht in den Regeldaten. <button onClick={laden}>Regeldaten laden</button> {status}</>}</p>}
      {d.length > 0 && <p>{d.map(([k, v]) => <span key={k} className="pill">{k}: {v}</span>)}</p>}
      {e && <Quelle buch={!!e.buch} text={e.quelle} />}</>
  }
  if (!brauchtB) return null
  const buch = z.art === 'sf' ? regeln?.sfKorrekturen?.find(x => { const a = bnorm(x.name), b = bnorm(z.name); return a === b || b.startsWith(a + ' ') }) : undefined
  const b = l && (z.art === 'talent' ? findeBeschreibung(l, 'talent', z.name) : z.art === 'sf' ? findeBeschreibung(l, 'sf', z.name) : findeBeschreibung(l, 'teil', z.name) ?? findeBeschreibung(l, 'sf', z.name))
  const x = z.art === 'sf' ? sfAngebot(s.held, regeln).find(y => bnorm(y.name) === bnorm(z.name) || bnorm(z.name).startsWith(bnorm(y.name) + ' ')) : undefined
  if (buch) return <><p className="absatz">{buch.wirkung}</p>{(buch.voraussetzungen || b?.v) && <p><b>Voraussetzungen:</b> {buch.voraussetzungen || b?.v}</p>}<Quelle buch text={buch.quelle} /></>
  const e = z.art === 'sf' && !b ? sfErgaenzung(z.name) : undefined
  if (e) return <>
    <p className="absatz">{e.t}</p>
    {e.v && <p><b>Voraussetzungen:</b> {e.v}</p>}
    {x?.excel ? <p><b>Preis laut deinem Excel-Bogen:</b> {x.excel} AP</p> : null}
    {e.unsicher && <p><b>Offen:</b> {e.unsicher}</p>}
    <Abkuerzungen />
    <p className="mut"><small>⚠ Eigene Kurzfassung nach {e.q}, nicht aus eurem Buch. Im Zweifel gilt das Regelbuch{e.b && ` (${e.b})`}.</small></p></>
  return <>
    {!l && !fehler && <p className="mut" role="status">Beschreibung wird geladen …</p>}
    {fehler && <p>Die Beschreibung ließ sich nicht laden. <button onClick={() => setN(n + 1)}>Nochmal versuchen</button></p>}
    {l && !b && z.art !== 'talent' && <p className="mut">Dazu gibt es in den Regeldaten keine Beschreibung. Bitte im Regelbuch nachschlagen.</p>}
    {b && <>{b.t && <p>{z.art === 'talent' && <b>Besonderheiten: </b>}{b.t}</p>}
      {b.v && <p><b>Voraussetzungen:</b> {b.v}</p>}
      {x?.excel ? <p><b>Preis laut deinem Excel-Bogen:</b> {x.excel} AP</p> : null}
      {b.l && <details open={!b.t || z.art === 'sf'}><summary>Ausführlich</summary><p className="absatz">{b.l}</p></details>}
      <Abkuerzungen />
      <Quelle /></>}
  </>
}
const Abkuerzungen = () => <details><summary>Abkürzungen</summary><p className="mut">AT/PA/FK = Attacke, Parade, Fernkampf · TP = Trefferpunkte (Schaden) · (A) = nur Ausdauerschaden · INI = Initiative · BE = Behinderung · RS = Rüstungsschutz · LE/LeP = Lebensenergie · AE/AsP = Astralenergie · AuP = Ausdauer · MR = Magieresistenz · DK = Distanzklasse · RkW/RkP* = Ritualkenntnis und übrige Punkte · KR = Kampfrunde · SR = Spielrunde · TaW/ZfW = dein Wert · TaP*/ZfP* = übrige Punkte nach der Probe</p></details>
const Quelle = ({ buch, text }: { buch?: boolean; text?: string }) => <p className="mut"><small>{buch ? `Aus deinem Buch${text ? ` (${text})` : ''}.` : '⚠ Zusammenfassung aus der DSA-Vault, nicht aus eurem Buch. Im Zweifel gilt das Regelbuch.'}</small></p>

export function InfoFenster({ s, regeln, laden, status, children }: { s: Spielstand | null; regeln: Regeldaten | null; laden: () => void; status: string; children: ReactNode }) {
  const [z, setZ] = useState<Ziel | null>(null), dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (z) dlg.current?.showModal() }, [z])
  return <Ctx.Provider value={setZ}>{children}
    {z && s && createPortal(<dialog ref={dlg} className="anp-dialog info-dialog" aria-label={`${z.name}: Was bringt das?`} onClose={() => setZ(null)} onClick={e => { if (e.target === dlg.current) dlg.current?.close() }}>
      <div className="info-kopf"><h2>{z.art === 'eigenschaft' ? attrName(z.name) : z.name}<small className="mut">{ARTNAME[z.art]}</small></h2><button autoFocus onClick={() => dlg.current?.close()}>Schließen</button></div>
      {z.art !== 'sf' && z.art !== 'teil' && WOFUER[z.name] && <p>{WOFUER[z.name]}</p>}
      <Gewinn s={s} z={z} />
      <Text key={z.art + z.name} s={s} z={z} regeln={regeln} laden={laden} status={status} />
    </dialog>, document.body)}</Ctx.Provider>
}
