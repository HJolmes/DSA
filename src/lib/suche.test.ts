import { describe, expect, it } from 'vitest'
import { neuerHeld } from './neu'
import { sammle, sammleRegeln, suche } from './suche'
import type { Regeldaten } from './regeln'

const s0 = neuerHeld('X')
const s = { ...s0, held: { ...s0.held, sf: ['Finte'], ausruestung: ['Seil', 'Laterne'], talente: [{ group: 'Körperlich', name: 'Klettern', probe: ['MU', 'GE', 'KK'] as ['MU', 'GE', 'KK'], be: 'BEx2', taw: 7, skt: 'D' as const }] } }
const ort = (q: string) => suche(sammle(s), q).map(t => `${t.tab}/${t.karte}/${t.name}/${t.wert}`)

describe('Suche über alles', () => {
  it('nennt Wert und Fundort', () => {
    expect(ort('klett')).toEqual(['Talente/Körperliche Talente/Klettern/7'])
    expect(ort('laterne')[0]).toBe('Bogen/Besitz & Rüstung/Laterne/')
    expect(ort('Finte')).toEqual(['Bogen/Sonderfertigkeiten/Finte/'])
  })
  it('Kürzel zuerst, Umlaute egal, Zahlen nur als ganzer Wert', () => {
    expect(ort('ge')[0]).toMatch(/Gewandtheit/)
    expect(ort('korperkraft')[0]).toMatch(/Körperkraft/)
    expect(ort('klettern 7')).toHaveLength(1); expect(ort('klettern 1')).toHaveLength(0); expect(ort('  ')).toEqual([])
  })
  it('Regeldaten nur, was der Held nicht hat, hinter Eigenem', () => {
    const r = { zauber: [], sf: ['Finte', 'Finte II'].map(name => ({ name, kategorie: '', kosten: '200 AP', ap: 200, voraussetzungen: '', effekt: '' })) } as unknown as Regeldaten
    expect(suche([...sammleRegeln(s, r), ...sammle(s)], 'finte').map(t => t.name)).toEqual(['Finte', 'Finte II'])
  })
})
