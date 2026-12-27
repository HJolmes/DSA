import { describe, expect, it } from 'vitest'
import { leseAusruestung, leseFernwaffen, leseLiturgien, leseRuestung, leseSf, leseWeiteres, sp, ueberschrieben } from './heldenblattmehr'
import { fkWert } from './calc'
import { neuerHeld } from './neu'
import { key, type Cells } from './xlsx'

const blatt = (o: Record<string, string>): Cells => new Map(Object.entries(o).map(([a, v]) => { const m = /^([A-Z]+)(\d+)$/.exec(a)!; return [key(sp(m[1]), Number(m[2])), v] }))
const bogen = { A17: 'Testbogen', D17: 'Bogen (-3)', H17: '10/20/40', M17: '(+2/+1/0)', S17: '1W+7 *', U17: '4', W17: '12', AM17: 'Bogen', AN17: '0', AO17: '0' }

describe('Heldenblatt: übrige Bereiche', () => {
  it('liest Fernkampfwaffen und rechnet den FK-Wert', () => {
    const [w] = leseFernwaffen(blatt(bogen))
    expect(w).toEqual({ name: 'Testbogen', talent: 'Bogen', be: 'BE-3', tp: '1W+7', entfernungen: '10/20/40', tpEntfernung: '+2/+1/0', laden: '4', geschosse: 12, wunden: true })
    expect(leseFernwaffen(blatt({ ...bogen, AN17: 'Testbogen' }))[0].spez).toBe(true)
    const h = neuerHeld('X').held // alle Eigenschaften 8 → FK-Basis 5
    h.kampftalente = [{ name: 'Bogen', skt: 'E', be: 'BE-3', taw: 7 }]
    expect([fkWert(h, w, 0), fkWert(h, w, 5), fkWert(h, { ...w, spez: true }, 0)]).toEqual([12, 10, 14])
  })
  it('fasst alle angelegten Rüstungsteile zusammen', () => {
    const k = { A38: 'Helm', C38: '1', D38: '1', E38: 'X', A39: 'Hemd', C39: '3', D39: '3', E39: 'X', A40: 'Schienen', C40: '1', D40: '1', A45: 'Summe', C45: '4', D45: '4', D46: '3' }
    expect(leseRuestung(blatt(k))).toEqual({ name: 'Helm + Hemd', rs: 4, be: 4, gewoehnung: 1 })
  })
  it('übernimmt nur angekreuzte SF, nicht die bloß verbilligten', () => {
    const sf = blatt({ A53: 'Aufmerksamkeit', AH51: ',Aufmerksamkeit,Finte,', A90: 'Rüstungsgewöhnung I', AE90: 'X', E90: 'Lederharnisch', M22: 'Kulturkunde', AS22: 'X', AT22: 'Kulturkunde: Mittelreich, ' })
    const za = blatt({ V106: 'Repräsentation:', Z106: 'Mag, ', V107: 'Merkmale:', Y107: 'Scha, Eign, ', Y20: '37' })
    expect(leseSf(sf, blatt({ A18: 'Bogen', R18: 'Kriegsbogen' }), za)).toEqual(['Kulturkunde: Mittelreich', 'Rüstungsgewöhnung I (Lederharnisch)', 'Waffenspezialisierung Bogen (Kriegsbogen)', 'Repräsentation Mag', 'Merkmalskenntnis Scha', 'Merkmalskenntnis Eign'])
  })
  it('meldet überschriebene Startwerte', () => {
    const t = blatt({ A14: 'Armbrust', B14: '0', A18: 'Bogen', B18: '12', A19: 'Diskus', A20: 'Dolche', B20: '4' })
    expect(ueberschrieben(t, new Set([key(2, 14), key(2, 19), key(2, 20)]), 40)).toEqual([['Bogen', 18]])
    expect(ueberschrieben(t, undefined, 40)).toEqual([])
  })
  it('überspringt Zwischentitel und Kostentabelle bei Liturgien', () => {
    expect(leseLiturgien(blatt({ H4: 'Grad 0', H5: 'Segen', I5: '0', N5: '12', H52: 'Eigene Liturgien', I52: 'Grad', H60: '5 KaP', J60: '-' })).map(x => x.name)).toEqual(['Segen'])
  })
  it('liest Ausrüstung mit Gewicht/Ort und liefert nur gefüllte Abschnitte', () => {
    expect(leseAusruestung(blatt({ A10: 'Decke', F10: '40', H10: 'Rucksack', A24: 'Laterne', L10: 'Seife' }))).toEqual(['Decke (Gewicht 40 · Rucksack)', 'Laterne', 'Seife'])
    expect(leseWeiteres({})).toEqual([])
    expect(leseWeiteres({ 'Ausrüstung': blatt({ A3: 'Mantel', L17: 'Buch' }), Personen_Abenteuer: blatt({ B36: 'A1', B37: 'A2', C37: 'Reise', A3: 'Alrik', C3: 'Schmied' }) }))
      .toEqual([{ titel: 'Kleidung', zeilen: ['Mantel'] }, { titel: 'Bücher', zeilen: ['Buch'] }, { titel: 'Freunde & Bekannte', zeilen: ['Alrik · Schmied'] }, { titel: 'Abenteuer', zeilen: ['A2 · Reise'] }])
  })
})
