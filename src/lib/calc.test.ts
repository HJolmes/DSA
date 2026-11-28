import { describe, it, expect } from 'vitest'
import { probe, beAbzug, steigerKosten, schrittKosten } from './calc'
import type { SktCol } from './types'

const cols: SktCol[] = ['A+', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
// Auszug der Steigerungstabelle (Zeilen = Zielwert), nur für Test
const skt: Record<string, number[]> = {
  '5': [4, 6, 11, 17, 22, 28, 41, 55, 110],
  '6': [5, 7, 14, 21, 27, 34, 50, 70, 140],
  '7': [6, 8, 17, 25, 33, 41, 60, 85, 165],
  '8': [8, 10, 19, 29, 39, 48, 75, 95, 195],
  '31': [48, 50, 100, 150, 200, 250, 375, 500, 1000],
}
describe('Steigerung (gegen Excel-Werte geprüft)', () => {
  it('Körperbeherrschung (D) auf 5 = 22 AP', () => expect(schrittKosten({ skt, sktCols: cols }, 'D', 5)).toBe(22))
  it('Sinnenschärfe (D) 5→8 = 27+33+39', () => expect(steigerKosten({ skt, sktCols: cols }, 'D', 5, 8)).toBe(99))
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
