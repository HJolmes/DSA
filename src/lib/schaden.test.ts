import { describe, it, expect } from 'vitest'
import { parseFormel, formelText, tpKk, parseTpKk, wunden, nachRuestung, wuerfeln } from './schaden'
describe('Schaden', () => {
  it('Formeln', () => {
    expect(parseFormel('2W6 + ZfP*')).toEqual({ n: 2, s: 6, add: 0, zfp: true })
    expect(parseFormel('1W+1')).toEqual({ n: 1, s: 6, add: 1, zfp: false })
    expect(parseFormel('1W+0+1WFeuer')).toMatchObject({ n: 1, add: 0 })
    expect(parseFormel('3W6')).toEqual({ n: 3, s: 6, add: 0, zfp: false })
    expect(parseFormel('kein Schaden')).toBeNull()
    expect(formelText({ n: 2, s: 6, add: 3, zfp: false })).toBe('2W6+3')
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
