import { describe, it, expect } from 'vitest'
import { zfpAnteil, parseFormel, formelText, tpKk, parseTpKk, wunden, nachRuestung, wuerfeln } from './schaden'
describe('Schaden', () => {
  it('Formeln', () => {
    expect(parseFormel('2W6 + ZfP*')).toEqual({ n: 2, s: 6, add: 0, zfp: 1 })
    expect(parseFormel('5W6+ZfP*/2')).toEqual({ n: 5, s: 6, add: 0, zfp: 2 })
    expect(parseFormel('1W6−2')).toEqual({ n: 1, s: 6, add: -2, zfp: 0 })
    expect(parseFormel('ZfP*')).toEqual({ n: 0, s: 6, add: 0, zfp: 1 })
    expect(zfpAnteil({ n: 5, s: 6, add: 0, zfp: 2 }, 5)).toBe(3)
    expect(parseFormel('1W+1')).toEqual({ n: 1, s: 6, add: 1, zfp: 0 })
    expect(parseFormel('1W+0+1WFeuer')).toMatchObject({ n: 1, add: 0 })
    expect(parseFormel('3W6')).toEqual({ n: 3, s: 6, add: 0, zfp: 0 })
    expect(parseFormel('kein Schaden')).toBeNull()
    expect(formelText({ n: 2, s: 6, add: 3, zfp: 0 })).toBe('2W6+3')
    expect(formelText({ n: 5, s: 6, add: 0, zfp: 2 })).toBe('5W6+ZfP*/2')
  })
  it('TP/KK', () => {
    expect(parseTpKk('11/5')).toEqual([11, 5]); expect(parseTpKk('abc')).toBeNull()
    expect(tpKk(11, 11, 5)).toBe(0); expect(tpKk(16, 11, 5)).toBe(1); expect(tpKk(15, 11, 5)).toBe(0)
    expect(tpKk(10, 11, 5)).toBe(-1)
  })
  it('Wunden bei SP über KO/2', () => {
    expect(wunden(5, 5)).toBe(0); expect(wunden(6, 5)).toBe(1); expect(wunden(10, 5)).toBe(1)
    expect(wunden(11, 5)).toBe(2); expect(wunden(0, 5)).toBe(0)
  })
  it('RS, Verschleiß', () => {
    const t = nachRuestung(23, 4, 12)
    expect(t).toMatchObject({ sp: 19, wunden: 3, ruestungVerschleiss: 2 })
    expect(nachRuestung(23, 4, 12, true).sp).toBe(23)
  })
  it('Würfel mit RNG', () => expect(wuerfeln(3, 6, () => 0.5).summe).toBe(12))
})
