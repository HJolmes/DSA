import { abgeleitet, abgeleitetStd, effBe, eig, mitAnp } from './calc'
import { neuerHeld as neuerHeldX } from './neu'
import { describe, it, expect } from 'vitest'
import { probe, beAbzug, steigerKosten, schrittKosten, eigenschaftMax, maxWert, normProbe } from './calc'
describe('Steigerung (gegen Excel-Werte geprüft)', () => {
  it('Körperbeherrschung (D) auf 5 = 22 AP', () => expect(schrittKosten('D', 5)).toBe(22))
  it('Sinnenschärfe (D) 5→8 = 27+33+39', () => expect(steigerKosten('D', 5, 8)).toBe(99))
})
describe('Aktivierung', () => {
  it('Zeile 0 = Aktivierungskosten', () => { expect(schrittKosten('C', 0)).toBe(15); expect(schrittKosten('H', 0)).toBe(100); expect(schrittKosten('A+', 0)).toBe(5) })
})
describe('eBE', () => {
  it('Ausdrücke', () => {
    expect(beAbzug('BE', 2)).toBe(2); expect(beAbzug('BEx2', 2)).toBe(4)
    expect(beAbzug('BE-2', 2)).toBe(0); expect(beAbzug('BE-2', 5)).toBe(3); expect(beAbzug('--', 5)).toBe(0)
  })
})
describe('Probe', () => {
  it('gelungen, TaP*', () => {
    const r = probe([14, 13, 11], 5, 0, [10, 10, 10])
    expect(r.erfolg).toBe(true); expect(r.tap).toBe(5); expect(r.tapStern).toBe(5)
  })
  it('knapp misslungen', () => {
    const r = probe([14, 13, 11], 2, 0, [17, 13, 11])
    expect(r.verbraucht).toBe(3); expect(r.erfolg).toBe(false)
  })
  it('Mindestens 1 TaP* bei Erfolg', () => {
    expect(probe([14, 13, 11], 3, 0, [16, 15, 11]).tapStern).toBe(0) // 2+2 > 3
    expect(probe([14, 13, 11], 4, 0, [16, 15, 11]).tapStern).toBe(1) // 0 übrig → 1
  })
  it('negative eff. TaW senkt Eigenschaften', () => {
    const r = probe([14, 13, 11], 1, 3, [12, 12, 12])
    expect(r.werte).toEqual([12, 11, 9]) // senkung 2
  })
  it('Doppel-1 / Doppel-20', () => {
    expect(probe([5, 5, 5], 0, 0, [1, 1, 20]).erfolg).toBe(true)
    expect(probe([20, 20, 20], 10, 0, [20, 20, 3]).erfolg).toBe(false)
  })
})

describe('Maximalwerte', () => {
  it('Eigenschaft: 1,5 × Startwert aufgerundet', () => {
    expect(eigenschaftMax({ gen: 13, mod: 1 })).toBe(21)
    expect(eigenschaftMax({ gen: 11, mod: 0 })).toBe(17)
  })
  it('Eigenschaft steigern kostet Spalte H', () => expect(schrittKosten('H', 15)).toBe(410))
  it('Talent/Zauber: höchste Eigenschaft + 3', () => {
    const h = { eigenschaften: { KL: { aktuell: 15 }, IN: { aktuell: 13 }, FF: { aktuell: 12 } } } as never
    expect(maxWert(h, ['KL', 'IN', 'FF'])).toBe(18)
  })
})

describe('Probe-Einträge', () => {
  it('Zusätze werden entfernt', () => { expect(normProbe('GE+MR')).toBe('GE'); expect(normProbe(' kl ')).toBe('KL'); expect(normProbe('EIGN')).toBe('EIGN') })
})

describe('Boni und feste Werte', () => {
  it('lassen den Standard stehen und wirken auf Proben bzw. abgeleitete Werte', () => {
    const h = neuerHeldX('X').held, std = abgeleitet(h)
    const b = { ...h, anpassungen: { 'E:MU': { bonus: 2 }, 'D:LeP': { fest: 30, bonus: 1 }, 'R:BE': { bonus: -5 } } }
    expect([eig(b, 'MU'), b.eigenschaften.MU.aktuell]).toEqual([10, 8])
    expect([abgeleitet(b).LeP, abgeleitetStd(b).LeP]).toEqual([31, std.LeP])
    expect([abgeleitet(b).ATB, effBe(b)]).toEqual([std.ATB, 0])
    expect([mitAnp(undefined, 5), mitAnp({ fest: 0 }, 5), mitAnp({ bonus: -2 }, 5)]).toEqual([5, 0, 3])
  })
})
