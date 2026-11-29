import { describe, expect, it } from 'vitest'
import { parseSfScan, parseZauberScan, probeAus } from './scan'

const TEXT = `TESTZAUBER
Probe: KI/lN/FF
Zauberdauer: 2 Aktio-
nen
Kosten: 7 AsP
Reichweite: Berührung
Zielobjekt: Einzelperson
Wirkungsdauer: 3 Wochen
Merkmale: Herrschaft, Einfluss.
Komplexität: D
Verbreitung: Mag 5, Hex 3
Wirkung: Der Zau-
berer macht etwas. Die Wirkung hält an.
`
describe('Scan: Zauber', () => {
  it('liest Felder und glättet Silbentrennung', () => {
    expect(parseZauberScan(TEXT)).toEqual({
      name: 'TESTZAUBER', probe: 'KL/IN/FF', dauer: '2 Aktionen', kosten: '7 AsP', reichweite: 'Berührung', ziel: 'Einzelperson',
      wirkungsdauer: '3 Wochen', merkmale: 'Herrschaft, Einfluss', komplexitaet: 'D', repraesentationen: 'Mag 5, Hex 3', wirkung: 'Der Zauberer macht etwas. Die Wirkung hält an.',
    })
  })
  it('Wirkungsdauer und Wirkung werden nicht verwechselt, „Wirkung“ im Fließtext bleibt Text', () => {
    const f = parseZauberScan('X\nWirkungsdauer: 1 Tag\nWirkung: Die Wirkung endet.')
    expect(f.wirkungsdauer).toBe('1 Tag'); expect(f.wirkung).toBe('Die Wirkung endet.')
  })
  it('Nicht Erkanntes bleibt weg', () => {
    expect(parseZauberScan('nur Text ohne Labels')).toEqual({ name: 'nur Text ohne Labels' })
    expect(parseZauberScan('')).toEqual({})
  })
  it('Probe: OCR-Verwechslungen, zu wenig Eigenschaften -> Rohtext', () => {
    expect(probeAus('MU/KL/CH')).toBe('MU/KL/CH'); expect(probeAus('KI / IN / GE')).toBe('KL/IN/GE'); expect(probeAus('KL/xx')).toBe('KL/xx')
  })
  it('mehrere Labels in einer Zeile', () => {
    const f = parseZauberScan('Z\nProbe: MU/KL/CH Kosten: 3 AsP Komplexität: C')
    expect(f).toMatchObject({ probe: 'MU/KL/CH', kosten: '3 AsP', komplexitaet: 'C' })
  })
})
describe('Scan: SF', () => {
  it('Name, Kosten, Voraussetzungen, Wirkung', () => {
    const f = parseSfScan('Testkunde\nVoraussetzungen: KO 12,\nKL 10\nKosten: 150 AP\nDie Heldin kann etwas.')
    expect(f).toMatchObject({ name: 'Testkunde', kosten: '150 AP', voraussetzungen: 'KO 12, KL 10' })
    expect(f.wirkung).toContain('Die Heldin kann etwas.')
  })
})
