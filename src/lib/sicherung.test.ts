import { describe, expect, it } from 'vitest'
import { MIN_ABSTAND_MS, WARTEZEIT_MS, ladeBasis, pruefsumme, speichereBasis, wartezeit, zielVon } from './sicherung'
import { STANDARD_URL } from './teilen'

describe('Online-Sicherung (Client)', () => {
  it('Drosselung: mindestens 30 s nach der Änderung, höchstens alle 3 Minuten', () => {
    expect(wartezeit(0, 1_000_000)).toBe(WARTEZEIT_MS)
    expect(wartezeit(1_000_000, 1_010_000)).toBe(MIN_ABSTAND_MS - 10_000)
    expect(wartezeit(1_000_000, 1_000_000 + MIN_ABSTAND_MS)).toBe(WARTEZEIT_MS)
  })
  it('Prüfsumme unterscheidet Stände', () => {
    expect(pruefsumme('abc')).toBe(pruefsumme('abc'))
    expect(pruefsumme('abc')).not.toBe(pruefsumme('abd'))
  })
  it('Basis je Code wird gemerkt', () => {
    const m = new Map<string, string>(); const ls = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
    speichereBasis('A', '2026-01-01T00:00:00.000Z', ls); expect(ladeBasis('A', ls)).toBe('2026-01-01T00:00:00.000Z'); expect(ladeBasis('B', ls)).toBe('')
  })
  it('Ziel: Standard-Adresse, wenn kein Zugang eingerichtet ist', () => {
    expect(zielVon(null, 'Henning')).toEqual({ url: STANDARD_URL, autor: 'Henning', admin: undefined })
    expect(zielVon({ url: 'https://x', autor: 'A', admin: 'k' }).admin).toBe('k')
  })
})
