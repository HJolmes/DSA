import { ATTRS, ATTR_NAMES, type Spielstand } from './types'
import { abgeleitet, eig, talentWert, wert } from './calc'
import { STANDARD_KAMPFTALENTE, STANDARD_TALENTE } from './standard'
import { hatSf } from './sfliste'
import { gleicherZauber, type Regeldaten } from './regeln'

export const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
export const TALENTGRUPPEN: Record<string, string> = { Körperlich: 'Körperliche Talente', Gesellschaft: 'Gesellschaftliche Talente', Natur: 'Naturtalente', Wissen: 'Wissenstalente', Handwerk: 'Handwerkstalente', Eigene: 'Eigene Talente' }

/** Fundstelle: tab + karte = Ort, anker = Text, der dort markiert wird; mehr = weitere durchsuchte Angaben. */
export interface Treffer { name: string; wert: string; tab: string; karte: string; anker: string; mehr: string; regel?: boolean }

/** Alles, was am Helden steht, als flache Liste. */
export function sammle(s: Spielstand): Treffer[] {
  const h = s.held, a = abgeleitet(h), l: Treffer[] = []
  const dazu = (tab: string, karte: string, name: string, w: unknown = '', mehr: unknown[] = [], anker = name) => { if (name.trim()) l.push({ name, wert: String(w ?? ''), tab, karte, anker, mehr: mehr.filter(x => x !== undefined && x !== null && x !== '').join(' · ') }) }
  ATTRS.forEach(k => dazu('Bogen', 'Eigenschaften', `${ATTR_NAMES[k]} (${k})`, eig(h, k)))
  const st = s.status
  dazu('Bogen', 'Zustand', 'Lebensenergie', `${st.lep}/${a.LeP}`, ['LeP LE Lebenspunkte'])
  dazu('Bogen', 'Zustand', 'Ausdauer', `${st.aup}/${a.AuP}`, ['AuP AU'])
  if (a.AsP > 0) dazu('Bogen', 'Zustand', 'Astralenergie', `${st.asp}/${a.AsP}`, ['AsP AE Astralpunkte'])
  dazu('Bogen', 'Zustand', 'Wunden', st.wunden)
  const abg: [string, number, string][] = [['MR', a.MR, 'Magieresistenz'], ['INI-Basis', a.INI, 'Initiative'], ['AT-Basis', a.ATB, 'Attacke'], ['PA-Basis', a.PAB, 'Parade'], ['FK-Basis', a.FKB, 'Fernkampf'], ['Wundschwelle', a.Wundschwelle, '']]
  abg.forEach(([n, w, m]) => dazu('Bogen', 'Abgeleitete Werte', n, w, [m]))
  if (h.karmaenergie) dazu('Bogen', 'Abgeleitete Werte', 'KaP', h.karmaenergie, ['Karmaenergie'])
  if (h.geschwindigkeit) dazu('Bogen', 'Abgeleitete Werte', 'Geschwindigkeit', wert(h, 'D:GS', h.geschwindigkeit), ['GS'])
  h.sprachen.forEach(x => dazu('Bogen', 'Sprachen & Schriften', x.name, x.taw))
  h.sf.forEach(x => dazu('Bogen', 'Sonderfertigkeiten', x, '', ['SF']))
  h.vorteile.forEach(x => dazu('Bogen', 'Vorteile', x))
  h.nachteileText.split(/[,;\n]/).forEach(x => dazu('Bogen', 'Nachteile', x.trim()))
  const person: [string, unknown][] = [['Rasse', h.rasse], ['Kultur', h.kultur], ['Profession', h.profession], ['Geschlecht', h.geschlecht], ['Alter (Tsatag)', h.tsatag], ['Größe', h.groesse], ['Gewicht', h.gewicht], ['Haare', h.haar], ['Augen', h.augen], ['Spieler', h.spieler], ['Aussehen', h.aussehen], ['Stand', h.stand], ['Titel', h.titel], ['Familie/Herkunft', h.herkunft], ['Sozialstatus', h.sozialstatus]]
  person.forEach(([n, w]) => { if (w) dazu('Bogen', 'Person', n, w) })
  dazu('Bogen', 'Besitz & Rüstung', 'Geld', `${h.geld.D} D, ${h.geld.S} S, ${h.geld.H} H, ${h.geld.K} K`, ['Dukaten Silber Heller Kreuzer'], `${h.geld.D} D`)
  h.ausruestung.forEach(x => dazu('Bogen', 'Besitz & Rüstung', x, '', ['Ausrüstung']))
  if (h.ruestung.name) dazu('Bogen', 'Besitz & Rüstung', h.ruestung.name, `RS ${wert(h, 'R:RS', h.ruestung.rs)}, BE ${wert(h, 'R:BE', h.ruestung.be)}`, ['Rüstung'])
  h.weiteres?.forEach(x => x.zeilen.forEach(z => dazu('Bogen', x.titel, z.trim())))
  h.talente.forEach(t => dazu('Talente', TALENTGRUPPEN[t.group] ?? t.group, t.name, wert(h, 'T:' + t.name, t.taw), [t.probe.join('/'), t.be]))
  h.zauber.forEach(z => dazu('Zauber', 'Zauber', z.name, wert(h, 'Z:' + z.name, z.zfw), [z.probe.join('/'), z.merkmal, z.kosten, z.reichweite, z.spez]))
  h.rituale?.forEach(x => dazu('Zauber', 'Objektrituale', x))
  h.liturgien?.forEach(x => dazu('Zauber', 'Liturgien', x.name, x.grad && `Grad ${x.grad}`, [x.ziel, x.wirkung]))
  h.kenntnisse?.forEach(x => dazu('Steigern', 'Kenntnisse', x.name, x.taw, [x.art === 'ritual' ? 'Ritualkenntnis' : 'Liturgiekenntnis']))
  h.waffen.forEach(x => dazu('Kampf', 'Waffen', x.name, x.tp, [x.talent, `DK ${x.dk}`]))
  h.fernwaffen?.forEach(x => dazu('Kampf', 'Fernkampfwaffen', x.name, x.tp, [x.talent, x.entfernungen]))
  h.schilde?.forEach(x => dazu('Kampf', 'Schilde & Parierwaffen', x.name, x.wm, [x.typ]))
  h.kampftalente.forEach(x => dazu('Kampf', 'Kampftalente', x.name, talentWert(h, x), [x.be]))
  if (h.vertrauter?.art) { const v = h.vertrauter; dazu('Begleiter', 'Vertrautentier', v.name || v.art, '', [v.art, v.unterart, v.notizen]); v.rituale.forEach(x => dazu('Begleiter', 'Vertrautenmagie', x)) }
  h.begleiter?.forEach(x => dazu('Begleiter', 'Tierische Begleiter', x.name || x.art, '', [x.art, x.notizen]))
  return l
}

/** Nachschlagbares aus den Regeldaten, das der Held noch nicht hat. */
export function sammleRegeln(s: Spielstand, r: Regeldaten | null): Treffer[] {
  const lern = { wert: '', tab: 'Steigern', regel: true }, inR = new Set((r?.sf ?? []).map(x => norm(x.name)))
  const neu: Treffer[] = [
    ...STANDARD_TALENTE.filter(t => !s.held.talente.some(x => x.name === t.name)).map(t => ({ ...lern, karte: 'Neu lernen', name: t.name, anker: t.name, mehr: 'Talent, noch nicht gelernt' })),
    ...STANDARD_KAMPFTALENTE.filter(t => !s.held.kampftalente.some(x => x.name === t.name)).map(t => ({ ...lern, karte: 'Neu lernen', name: t.name, anker: t.name, mehr: 'Kampftalent, noch nicht gelernt' })),
    ...(s.held.sfListe ?? []).filter(x => !hatSf(s.held, x.n) && !inR.has(norm(x.n))).map(x => ({ ...lern, karte: 'Sonderfertigkeiten', name: x.n, anker: x.n, mehr: `Sonderfertigkeit · ${x.ap} AP, noch nicht gelernt` })),
  ]
  if (!r) return neu
  const sf = new Set(s.held.sf.map(norm)), e = { wert: '', tab: 'Regeln', karte: 'Nachschlagen', regel: true }
  return [...neu,
    ...r.zauber.filter(z => !s.held.zauber.some(x => gleicherZauber(x.name, z))).map(z => ({ ...e, name: z.name, anker: z.name, mehr: ['Zauber', z.probe.join('/'), z.kosten, z.alternativ].filter(Boolean).join(' · ') })),
    ...r.sf.filter(x => !sf.has(norm(x.name))).map(x => ({ ...e, name: x.name, anker: x.name, mehr: ['Sonderfertigkeit', x.kosten].filter(Boolean).join(' · ') })),
  ]
}

/** Alle Wörter müssen vorkommen; Zahlen passen nur als ganzer Wert. Beste Treffer zuerst, Eigenes vor Regeldaten. */
export function suche(liste: Treffer[], frage: string): Treffer[] {
  const f = norm(frage.trim()), worte = f.split(/\s+/).filter(Boolean)
  if (!worte.length) return []
  const rang = (t: Treffer): number => {
    const n = norm(t.name), alles = norm([t.name, t.mehr, t.wert, t.karte].join(' '))
    const passt = worte.every(w => /^\d+$/.test(w) ? ((alles.match(/\d+/g) ?? []) as string[]).includes(w) : alles.includes(w))
    if (!passt) return -1
    const p = n === f || n.includes(`(${f})`) ? 0 : n.startsWith(f) ? 1 : n.split(/[\s(/-]+/).some(x => x.startsWith(f)) ? 2 : n.includes(f) ? 3 : 4
    return p + (t.regel ? 10 : 0)
  }
  return liste.map(t => ({ t, r: rang(t) })).filter(x => x.r >= 0).sort((x, y) => x.r - y.r).map(x => x.t)
}
