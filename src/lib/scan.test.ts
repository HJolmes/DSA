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

describe('zweispaltige Buchseite (erfundene Beispieltexte)', () => {
  it('trennt Spalten und liest Aufzählungszeichen', async () => {
    const { spaltenText } = await import('./spalten')
    const w = (text: string, x0: number, x1: number) => ({ text, x0, x1 })
    const text = spaltenText([
      { y: 10, woerter: [w('Beispielzauber', 400, 700)] },
      { y: 50, woerter: [w('Probe:', 100, 180), w('KL/IN/FF', 190, 300)] },
      { y: 100, woerter: [w('©', 100, 120), w('Zauberdauer:', 125, 250), w('5', 260, 270), w('Aktionen', 275, 360), w('Rechte', 620, 700), w('Spalte', 710, 780)] },
      { y: 140, woerter: [w('©', 100, 120), w('Kosten:', 125, 200), w('4', 210, 220), w('AsP', 225, 260), w('|', 505, 510), w('mehr', 620, 700), w('Text', 710, 780)] },
    ])
    expect(text.split('\n').slice(0, 4)).toEqual(['Beispielzauber', 'Probe: KL/IN/FF', '© Zauberdauer: 5 Aktionen', '© Kosten: 4 AsP'])
    expect(text).toContain('Rechte Spalte')
    const z = parseZauberScan(text)
    expect(z).toMatchObject({ name: 'Beispielzauber', probe: 'KL/IN/FF', dauer: '5 Aktionen', kosten: '4 AsP' })
  })
  it('Probe mit freier Eigenschaft und Name vor „Probe“', () => {
    expect(probeAus('KL/CH/EIGENSCHAFT')).toBe('KL/CH/EIGENSCHAFT')
    expect(parseZauberScan('hr -\nBeispiel Zauber /\nProbe: MU/IN/FF (+MR)\n© Kosten: 7 AsP © Zielobjekt: Einzelperson').name).toBe('Beispiel Zauber')
    expect(parseZauberScan('x\nBeispiel\nProbe: MU/IN/FF\n© Kosten: 7 AsP © Zielobjekt: Einzelperson, freiwillig © Reichweite: Berührung')).toMatchObject({ kosten: '7 AsP', ziel: 'Einzelperson, freiwillig', reichweite: 'Berührung' })
  })
})

describe('Erkennungsmüll am Wertende', () => {
  it('putze entfernt Reste der Nachbarspalte, behält Einheiten', async () => {
    const { putze } = await import('./scan')
    expect(putze('Berührung > Wi')).toBe('Berührung')
    expect(putze('5 Aktionen x')).toBe('5 Aktionen')
    expect(putze('ZfP* Aktionen Ba')).toBe('ZfP* Aktionen')
    expect(putze('4 AsP ä +12')).toBe('4 AsP')
    expect(putze('1 KR')).toBe('1 KR')
    expect(putze('ZfP* mal 2')).toBe('ZfP* mal 2')
  })
})
