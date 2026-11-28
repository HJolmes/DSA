import { describe, it, expect } from 'vitest'
import { effektiveSpalte, verschiebe, plan, anwenden, steigereEins, setzeSE, zuruecknehmenId, zuruecknehmenLetzte, kannZurueck, baueAb, abbauKosten, aktivierungsKosten, aktiviereTalent, zukaufMax, istBegabt, istUnfaehig, mitIds } from './steigerung'
import { abgeleitet } from './calc'
import { pruefeVoraussetzungen, preisVorschlag, kostenMit, fehlend } from './sf'
import type { Held, Spielstand } from './types'

const att = (v: number) => ({ aktuell: v, gen: v - 1, mod: 1, zukauf: 0 })
const held = (): Held => ({
  name: 'Test', spieler: '', rasse: '', kultur: '', profession: '', geschlecht: '', tsatag: '', groesse: '', gewicht: '', haar: '', augen: '', sozialstatus: 0,
  eigenschaften: { MU: att(14), KL: att(15), IN: att(13), CH: att(15), FF: att(12), GE: att(11), KO: att(10), KK: att(11) },
  apGesamt: 0, vorteile: [], nachteileText: '',
  talente: [
    { group: 'Körperlich', name: 'Klettern', probe: ['MU', 'GE', 'KK'], be: 'BEx2', taw: 4, skt: 'D' },
    { group: 'Wissen', name: 'Magiekunde', probe: ['KL', 'KL', 'IN'], be: null, taw: 6, skt: 'B' },
  ],
  sprachen: [{ name: 'Garethi', komp: 18, taw: 13, skt: 'A' }], kampftalente: [{ name: 'Stäbe', skt: 'D', be: 'BE-2', taw: 7 }],
  zauber: [{ name: 'Fulminictus', zfw: 10, skt: 'B', haus: true, merkmal: 'Schaden, Kraft', probe: ['IN', 'GE', 'KO'] }, { name: 'Adlerauge', zfw: 5, skt: 'B', haus: false, merkmal: 'Hellsicht', probe: ['KL', 'IN', 'FF'] }],
  sf: [], waffen: [], ruestung: { name: '-', rs: 0, be: 0, gewoehnung: 0 }, geld: { D: 0, S: 0, H: 0, K: 0 }, ausruestung: [],
  abgeleitet: { LeP: { bogen: 26, mod: 10 }, AuP: { bogen: 28, mod: 10 }, AsP: { bogen: 59, mod: 38 }, MR: { bogen: 6, mod: -2 }, INI: { bogen: 10, mod: 0 }, AT: { bogen: 7, mod: 0 }, PA: { bogen: 7, mod: 0 }, FK: { bogen: 9, mod: 0 }, Wundschwelle: 5 },
})
const stand = (ap = 1000): Spielstand => ({ version: 1, held: held(), apFrei: ap, apAusgegeben: 0, log: [], status: { lep: 26, aup: 28, asp: 59, wunden: 0 } })

describe('Spalten', () => {
  it('verschiebt und begrenzt', () => { expect(verschiebe('D', -1)).toBe('C'); expect(verschiebe('A+', -2)).toBe('A+'); expect(verschiebe('H', 3)).toBe('H') })
  it('Begabung −1, Unfähigkeit +1, SE −1, Lehrmeister −1, Selbststudium +1/+2', () => {
    const o = { begabt: false, unfaehig: false, se: false, methode: 'normal' as const, von: 4 }
    expect(effektiveSpalte('D', o).spalte).toBe('D')
    expect(effektiveSpalte('D', { ...o, begabt: true }).spalte).toBe('C')
    expect(effektiveSpalte('D', { ...o, unfaehig: true }).spalte).toBe('E')
    expect(effektiveSpalte('D', { ...o, begabt: true, se: true, methode: 'lehrmeister' }).spalte).toBe('A')
    expect(effektiveSpalte('D', { ...o, methode: 'selbst' }).spalte).toBe('E')
    expect(effektiveSpalte('D', { ...o, methode: 'selbst', von: 10 }).spalte).toBe('F')
  })
})

describe('Plan und Anwenden', () => {
  it('mehrere Schritte summieren Zeilen (Klettern D, 4→6 = 22+27)', () => {
    const p = plan(stand(), 'talent', 'Klettern', 6)
    expect(p.schritte.map(x => x.kosten)).toEqual([22, 27]); expect(p.summe).toBe(49); expect(p.ze).toBe(49)
  })
  it('Zielwert über Maximum wird abgelehnt', () => {
    const s = stand()
    expect(plan(s, 'talent', 'Klettern', 18).fehler).toMatch(/Maximum \(17\)/)
    const b = { ...s, held: { ...s.held, begabungen: { talente: ['Klettern'], gruppen: [], zauber: [], merkmale: [] } } }
    expect(plan(b, 'talent', 'Klettern', 19).fehler).toBeUndefined()
    expect(plan(b, 'talent', 'Klettern', 20).fehler).toMatch(/Maximum \(19\)/)
  })
  it('Begabung über Talentgruppe, Merkmal (4-Buchstaben-Abgleich, auch abgeschnittenes „Scha“)', () => {
    const h = held(); h.begabungen = { talente: [], gruppen: ['Wissen'], zauber: [], merkmale: ['Scha'] }
    expect(istBegabt(h, 'talent', h.talente[1])).toBe(true); expect(istBegabt(h, 'talent', h.talente[0])).toBe(false)
    expect(istBegabt(h, 'zauber', h.zauber[0])).toBe(true); expect(istBegabt(h, 'zauber', h.zauber[1])).toBe(false)
    h.unfaehigkeiten = { talente: [], gruppen: ['Körperlich'], merkmale: [] }
    expect(istUnfaehig(h, 'talent', h.talente[0])).toBe(true)
  })
  it('Begabung macht billiger (Spalte D→C: Zeile 5 = 17 statt 22)', () => {
    const s = stand(); const b = { ...s, held: { ...s.held, begabungen: { talente: ['Klettern'], gruppen: [], zauber: [], merkmale: [] } } }
    expect(plan(b, 'talent', 'Klettern', 5).summe).toBe(17)
  })
  it('SE: nur erster Schritt eine Spalte billiger, danach verbraucht, keine ZE für diesen Schritt', () => {
    const s = setzeSE(stand(), 'talent', 'Klettern', true)
    const p = plan(s, 'talent', 'Klettern', 6)
    expect(p.schritte.map(x => x.spalte)).toEqual(['C', 'D']); expect(p.schritte.map(x => x.kosten)).toEqual([17, 27]); expect(p.seBenutzt).toBe(true); expect(p.ze).toBe(27)
    const n = anwenden(s, 'talent', 'Klettern', 6)!
    expect(n.held.talente[0].taw).toBe(6); expect(n.held.talente[0].se).toBe(false); expect(n.apFrei).toBe(1000 - 44)
    // Rückgängig stellt SE wieder her
    const r = zuruecknehmenLetzte(n)
    expect(r.held.talente[0]).toMatchObject({ taw: 4, se: true }); expect(r.apFrei).toBe(1000)
  })
  it('Zu wenig AP: null', () => expect(anwenden(stand(10), 'talent', 'Klettern', 5)).toBeNull())
  it('Eigenschaft: Spalte H, Maximum 1,5 × Start', () => {
    const p = plan(stand(), 'eigenschaft', 'MU', 15); expect(p.schritte[0]).toMatchObject({ spalte: 'H', kosten: 410 })
    expect(plan(stand(), 'eigenschaft', 'MU', 22).fehler).toMatch(/Maximum \(21\)/)
  })
  it('Sprache braucht eine Spalte; Maximum = Komplexität', () => {
    const s = stand(); s.held.sprachen[0].skt = null
    expect(plan(s, 'sprache', 'Garethi', 14).fehler).toMatch(/spalte/i)
    const s2 = stand(); expect(plan(s2, 'sprache', 'Garethi', 19).fehler).toMatch(/Maximum \(18\)/)
    expect(plan(s2, 'sprache', 'Garethi', 14).summe).toBe(19)
  })
})

describe('Zukauf', () => {
  it('Maxima wie im Excel-Blatt (KO 10: LeP 5, AuP 10; MU 14: MR 7; CH 15: AsP 15)', () => {
    const h = held()
    expect([zukaufMax(h, 'LeP'), zukaufMax(h, 'AuP'), zukaufMax(h, 'MR'), zukaufMax(h, 'AsP')]).toEqual([5, 10, 7, 15])
    h.eigenschaften.KO.aktuell = 11; expect(zukaufMax(h, 'LeP')).toBe(6)
  })
  it('Spalten und Kosten: Zeile = zugekaufte Punkte', () => {
    expect(plan(stand(), 'zukauf', 'LeP', 2).schritte).toMatchObject([{ auf: 1, spalte: 'H', kosten: 16 }, { auf: 2, spalte: 'H', kosten: 35 }])
    expect(plan(stand(), 'zukauf', 'AuP', 1).schritte[0]).toMatchObject({ spalte: 'E', kosten: 4 })
    expect(plan(stand(), 'zukauf', 'AsP', 1).schritte[0]).toMatchObject({ spalte: 'G', kosten: 8 })
    expect(plan(stand(), 'zukauf', 'MR', 1).schritte[0]).toMatchObject({ spalte: 'H', kosten: 16 })
  })
  it('wirkt auf abgeleitete Werte, Modifikator bleibt', () => {
    const s = stand(); const vorher = abgeleitet(s.held)
    const n = anwenden(s, 'zukauf', 'LeP', 2)!
    expect(abgeleitet(n.held).LeP).toBe(vorher.LeP + 2); expect(abgeleitet(n.held).MR).toBe(vorher.MR)
    expect((n.held.abgeleitet.LeP as { mod: number }).mod).toBe(10)
  })
  it('Grenze', () => expect(plan(stand(), 'zukauf', 'LeP', 6).fehler).toMatch(/Maximum \(5\)/))
})

describe('Aktivierung', () => {
  it('Spezialtalent: Zeile Akt. (Faktor × 5), Basistalent nicht nötig', () => {
    expect(aktivierungsKosten(stand(), 'Akrobatik')).toEqual({ kosten: 20, spalte: 'D' }) // Faktor D = 4 → 20
    expect(aktivierungsKosten(stand(), 'Akrobatik', true)).toEqual({ kosten: 15, spalte: 'C' })
    const n = aktiviereTalent(stand(), 'Akrobatik')!
    expect(n.held.talente.find(t => t.name === 'Akrobatik')?.taw).toBe(0); expect(n.apFrei).toBe(980)
    expect(aktiviereTalent(n, 'Akrobatik')).toBeNull()
    expect(zuruecknehmenLetzte(n).held.talente.some(t => t.name === 'Akrobatik')).toBe(false)
  })
})

describe('Protokoll: einzeln rückgängig', () => {
  it('nur der jeweils letzte Eintrag je Wert; ältere erst danach', () => {
    let s = stand(); s = anwenden(s, 'talent', 'Klettern', 5)!; s = anwenden(s, 'talent', 'Klettern', 6)!; s = anwenden(s, 'zauber', 'Adlerauge', 6)!
    const log = mitIds(s.log)
    expect(kannZurueck(s, log[0].id!)).toBe(false)          // später noch Klettern 5→6
    expect(kannZurueck(s, log[1].id!)).toBe(true)
    expect(kannZurueck(s, log[2].id!)).toBe(true)           // anderer Wert, unabhängig
    const n = zuruecknehmenId(s, log[1].id!)
    expect(n.held.talente[0].taw).toBe(5); expect(n.log).toHaveLength(2); expect(kannZurueck(n, log[0].id!)).toBe(true)
    expect(n.held.zauber[1].zfw).toBe(6)
  })
  it('alte Einträge ohne Id bekommen eine', () => {
    const s = { ...stand(), log: [{ t: '', text: 'alt', ap: 0 }] }
    expect(mitIds(s.log)[0].id).toBe('alt-0')
  })
})

describe('Abbau', () => {
  it('Nachteil 100 × GP, schlechte Eigenschaft 50 × GP pro Punkt (Selbststudium 75)', () => {
    expect(abbauKosten('nachteil', 5)).toBe(500); expect(abbauKosten('schlecht', 2)).toBe(100); expect(abbauKosten('schlecht', 2, true)).toBe(150)
  })
  it('Buchung und Undo', () => {
    const s = stand(); s.held.nachteile = [{ name: 'Behäbig', gp: 4 }]; s.held.schlechteEigenschaften = [{ name: 'Neugier', wert: 7, gp: 1 }]
    const a = baueAb(s, 'nachteil', 'Behäbig')!; expect(a.held.nachteile).toEqual([]); expect(a.apFrei).toBe(600)
    const b = baueAb(a, 'schlecht', 'Neugier')!; expect(b.held.schlechteEigenschaften![0].wert).toBe(6); expect(b.apFrei).toBe(550)
    expect(zuruecknehmenLetzte(b).held.schlechteEigenschaften![0].wert).toBe(7)
    expect(zuruecknehmenLetzte(zuruecknehmenLetzte(b)).held.nachteile).toEqual([{ name: 'Behäbig', gp: 4 }])
    expect(baueAb(stand(50), 'nachteil', 'Nix')).toBeNull()
  })
})

describe('SF', () => {
  it('Voraussetzungen: Eigenschaft, Talent, SF; fehlende werden gemeldet', () => {
    const h = held(); h.sf = ['Aufmerksamkeit']
    const p = pruefeVoraussetzungen('IN 12; KO 12, Klettern 5, Magiekunde min. 6, SF Aufmerksamkeit, SF Finte, Zwerge kennen', h)
    expect(p.map(x => x.status)).toEqual(['ok', 'fehlt', 'fehlt', 'ok', 'ok', 'fehlt', 'unklar'])
    expect(fehlend(p).map(x => x.hinweis)).toEqual(['KO 10, nötig 12', 'Klettern 4, nötig 5', 'SF fehlt'])
  })
  it('Preis 1./weitere', () => {
    const e = { name: 'Geländekunde', kosten: '150 AP (1.), 100 AP (je weitere) / 3 GP', ap: 150 }
    const h = held(); expect(preisVorschlag(e, h)).toMatchObject({ ap: 150 })
    h.sf = ['Geländekunde (Wald)']; expect(preisVorschlag(e, h)).toMatchObject({ ap: 100 })
    expect(preisVorschlag({ name: 'X', kosten: '200 AP', ap: 200 }, h).ap).toBe(200)
  })
  it('Verbilligung: ½, ¾, SE ½, Tabu 1½, SE + verbilligt = ¼', () => {
    const v = { verbilligt: false, akademisch: false, se: false, tabu: false }
    expect(kostenMit(200, v)).toBe(200); expect(kostenMit(200, { ...v, verbilligt: true })).toBe(100); expect(kostenMit(200, { ...v, akademisch: true })).toBe(150)
    expect(kostenMit(200, { ...v, se: true, verbilligt: true })).toBe(50); expect(kostenMit(200, { ...v, tabu: true })).toBe(300)
  })
})
