import { describe, it, expect } from 'vitest'
import { tapVerteilung, wuerfelVerteilung, modellAusEintrag, erwartung, kostenAusText } from './schadenmodell'
import { schlageVor } from './vorschlag'
import { plan, anwenden, traegeSfNach, korrigiereKonto, zuruecknehmenLetzte, kannZurueck, mitIds } from './steigerung'
import { abgeleitet } from './calc'
import type { Regeldaten, ZauberEintrag } from './regeln'
import type { Held, Spielstand } from './types'

const att = (v: number) => ({ aktuell: v, gen: v - 1, mod: 1, zukauf: 0 })
const held = (): Held => ({
  name: 'Arion', spieler: '', rasse: '', kultur: '', profession: '', geschlecht: '', tsatag: '', groesse: '', gewicht: '', haar: '', augen: '', sozialstatus: 0,
  eigenschaften: { MU: att(14), KL: att(15), IN: att(13), CH: att(15), FF: att(12), GE: att(11), KO: att(10), KK: att(11) },
  apGesamt: 0, vorteile: [], nachteileText: '', talente: [], sprachen: [], kampftalente: [],
  zauber: [
    { name: 'Ignifaxius Flammenstrahl', zfw: 7, skt: 'B', haus: true, merkmal: 'Scha', probe: ['KL', 'FF', 'KO'] },
    { name: 'Fulminictus Donnerkeil', zfw: 10, skt: 'B', haus: true, merkmal: 'Scha', probe: ['IN', 'GE', 'KO'] },
    { name: 'Corpofrigo Kälteschock', zfw: 8, skt: 'B', haus: false, merkmal: 'Eigenschaft, Elementar (Eis)', probe: ['CH', 'GE', 'KO'] },
    { name: 'Ignisphaero Feuerball', zfw: 10, skt: 'C', haus: false, merkmal: 'Scha', probe: ['MU', 'IN', 'KO'] },
  ],
  sf: [], waffen: [], ruestung: { name: '-', rs: 0, be: 0, gewoehnung: 0 }, geld: { D: 0, S: 0, H: 0, K: 0 }, ausruestung: [],
  abgeleitet: { LeP: { bogen: 26, mod: 10 }, AuP: { bogen: 28, mod: 10 }, AsP: { bogen: 59, mod: 38 }, MR: { bogen: 6, mod: -2 }, INI: { bogen: 10, mod: 0 }, AT: { bogen: 7, mod: 0 }, PA: { bogen: 7, mod: 0 }, FK: { bogen: 9, mod: 0 }, Wundschwelle: 5 },
  begabungen: { talente: [], gruppen: [], zauber: [], merkmale: ['Scha'] },
})
const stand = (ap = 1000): Spielstand => ({ version: 1, held: held(), apFrei: ap, apAusgegeben: 0, log: [], status: { lep: 26, aup: 28, asp: 59, wunden: 0 } })
const e = (name: string, kosten: string, schaden: ZauberEintrag['schaden'], probe: string[], merk = ['Schaden']): ZauberEintrag =>
  ({ name, probe, komplexitaet: 'C', merkmale: merk, kosten, dauer: '', reichweite: '', wirkungsdauer: '', ziel: '', repraesentationen: {}, quelle: 'Buch', wirkung: '', schaden, buch: true })
const regeln = (): Regeldaten => ({ typ: 'regeldaten', version: 'x', geladen: '', quelle: '', sf: [], zauber: [
  e('Ignifaxius Flammenstrahl', 'Anzahl der TP in AsP', { formel: '1W6', art: 'LeP', wuerfelMaxZfw: true }, ['KL', 'FF', 'KO']),
  e('Fulminictus Donnerkeil', '1 AsP pro zugefügtem Schadenspunkt; nie mehr SP als AsP', { formel: '2W6+ZfP*', art: 'direkt', ignoriertRs: true }, ['IN', 'GE', 'KO']),
  e('Corpofrigo Kälteschock', '9 AsP', { formel: 'ZfP*', art: 'AuP' }, ['CH', 'GE', 'KO'], ['Eigenschaft']),
  e('Ignisphaero Feuerball', '21 AsP plus 1W6 LeP plus 1 Punkt Erschöpfung', { formel: '5W6+ZfP*/2', art: 'LeP' }, ['MU', 'IN', 'KO']),
] })
const modell = (n: string) => modellAusEintrag(regeln().zauber.find(z => z.name.startsWith(n))!)!

describe('Gegenprobe 300 AP (Arion)', () => {
  it('Einzelkosten: Ignifaxius 7→11 = 48, Fulminictus 10→13 = 47, Corpofrigo 8→10 = 47, AsP +5 = 153; Summe 295', () => {
    const s = stand(300)
    const k = [plan(s, 'zauber', 'Ignifaxius Flammenstrahl', 11).summe, plan(s, 'zauber', 'Fulminictus Donnerkeil', 13).summe, plan(s, 'zauber', 'Corpofrigo Kälteschock', 10).summe, plan(s, 'zukauf', 'AsP', 5).summe]
    expect(k).toEqual([48, 47, 47, 153]); expect(k.reduce((a, b) => a + b, 0)).toBe(295)
  })
  it('AsP-Zukauf: Spalte G, Max CH 15, wirkt mit, Modifikator bleibt', () => {
    const s = stand(300); const p = plan(s, 'zukauf', 'AsP', 5)
    expect(p.schritte.map(x => x.spalte)).toEqual(['G', 'G', 'G', 'G', 'G']); expect(p.info?.max).toBe(15)
    const n = anwenden(s, 'zukauf', 'AsP', 5)!
    expect(abgeleitet(n.held).AsP).toBe(abgeleitet(s.held).AsP + 5); expect((n.held.abgeleitet.AsP as { mod: number }).mod).toBe(38)
    expect(n.apFrei).toBe(147)
  })
})

describe('SF nachtragen, AP-Konto', () => {
  it('SF ohne AP-Abzug, Protokoll, Doppelt abgelehnt, Undo', () => {
    let s = stand(500)
    s = traegeSfNach(s, 'Konzentrationsstärke', '200 AP bereits bezahlt')!
    expect(s.held.sf).toContain('Konzentrationsstärke'); expect(s.apFrei).toBe(500); expect(s.apAusgegeben).toBe(0)
    expect(s.log[0].text).toMatch(/nachgetragen/); expect(traegeSfNach(s, 'konzentrationsstärke')).toBeNull()
    const r = zuruecknehmenLetzte(s); expect(r.held.sf).toEqual([]); expect(r.apFrei).toBe(500)
  })
  it('Konto korrigieren mit Protokoll, rückgängig nur als jüngster Eintrag', () => {
    let s = stand(300)
    s = korrigiereKonto(s, 450, 1200, 'Nachtrag')!
    expect([s.apFrei, s.apAusgegeben]).toEqual([450, 1200]); expect(s.log[0].text).toMatch(/300 → 450.*0 → 1200/)
    expect(korrigiereKonto(s, 450, 1200)).toBeNull()
    const s2 = anwenden(s, 'zukauf', 'LeP', 1)!
    expect(kannZurueck(s2, mitIds(s2.log)[0].id!)).toBe(false)
    const r = zuruecknehmenLetzte(zuruecknehmenLetzte(s2))
    expect([r.apFrei, r.apAusgegeben]).toEqual([300, 0])
  })
})

describe('Schadensmodell (Buchwerte aus Korrekturen)', () => {
  it('Kosten aus Text', () => {
    expect(kostenAusText('1 AsP pro zugefügtem Schadenspunkt; nie mehr')).toEqual({ proPunkt: 1 })
    expect(kostenAusText('Anzahl der TP in AsP')).toEqual({ proPunkt: 1 })
    expect(kostenAusText('21 AsP plus 1W6 LeP')).toEqual({ fix: 21 }); expect(kostenAusText('9 AsP')).toEqual({ fix: 9 })
  })
  it('Würfelverteilung', () => { const d = wuerfelVerteilung(2, 6); expect([...d.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1); expect(d.get(7)).toBeCloseTo(6 / 36) })
  it('Probenverteilung: Erwartung steigt mit ZfW', () => {
    const a = tapVerteilung([13, 11, 10], 8), b = tapVerteilung([13, 11, 10], 12)
    expect(b.pErfolg).toBeGreaterThan(a.pErfolg); expect(b.eTap).toBeGreaterThan(a.eTap)
  })
  it('Fulminictus: 2W6 + ZfP*, Rüstung egal, ca. 1 AsP je Schaden', () => {
    const m = modell('Fulminictus'); const w = [13, 11, 10]
    const x = erwartung(m, w, 10, 0), y = erwartung(m, w, 10, 6), v = tapVerteilung(w, 10)
    expect(x.schaden).toBeCloseTo(v.pErfolg * 7 + v.eTap, 6); expect(y.schaden).toBeCloseTo(x.schaden, 9)
    expect(x.asPProSchaden).toBeCloseTo(1, 6)
  })
  it('Ignifaxius: ZfW Würfel, Rüstung mindert', () => {
    const m = modell('Ignifaxius'); const w = [15, 12, 10]
    const x = erwartung(m, w, 7, 0), y = erwartung(m, w, 7, 4)
    expect(x.schaden).toBeCloseTo(tapVerteilung(w, 7).pErfolg * 3.5 * 7, 6); expect(y.schaden).toBeLessThan(x.schaden)
  })
  it('AsP-Vorrat begrenzt Würfel (Ignifaxius) und Punkte (Fulminictus), Festkosten über Vorrat: kein Wirken', () => {
    const w = [15, 12, 10], ig = modell('Ignifaxius')
    const frei = erwartung(ig, w, 20, 0), knapp = erwartung(ig, w, 20, 0, 0, 14)
    const pe = tapVerteilung(w, 20).pErfolg
    expect(knapp.schaden).toBeLessThan(frei.schaden)
    expect(knapp.schaden).toBeGreaterThanOrEqual(pe * 3.5 * 2 - 1e-9)   // 2 Würfel (max. 12 TP) sind mit 14 AsP immer möglich
    expect(knapp.schaden).toBeLessThanOrEqual(pe * 14)                  // nie mehr als der AsP-Vorrat
    const fu = modell('Fulminictus'); expect(erwartung(fu, [13, 11, 10], 10, 0, 0, 5).schaden).toBeLessThanOrEqual(5)
    expect(erwartung(modell('Ignisphaero'), [14, 13, 10], 10, 0, 0, 20).schaden).toBe(0)
  })
  it('Corpofrigo: SP(A) = ZfP*, ohne Rüstung, 9 AsP', () => {
    const m = modell('Corpofrigo'); const w = [15, 11, 10]
    const x = erwartung(m, w, 8, 5); expect(x.schaden).toBeCloseTo(tapVerteilung(w, 8).eTap, 9); expect(x.kosten).toBe(9)
  })
  it('Ignisphaero: 5W6 + ZfP*/2, 21 AsP, Rüstung mindert', () => {
    const m = modell('Ignisphaero'); const x = erwartung(m, [14, 13, 10], 10, 0), y = erwartung(m, [14, 13, 10], 10, 5)
    expect(x.kosten).toBe(21); expect(y.schaden).toBeLessThan(x.schaden); expect(x.schaden).toBeGreaterThan(10)
  })
  it('Vault-Modell ist als Vault gekennzeichnet', () => {
    const v = { ...regeln().zauber[0], buch: false }
    expect(modellAusEintrag(v)!.quelle).toBe('Vault')
  })
})

describe('Steigerungsvorschlag', () => {
  it('hält das Budget ein, Kosten entsprechen den Plänen, Rest stimmt', () => {
    const s = stand(300); const v = schlageVor(s, regeln(), 300, { schaden: 50, asp: 50 })
    expect(v.summe).toBeLessThanOrEqual(300); expect(v.rest).toBe(300 - v.summe)
    for (const z of v.zeilen.filter(x => x.art === 'zauber')) expect(plan(s, 'zauber', z.name, z.bis!).summe).toBe(z.kosten)
    const asp = v.zeilen.find(x => x.art === 'zukauf'); expect(asp).toBeTruthy(); expect(asp!.kosten).toBe(plan(s, 'zukauf', 'AsP', asp!.bis!).summe)
    expect(v.zeilen.every(z => z.apProEffekt > 0 && Number.isFinite(z.apProEffekt))).toBe(true)
  })
  it('nur AsP: 153 AP für +5 bei 160 Budget', () => {
    const v = schlageVor(stand(300), regeln(), 160, { asp: 1 })
    expect(v.zeilen).toHaveLength(1); expect(v.zeilen[0]).toMatchObject({ bis: 5, kosten: 153 }); expect(v.zeilen[0].apProEffekt).toBeCloseTo(30.6, 5)
  })
  it('nur Schaden ohne Regeldaten: Hinweis statt Absturz', () => {
    const v = schlageVor(stand(300), null, 300, { schaden: 1 }); expect(v.zeilen).toEqual([]); expect(v.hinweise[0]).toMatch(/keine Schadenszauber/)
  })
})
