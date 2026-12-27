import type { Art, Attr, Held, Kampftalent, Kenntnis, Lernmethode, LogEntry, Sprache, SktCol, Spielstand, Talent, Zauber } from './types'
import { SKT_COLS } from './skt'
import { abgeleitet, eigenschaftMax, normProbe, schrittKosten } from './calc'
import { STANDARD_KAMPFTALENTE, STANDARD_TALENTE } from './standard'

export type PostenArt = 'talent' | 'zauber' | 'kampf' | 'sprache' | 'kenntnis' | 'eigenschaft' | 'zukauf'
export type ZukaufName = 'LeP' | 'AuP' | 'AsP' | 'MR'
export const ZUKAUF_SPALTE: Record<ZukaufName, SktCol> = { LeP: 'H', AuP: 'E', AsP: 'G', MR: 'H' }
export const ZUKAUF_NAMEN: Record<ZukaufName, string> = { LeP: 'Lebenspunkte', AuP: 'Ausdauer', AsP: 'Astralenergie', MR: 'Magieresistenz' }

// ---------- Spalten ----------
export const verschiebe = (col: SktCol, n: number): SktCol => SKT_COLS[Math.max(0, Math.min(SKT_COLS.length - 1, SKT_COLS.indexOf(col) + n))]

const k4 = (x: string) => x.toLowerCase().replace(/[^a-zäöüß]/g, '').slice(0, 4)
const gleichK = (a: string, b: string) => !!a && !!b && k4(a) === k4(b)
const tokens = (m: string) => m.split(/[,;/]/).map(x => x.trim()).filter(Boolean)
const gleichName = (a: string, b: string) => { const x = a.trim().toLowerCase(), y = b.trim().toLowerCase(); return x === y || x.startsWith(y + ' ') || y.startsWith(x + ' ') }

type Posten = Talent | Zauber | Kampftalent | Sprache
const merkmalListe = (h: Held, art: PostenArt, p: Posten): { gruppe?: string; merkmal?: string } =>
  art === 'talent' ? { gruppe: (p as Talent).group } : art === 'sprache' ? { gruppe: 'Sprachen' } : art === 'kampf' ? { gruppe: 'Kampf' } : art === 'zauber' ? { merkmal: (p as Zauber).merkmal } : {}

/** Begabung: am Wert markiert oder über Liste am Helden (Talent, Talentgruppe, Zauber, Merkmal). */
export function istBegabt(h: Held, art: PostenArt, p: Posten): boolean {
  if (p.begabt) return true
  const b = h.begabungen
  if (!b) return false
  const { gruppe, merkmal } = merkmalListe(h, art, p)
  if (art === 'zauber') return b.zauber.some(n => gleichName(n, p.name)) || (!!merkmal && tokens(merkmal).some(t => b.merkmale.some(m => gleichK(m, t))))
  return b.talente.some(n => gleichName(n, p.name)) || (!!gruppe && b.gruppen.some(g => gleichK(g, gruppe)))
}
export function istUnfaehig(h: Held, art: PostenArt, p: Posten): boolean {
  if (p.unfaehig) return true
  const u = h.unfaehigkeiten
  if (!u) return false
  const { gruppe, merkmal } = merkmalListe(h, art, p)
  if (art === 'zauber') return !!merkmal && tokens(merkmal).some(t => u.merkmale.some(m => gleichK(m, t)))
  return u.talente.some(n => gleichName(n, p.name)) || (!!gruppe && u.gruppen.some(g => gleichK(g, gruppe)))
}
export const methodeVerschiebung = (m: Lernmethode, von: number): number => (m === 'lehrmeister' ? -1 : m === 'selbst' ? (von >= 10 ? 2 : 1) : 0)
export const METHODEN: Record<Lernmethode, string> = { normal: 'Normal', lehrmeister: 'Lehrmeister (−1 Spalte)', selbst: 'Selbststudium (+1 Spalte, ab TaW 10: +2)' }

export interface Spalte { spalte: SktCol; teile: string[] }
/** Effektive Spalte: Basis, Unfähigkeit +1, Begabung −1, SE −1 (nur erster Schritt), Lernmethode (Lehrmeister −1, Selbststudium +1/+2). */
export function effektiveSpalte(basis: SktCol, o: { begabt: boolean; unfaehig: boolean; se: boolean; methode: Lernmethode; von: number }): Spalte {
  let n = 0; const teile = [`Basis ${basis}`]
  if (o.unfaehig) { n += 1; teile.push('Unfähigkeit +1') }
  if (o.begabt) { n -= 1; teile.push('Begabung −1') }
  if (o.se) { n -= 1; teile.push('SE −1') }
  const m = methodeVerschiebung(o.methode, o.von)
  if (m) { n += m; teile.push(`${o.methode === 'lehrmeister' ? 'Lehrmeister' : 'Selbststudium'} ${m > 0 ? '+' : ''}${m}`) }
  return { spalte: verschiebe(basis, n), teile }
}

// ---------- Posten nachschlagen ----------
export interface PostenInfo {
  art: PostenArt; name: string; wert: number; basis: SktCol | null; fix: boolean
  max: number | null; maxHinweis: string; begabt: boolean; unfaehig: boolean; se: boolean; kannSE: boolean; seAllgemein: boolean
}
const wertVon = (h: Held, probe: string[]) => probe.map(normProbe).filter((p): p is Attr => p in h.eigenschaften).map(p => h.eigenschaften[p].aktuell)

export function zukaufMax(h: Held, k: ZukaufName): number {
  const e = (a: Attr) => h.eigenschaften[a].aktuell
  switch (k) {
    case 'LeP': return Math.round(e('KO') / 2)
    case 'AuP': return e('KO')
    case 'MR': return Math.round(e('MU') / 2)
    case 'AsP': return abgeleitet(h).AsP > 0 || h.zauber.length > 0 ? e('CH') : 0
  }
}
export function postenInfo(s: Spielstand, art: PostenArt, name: string): PostenInfo | null {
  const h = s.held
  if (art === 'eigenschaft') {
    const e = h.eigenschaften[name as Attr]; if (!e) return null
    return { art, name, wert: e.aktuell, basis: 'H', fix: true, max: eigenschaftMax(e), maxHinweis: 'Maximum 1,5 × Startwert (Gen. + Mod.), aufgerundet', begabt: false, unfaehig: false, se: false, kannSE: false, seAllgemein: false }
  }
  if (art === 'zukauf') {
    const k = name as ZukaufName
    return { art, name, wert: h.zukauf?.[k] ?? 0, basis: ZUKAUF_SPALTE[k], fix: true, max: zukaufMax(h, k), maxHinweis: 'Höchstens zugekaufte Punkte: LeP KO/2, AuP KO, MR MU/2, AsP CH (gerundet wie im Excel-Blatt)', begabt: false, unfaehig: false, se: false, kannSE: false, seAllgemein: false }
  }
  if (art === 'kenntnis') {
    const k = h.kenntnisse?.find(x => x.name === name); if (!k) return null
    const lei = k.art === 'liturgie' ? 'IN' : k.leit
    return { art, name, wert: k.taw, basis: k.skt, fix: true, max: lei ? h.eigenschaften[lei].aktuell + 3 : null, maxHinweis: k.art === 'liturgie' ? 'Maximum IN +3' : 'Maximum Leiteigenschaft +3', begabt: false, unfaehig: false, se: false, kannSE: false, seAllgemein: false }
  }
  const list: Posten[] = art === 'talent' ? h.talente : art === 'zauber' ? h.zauber : art === 'kampf' ? h.kampftalente : h.sprachen
  const p = list.find(x => x.name === name); if (!p) return null
  const begabt = istBegabt(h, art, p), unfaehig = istUnfaehig(h, art, p)
  let max: number | null = null, maxHinweis = ''
  if (art === 'talent') { const v = wertVon(h, (p as Talent).probe); max = v.length ? Math.max(...v) + (begabt ? 5 : 3) : null; maxHinweis = `Höchste Probeneigenschaft +${begabt ? 5 : 3}` }
  if (art === 'zauber') {
    const v = wertVon(h, (p as Zauber).probe)
    const merkUnf = !!h.unfaehigkeiten && tokens((p as Zauber).merkmal).some(t => h.unfaehigkeiten!.merkmale.some(m => gleichK(m, t)))
    max = !v.length ? null : merkUnf ? Math.min(...v) : Math.max(...v) + (begabt ? 5 : 3)
    maxHinweis = merkUnf ? 'Unfähigkeit (Merkmal): schlechteste Probeneigenschaft' : `Höchste Probeneigenschaft +${begabt ? 5 : 3}`
  }
  if (art === 'kampf') {
    const fern = STANDARD_KAMPFTALENTE.find(x => x.name === p.name)?.art === 'Fernkampf'
    const v = wertVon(h, fern ? ['GE', 'FF', 'KK'] : ['GE', 'KK'])
    max = Math.max(...v) + (begabt ? 5 : 3); maxHinweis = `${fern ? 'GE/FF/KK' : 'GE/KK'} +${begabt ? 5 : 3}`
  }
  if (art === 'sprache') { max = (p as Sprache).komp ?? null; maxHinweis = 'Maximum = Komplexität der Sprache (laut Bogen)' }
  const basis = (p as { skt?: SktCol | null }).skt ?? null
  const wert = (p as { taw?: number; zfw?: number }).taw ?? (p as Zauber).zfw
  const seAllgemein = true
  return { art, name, wert, basis, fix: false, max, maxHinweis, begabt, unfaehig, se: !!p.se, kannSE: true, seAllgemein }
}

// ---------- Plan ----------
export interface PlanSchritt { auf: number; spalte: SktCol; kosten: number; teile?: string[] }
export interface Plan { schritte: PlanSchritt[]; summe: number; ze: number; seBenutzt: boolean; fehler?: string; info: PostenInfo | null }
const ZE_PRO_AP = (art: PostenArt) => (art === 'zauber' ? 0.5 : 1)

export function plan(s: Spielstand, art: PostenArt, name: string, ziel: number, methode: Lernmethode = s.lernmethode ?? 'normal'): Plan {
  const info = postenInfo(s, art, name)
  const leer = (fehler: string): Plan => ({ schritte: [], summe: 0, ze: 0, seBenutzt: false, fehler, info })
  if (!info) return leer('Wert nicht gefunden')
  if (!info.basis) return leer('Steigerungsspalte fehlt: bitte zuerst auswählen')
  if (ziel <= info.wert) return leer('Zielwert muss über dem aktuellen Wert liegen')
  if (info.max !== null && ziel > info.max) return { ...leer(`Zielwert über dem Maximum (${info.max})`), info }
  const schritte: PlanSchritt[] = []
  let summe = 0, ze = 0, seBenutzt = false
  for (let w = info.wert + 1; w <= ziel; w++) {
    const erster = w === info.wert + 1
    const nutzeSE = erster && info.se && info.kannSE
    const sp: { spalte: SktCol; teile?: string[] } = info.fix ? { spalte: info.basis, teile: [`Spalte ${info.basis}`] } : effektiveSpalte(info.basis, { begabt: info.begabt, unfaehig: info.unfaehig, se: nutzeSE, methode, von: w - 1 })
    const kosten = schrittKosten(sp.spalte, w)
    schritte.push({ auf: w, spalte: sp.spalte, kosten, teile: sp.teile }); summe += kosten
    if (nutzeSE) seBenutzt = true; else ze += kosten * ZE_PRO_AP(art)
  }
  return { schritte, summe, ze, seBenutzt, info }
}

// ---------- Anwenden ----------
const neueId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
export function mitIds(log: LogEntry[]): LogEntry[] { return log.map((e, i) => (e.id ? e : { ...e, id: `alt-${i}` })) }

export function setzeWert(s: Spielstand, art: PostenArt, name: string, neu: number, se?: boolean): Spielstand {
  const h = s.held
  if (art === 'eigenschaft') { const e = h.eigenschaften[name as Attr]; return { ...s, held: { ...h, eigenschaften: { ...h.eigenschaften, [name]: { ...e, aktuell: neu, zukauf: e.zukauf + (neu - e.aktuell) } } } } }
  if (art === 'zukauf') return { ...s, held: { ...h, zukauf: { LeP: 0, AuP: 0, AsP: 0, MR: 0, ...h.zukauf, [name]: neu } } }
  if (art === 'kenntnis') return { ...s, held: { ...h, kenntnisse: (h.kenntnisse ?? []).map(k => (k.name === name ? { ...k, taw: neu } : k)) } }
  const m = <T extends { name: string }>(arr: T[], f: (t: T) => T) => arr.map(t => (t.name === name ? f(t) : t))
  const upd = <T extends Posten>(t: T): T => {
    const n = { ...t, ...(se !== undefined ? { se } : {}) } as T
    if (art === 'zauber') return { ...n, zfw: neu } as T
    return { ...n, taw: neu } as T
  }
  if (art === 'talent') return { ...s, held: { ...h, talente: m(h.talente, t => upd(t)) } }
  if (art === 'zauber') return { ...s, held: { ...h, zauber: m(h.zauber, t => upd(t)) } }
  if (art === 'kampf') return { ...s, held: { ...h, kampftalente: m(h.kampftalente, t => upd(t)) } }
  return { ...s, held: { ...h, sprachen: m(h.sprachen, t => upd(t)) } }
}
const bezeichnung = (art: PostenArt, name: string) => (art === 'zukauf' ? `${ZUKAUF_NAMEN[name as ZukaufName]} zugekauft` : name)

/** Steigert bis `ziel` in einem Schritt (ein Protokolleintrag). Verbraucht die SE. Null, wenn Plan ungültig oder AP fehlen. */
export function anwenden(s: Spielstand, art: PostenArt, name: string, ziel: number): Spielstand | null {
  const p = plan(s, art, name, ziel)
  if (p.fehler || !p.info || p.summe > s.apFrei) return null
  const von = p.info.wert
  let n = setzeWert(s, art, name, ziel, p.seBenutzt ? false : undefined)
  const e: LogEntry = { id: neueId(), t: new Date().toISOString(), text: `${bezeichnung(art, name)} ${von} → ${ziel}${p.seBenutzt ? ' (SE)' : ''}`, ap: p.summe, art, name, von, bis: ziel, se: p.seBenutzt || undefined }
  n = { ...n, apFrei: s.apFrei - p.summe, apAusgegeben: s.apAusgegeben + p.summe, log: [...mitIds(s.log), e] }
  return n
}
export const steigereEins = (s: Spielstand, art: PostenArt, name: string) => { const i = postenInfo(s, art, name); return i ? anwenden(s, art, name, i.wert + 1) : null }

/** SE-Markierung setzen/entfernen (pro Wert nur eine zugleich). */
export function setzeSE(s: Spielstand, art: 'talent' | 'zauber' | 'kampf' | 'sprache', name: string, an: boolean): Spielstand {
  const i = postenInfo(s, art, name)
  return i ? setzeWert(s, art, name, i.wert, an) : s
}
/** Ändert Merkmal (Begabung/Unfähigkeit) an einem Wert. */
export function setzeMerkmal(s: Spielstand, art: 'talent' | 'zauber' | 'kampf' | 'sprache', name: string, was: 'begabt' | 'unfaehig', an: boolean): Spielstand {
  const h = s.held
  const m = <T extends { name: string }>(arr: T[]) => arr.map(t => (t.name === name ? { ...t, [was]: an } : t))
  if (art === 'talent') return { ...s, held: { ...h, talente: m(h.talente) } }
  if (art === 'zauber') return { ...s, held: { ...h, zauber: m(h.zauber) } }
  if (art === 'kampf') return { ...s, held: { ...h, kampftalente: m(h.kampftalente) } }
  return { ...s, held: { ...h, sprachen: m(h.sprachen) } }
}

// ---------- Aktivierung (Spezialtalente), Zauber lernen ----------
export function aktivierungsKosten(s: Spielstand, vorlageName: string, se = false): { kosten: number; spalte: SktCol } | null {
  const v = STANDARD_TALENTE.find(x => x.name === vorlageName); if (!v) return null
  const fake: Talent = { group: v.group, name: v.name, probe: v.probe, be: v.be, taw: 0, skt: v.skt }
  const sp = effektiveSpalte(v.skt, { begabt: istBegabt(s.held, 'talent', fake), unfaehig: istUnfaehig(s.held, 'talent', fake), se, methode: 'normal', von: 0 })
  return { kosten: schrittKosten(sp.spalte, 0), spalte: sp.spalte }
}
export function aktiviereTalent(s: Spielstand, vorlageName: string, se = false): Spielstand | null {
  const v = STANDARD_TALENTE.find(x => x.name === vorlageName); const k = aktivierungsKosten(s, vorlageName, se)
  if (!v || !k || k.kosten > s.apFrei || s.held.talente.some(t => t.name === v.name)) return null
  const t: Talent = { group: v.group, name: v.name, probe: v.probe, be: v.be, taw: 0, skt: v.skt }
  const e: LogEntry = { id: neueId(), t: new Date().toISOString(), text: `Talent ${v.name} aktiviert${se ? ' (SE)' : ''}`, ap: k.kosten, art: 'talentneu', name: v.name }
  return { ...s, apFrei: s.apFrei - k.kosten, apAusgegeben: s.apAusgegeben + k.kosten, held: { ...s.held, talente: [...s.held.talente, t] }, log: [...mitIds(s.log), e] }
}
/** Kampftalent aktivieren (Zeile „Akt.“, Start-TaW 0). */
export function kampfAktivierung(s: Spielstand, name: string): { kosten: number; spalte: SktCol } | null {
  const v = STANDARD_KAMPFTALENTE.find(x => x.name === name); if (!v) return null
  const fake: Kampftalent = { name: v.name, skt: v.skt, be: v.be, taw: 0, atPlus: 0 }
  const sp = effektiveSpalte(v.skt, { begabt: istBegabt(s.held, 'kampf', fake), unfaehig: istUnfaehig(s.held, 'kampf', fake), se: false, methode: 'normal', von: 0 })
  return { kosten: schrittKosten(sp.spalte, 0), spalte: sp.spalte }
}
export function aktiviereKampftalent(s: Spielstand, name: string): Spielstand | null {
  const v = STANDARD_KAMPFTALENTE.find(x => x.name === name), k = kampfAktivierung(s, name)
  if (!v || !k || k.kosten > s.apFrei || s.held.kampftalente.some(t => t.name === name)) return null
  const e: LogEntry = { id: neueId(), t: new Date().toISOString(), text: `Kampftalent ${name} aktiviert`, ap: k.kosten, art: 'kampfneu', name }
  return { ...s, apFrei: s.apFrei - k.kosten, apAusgegeben: s.apAusgegeben + k.kosten, held: { ...s.held, kampftalente: [...s.held.kampftalente, { name, skt: v.skt, be: v.be, taw: 0, atPlus: 0 }] }, log: [...mitIds(s.log), e] }
}

// ---------- Abbau ----------
export const abbauKosten = (art: 'nachteil' | 'schlecht', gp: number, selbststudium = false) => (art === 'nachteil' ? 100 * gp : (selbststudium ? 75 : 50) * gp)
/** Nachteil entfernen (100 × GP) bzw. schlechte Eigenschaft um 1 senken (50 × GP, Selbststudium 75 ×). */
export function baueAb(s: Spielstand, art: 'nachteil' | 'schlecht', name: string, selbststudium = false): Spielstand | null {
  const h = s.held
  const liste = art === 'nachteil' ? h.nachteile : h.schlechteEigenschaften
  const x = liste?.find(i => i.name === name); if (!x) return null
  const kosten = abbauKosten(art, x.gp, selbststudium)
  if (kosten > s.apFrei) return null
  let neu: Held
  if (art === 'nachteil') neu = { ...h, nachteile: liste!.filter(i => i.name !== name) }
  else neu = { ...h, schlechteEigenschaften: (liste ?? []).map(i => (i.name === name ? { ...i, wert: Math.max(0, (i.wert ?? 0) - 1) } : i)).filter(i => (i.wert ?? 1) > 0) }
  const e: LogEntry = { id: neueId(), t: new Date().toISOString(), text: art === 'nachteil' ? `Nachteil ${name} abgebaut` : `Schlechte Eigenschaft ${name} ${x.wert ?? '?'} → ${(x.wert ?? 1) - 1}`, ap: kosten, art: 'abbau', name, daten: { art, eintrag: x } }
  return { ...s, held: neu, apFrei: s.apFrei - kosten, apAusgegeben: s.apAusgegeben + kosten, log: [...mitIds(s.log), e] }
}

// ---------- SF nachtragen, AP-Konto korrigieren ----------
/** SF eintragen und protokollieren, ohne AP abzuziehen (bereits bezahlt). */
export function traegeSfNach(s: Spielstand, name: string, notiz = ''): Spielstand | null {
  const n = name.trim()
  if (!n || s.held.sf.some(x => x.toLowerCase() === n.toLowerCase())) return null
  const e: LogEntry = { id: neueId(), t: new Date().toISOString(), text: `SF ${n} nachgetragen (ohne AP-Abzug${notiz ? `, ${notiz}` : ''})`, ap: 0, art: 'sf', name: n }
  return { ...s, held: { ...s.held, sf: [...s.held.sf, n] }, log: [...mitIds(s.log), e] }
}
/** Freies Guthaben und eingesetzte AP manuell setzen; Protokolleintrag mit Vorher-Werten (rückgängig nur als jüngster Eintrag). */
export function korrigiereKonto(s: Spielstand, frei: number, ausgegeben: number, grund = ''): Spielstand | null {
  if (![frei, ausgegeben].every(Number.isFinite) || ausgegeben < 0) return null
  if (frei === s.apFrei && ausgegeben === s.apAusgegeben) return null
  const e: LogEntry = { id: neueId(), t: new Date().toISOString(), text: `AP-Konto korrigiert: frei ${s.apFrei} → ${frei}, eingesetzt ${s.apAusgegeben} → ${ausgegeben}${grund ? ` (${grund})` : ''}`, ap: 0, art: 'konto', name: 'AP-Konto', daten: { frei: s.apFrei, ausgegeben: s.apAusgegeben } }
  return { ...s, apFrei: frei, apAusgegeben: ausgegeben, log: [...mitIds(s.log), e] }
}

// ---------- Rückgängig (einzeln) ----------
export function kannZurueck(s: Spielstand, id: string): boolean {
  const log = mitIds(s.log)
  const i = log.findIndex(e => e.id === id)
  if (i < 0) return false
  const e = log[i]
  if (!e.art) return false
  const spaeter = log.slice(i + 1).filter(x => x.art === e.art && x.name === e.name)
  if (e.art === 'sf' || e.art === 'zauberneu' || e.art === 'talentneu' || e.art === 'kampfneu') return log.slice(i + 1).every(x => x.name !== e.name)
  if (e.art === 'abbau') return log.slice(i + 1).every(x => x.name !== e.name)
  if (e.art === 'konto') return i === log.length - 1
  if (spaeter.length) return false
  const info = postenInfo(s, e.art as PostenArt, e.name ?? '')
  return !!info && e.bis !== undefined && info.wert === e.bis
}
/** Macht genau diesen Eintrag rückgängig (nur wenn danach nichts mehr an diesem Wert geändert wurde). */
export function zuruecknehmenId(s: Spielstand, id: string): Spielstand {
  if (!kannZurueck(s, id)) return s
  const log = mitIds(s.log)
  const e = log.find(x => x.id === id)!
  let n = s
  if (e.art === 'sf') n = { ...s, held: { ...s.held, sf: s.held.sf.filter(x => x !== e.name) } }
  else if (e.art === 'zauberneu') n = { ...s, held: { ...s.held, zauber: s.held.zauber.filter(x => x.name !== e.name) } }
  else if (e.art === 'kampfneu') n = { ...s, held: { ...s.held, kampftalente: s.held.kampftalente.filter(x => x.name !== e.name) } }
  else if (e.art === 'talentneu') n = { ...s, held: { ...s.held, talente: s.held.talente.filter(x => x.name !== e.name) } }
  else if (e.art === 'konto') { const d = e.daten as { frei: number; ausgegeben: number }; return { ...s, apFrei: d.frei, apAusgegeben: d.ausgegeben, log: log.filter(x => x.id !== id) } }
  else if (e.art === 'abbau') {
    const d = e.daten as { art: 'nachteil' | 'schlecht'; eintrag: { name: string; gp: number; wert?: number } }
    const h = s.held
    if (d.art === 'nachteil') n = { ...s, held: { ...h, nachteile: [...(h.nachteile ?? []), d.eintrag] } }
    else {
      const l = h.schlechteEigenschaften ?? []
      n = { ...s, held: { ...h, schlechteEigenschaften: l.some(i => i.name === d.eintrag.name) ? l.map(i => (i.name === d.eintrag.name ? d.eintrag : i)) : [...l, d.eintrag] } }
    }
  } else n = setzeWert(s, e.art as PostenArt, e.name!, e.von!, e.se ? true : undefined)
  return { ...n, apFrei: n.apFrei + e.ap, apAusgegeben: n.apAusgegeben - e.ap, log: log.filter(x => x.id !== id) }
}
export function zuruecknehmenLetzte(s: Spielstand): Spielstand {
  const log = mitIds(s.log)
  for (let i = log.length - 1; i >= 0; i--) if (kannZurueck(s, log[i].id!)) return zuruecknehmenId(s, log[i].id!)
  return s
}

// ---------- Zeit ----------
export const ZE_PRO_TAG = 4
export const tage = (ze: number) => Math.ceil(ze / ZE_PRO_TAG)
export type { Art, Kenntnis }
