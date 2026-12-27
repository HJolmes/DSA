import { describe, expect, it } from 'vitest'
import { neuerHeld } from './neu'
import { chance, gewinn } from './gewinn'
import { findeBeschreibung, parseBeschreibungen } from './beschreibung'
import { STANDARD_KAMPFTALENTE, STANDARD_TALENTE } from './standard'
import { WOFUER } from './wofuer'

describe('Was bringt das?', () => {
  it('Erfolgschance: Grenzfälle und Anstieg', () => {
    expect(chance([20, 20, 20], 0)).toBeCloseTo(99.275) // nur Doppel-/Dreifach-20 scheitert (58 von 8000)
    expect(chance([10, 10, 10], 0)).toBeCloseTo((1000 + 3 * 10) / 80) // alle ≤ 10, dazu Doppel-1 mit drittem Wurf > 10
    expect(chance([12, 12, 12], 5)).toBeGreaterThan(chance([12, 12, 12], 4))
  })
  it('rechnet den nächsten Punkt aus', () => {
    const s0 = neuerHeld('X'), t = STANDARD_TALENTE.find(x => x.name === 'Klettern')!
    const s = { ...s0, apFrei: 500, held: { ...s0.held, talente: [{ ...t, taw: 3 }] } }
    const g = gewinn(s, 'talent', 'Klettern')!
    expect(g.chance![1]).toBeGreaterThan(g.chance![0]); expect(g.ap).toBeGreaterThan(0)
    expect(gewinn(s, 'eigenschaft', 'KO')!.zeilen.join()).toMatch(/Lebensenergie|Ausdauer|Wundschwelle/)
    expect(gewinn(s, 'talent', 'gibt es nicht')).toBeNull()
  })
  it('jedes Talent ist kurz erklärt', () => { expect([...STANDARD_TALENTE, ...STANDARD_KAMPFTALENTE].filter(t => !WOFUER[t.name])).toEqual([]) })
})
describe('Beschreibungen', () => {
  const l = [
    ...parseBeschreibungen('| SF | Effekt | Kosten | Voraussetzungen |\n|---|---|---|---|\n| **Probe-SF I (ZH)** | kurz | 1 AP | KL 12 |\n| **Probe-SF II** | mehr | 1 AP | – |\n\n## Probe-SF I\n\n**Typ:** Z\n\nLanger [[x#y|Text]].\n- Punkt', 'sf'),
    ...parseBeschreibungen('| Name | GP | Haupteffekt |\n|--|--|--|\n| **Gabe I/II/III** | 1 | je Stufe |\n| **Mut (klein)** | 1 | a |\n| **Mut (groß)** | 1 | b |\n| **Begabung für [Merkmal]** | 1 | m |\n| **Begabung für [Talent/Gruppe]** | 1 | t |', 'teil')]
  it('führt Tabelle und Abschnitt zusammen', () => { expect(findeBeschreibung(l, 'sf', 'Probe-SF I (Leder)')).toMatchObject({ t: 'kurz', l: 'Langer Text.\n• Punkt', v: 'KL 12' }); expect(findeBeschreibung(l, 'sf', 'Probe-SF II')!.v).toBeUndefined() })
  it('findet Stufen, Zusätze und Begabungen', () => {
    const f = (n: string) => findeBeschreibung(l, 'teil', n)?.t
    expect([f('Gabe II'), f('Mut (groß)'), f('Mut 7'), f('Begabung für [Merkmal] X'), f('Begabung für [Talentgruppe] Y'), f('Unbekannt')]).toEqual(['je Stufe', 'b', 'a', 'm', 't', undefined])
  })
})
