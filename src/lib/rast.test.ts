import { describe, expect, it } from 'vitest'
import { neuerHeld } from './neu'
import { raste, rastFormel, rastRegel, wuerfleRast } from './rast'
import { aktualisiere } from './aktualisieren'
import { anwenden } from './steigerung'
import { kaufeSf } from './steigern'
import { talentWert } from './calc'
import { VON_HAND } from './boni'
import type { Held, Spielstand } from './types'

const s0 = neuerHeld('X')
const mit = (h: Partial<Held>): Held => ({ ...s0.held, abgeleitet: { ...s0.held.abgeleitet, AsP: { bogen: 30, mod: 18 } }, ...h })
const folge = (...l: number[]) => () => l.shift()!

describe('Nachtruhe (Formeln des Excel-Bogens)', () => {
  it('Grundregel 1W6, +1 bei Probe', () => {
    const h = mit({})
    expect([rastFormel(rastRegel(h).lep), rastFormel(rastRegel(h).asp!)]).toEqual(['1W6', '1W6'])
    expect(wuerfleRast(h, 0, 0, folge(4, 8, 3, 9))).toMatchObject({ lep: 5, asp: 3 })
  })
  it('Meisterliche Regeneration KL 15 + Astrale Regeneration II = 10', () => {
    const h = mit({ leiteigenschaft: 'KL', sf: ['Meisterliche Regeneration', 'Regeneration I'], vorteile: ['Astrale Regeneration II'], anpassungen: { 'E:KL': { fest: 15 } } })
    expect(rastFormel(rastRegel(h).asp!)).toBe('10')
  })
  it('Vor- und Nachteile, nie unter 0', () => {
    const h = mit({ sf: ['Regeneration I', 'Regeneration II'], vorteile: ['Schnelle Heilung 2'], nachteileText: 'Astraler Block, Schlechte Regeneration' })
    expect([rastFormel(rastRegel(h).lep), rastFormel(rastRegel(h).asp!)]).toEqual(['1W6+1', '1W6+1'])
    expect(wuerfleRast(h, -9, 0, folge(1, 20, 1, 20)).lep).toBe(0)
  })
  it('höchstens bis zum Maximum', () => {
    const s: Spielstand = { ...s0, status: { lep: 10, aup: 1, asp: 0, wunden: 1 } }, n = raste(s, 99, 5, true)
    expect(n.status).toEqual({ lep: 12, aup: 12, asp: 5, wunden: 1 })
  })
})

describe('Aus Excel aktualisieren', () => {
  const t = (taw: number) => [{ group: 'Körperlich', name: 'Klettern', probe: ['MU', 'GE', 'KK'] as ['MU', 'GE', 'KK'], be: 'BEx2', taw, skt: 'D' as const }]
  const basis = (taw: number): Spielstand => ({ ...s0, apFrei: 500, held: { ...s0.held, talente: t(taw) } })
  const alt = kaufeSf(anwenden(basis(4), 'talent', 'Klettern', 6)!, 'Finte', 100)!
  it('setzt Gekauftes auf den neuen Bogen, AP werden abgezogen', () => {
    const r = aktualisiere(alt, basis(4))
    expect([r.stand.held.talente[0].taw, r.stand.held.sf, r.stand.apFrei, r.behalten]).toEqual([6, ['Finte'], alt.apFrei, 2])
  })
  it('zählt nicht doppelt, wenn der Bogen die Steigerung schon enthält', () => {
    const r = aktualisiere(alt, { ...basis(6), apFrei: 300 })
    expect([r.stand.held.talente[0].taw, r.stand.log.length, r.stand.apFrei]).toEqual([6, 1, 200])
    expect(aktualisiere(alt, basis(5)).stand.held.talente[0].taw).toBe(6)
    expect(aktualisiere(alt, basis(9)).stand.held.talente[0].taw).toBe(9)
  })
  it('vergleicht den Spielwert, wenn der neue Import Formelwert und Bonus trennt', () => {
    const neu = basis(1); neu.held.anpassungen = { 'T:Klettern': { bonus: 3, grund: VON_HAND } }
    const r = aktualisiere(alt, neu).stand
    expect([r.held.talente[0].taw, talentWert(r.held, r.held.talente[0])]).toEqual([3, 6])
  })
  it('behält eigene Boni, Zustand, Gruppe und Sicherung', () => {
    const a: Spielstand = { ...alt, gruppe: { code: 'c', name: 'g' }, sicherung: { code: 'x' }, status: { ...alt.status, lep: 3, wunden: 1 }, held: { ...alt.held, anpassungen: { 'E:MU': { bonus: 1 } } } }
    const r = aktualisiere(a, basis(4)).stand
    expect([r.status.lep, r.status.wunden, r.gruppe?.code, r.sicherung?.code, r.held.anpassungen]).toEqual([3, 1, 'c', 'x', { 'E:MU': { bonus: 1 } }])
    const o = aktualisiere(a, basis(4), { steigerungen: false, boni: false, zustand: false, besitz: false }).stand
    expect([o.held.talente[0].taw, o.apFrei, o.held.anpassungen, o.status.lep]).toEqual([4, 500, undefined, 12])
  })
  it('behält geänderten Besitz auf Wunsch, übrige Abschnitte kommen aus Excel', () => {
    const w = (b: string) => [{ titel: 'Sonstiger Besitz', zeilen: [b] }, { titel: 'Feinde', zeilen: [b] }]
    const a = { ...alt, held: { ...alt.held, ausruestung: ['Seil, 10 m'], weiteres: w('tool') } }, neu = basis(4); neu.held.weiteres = w('excel')
    const mit = aktualisiere(a, neu, { steigerungen: false, boni: false, zustand: false, besitz: true }).stand.held
    expect([mit.ausruestung, mit.weiteres?.map(x => x.zeilen[0])]).toEqual([['Seil, 10 m'], ['tool', 'excel']])
    expect(aktualisiere(a, neu).stand.held.weiteres?.map(x => x.zeilen[0])).toEqual(['excel', 'excel'])
  })
})
