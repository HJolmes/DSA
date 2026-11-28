import { describe, it, expect } from 'vitest'
import { parseZauber, parseSfTabellen, frontmatter, dedupSf, gleicherZauber } from './regeln'

const ZAUBER = `---
typ: zauber
name: TESTZAUBER
alternativname: Probezauber
probe: KL/IN/FF
komplexität: C
merkmale:
  - Schaden
  - Elementar (Feuer)
kosten: "4 AsP (Sch: 3 AsP)"
zauberdauer: 2 Aktionen
zielobjekt: Einzelwesen
reichweite: 7 Schritt
wirkungsdauer: augenblicklich
repräsentationen:
  Mag: 5
  Dru: 2
quelle: LC
seite: 12
---

# TESTZAUBER

## Wirkung

Schaden: 2W6 + ZfP* SP.

## Varianten
- egal
`
const SF = `## Allgemeine Sonderfertigkeiten

| SF | Effekt | Kosten | Voraussetzungen |
|----|--------|--------|-----------------|
| **Testkunde** | Bonus +3 | 150 AP (1.), 100 AP (weitere) / 3 GP | KO 12 |

## Magische Sonderfertigkeiten

| SF | Voraussetzungen | AP-Kosten | Typ | Quelle |
|---|---|---|---|---|
| Testmeditation | IN 13 | 100 | ZH | X S. 1 |
| Testkunde | doppelt | 50 | Z | X |
`
describe('Regeldaten-Parser', () => {
  it('Frontmatter inkl. Listen und verschachtelte Werte', () => {
    const { fm } = frontmatter(ZAUBER)
    expect(fm.merkmale).toEqual(['Schaden', 'Elementar (Feuer)'])
    expect(fm['repräsentationen']).toEqual({ Mag: '5', Dru: '2' })
  })
  it('Zauber', () => {
    const z = parseZauber(ZAUBER)!
    expect(z.name).toBe('TESTZAUBER'); expect(z.probe).toEqual(['KL', 'IN', 'FF'])
    expect(z.komplexitaet).toBe('C'); expect(z.kosten).toBe('4 AsP (Sch: 3 AsP)')
    expect(z.repraesentationen.Mag).toBe(5); expect(z.wirkung).toBe('Schaden: 2W6 + ZfP* SP.')
    expect(z.quelle).toBe('LC S. 12')
  })
  it('kein Zauber -> null', () => expect(parseZauber('# nichts')).toBeNull())
  it('SF-Tabellen mit unterschiedlichen Spalten, Kategorie und AP', () => {
    const l = parseSfTabellen(SF)
    expect(l).toHaveLength(3)
    expect(l[0]).toMatchObject({ name: 'Testkunde', kategorie: 'Allgemeine Sonderfertigkeiten', ap: 150, voraussetzungen: 'KO 12' })
    expect(l[1]).toMatchObject({ name: 'Testmeditation', ap: 100, typ: 'ZH', voraussetzungen: 'IN 13' })
    expect(dedupSf(l).map(x => x.name)).toEqual(['Testkunde', 'Testmeditation'])
  })
})

describe('Namensabgleich', () => {
  it('Heldenbogen-Name mit Zusatz', () => {
    expect(gleicherZauber('Fulminictus Donnerkeil', { name: 'FULMINICTUS', alternativ: 'DONNERKEIL' })).toBe(true)
    expect(gleicherZauber('Ignifaxius Flammenstrahl', { name: 'IGNIFAXIUS FLAMMENSTRAHL' })).toBe(true)
    expect(gleicherZauber('Ignisphaero Feuerball', { name: 'IGNIFAXIUS FLAMMENSTRAHL' })).toBe(false)
    expect(gleicherZauber('Balsam', { name: 'BALSAM SALABUNDE' })).toBe(true)
  })
})
