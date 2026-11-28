import { describe, it, expect } from 'vitest'
import { zusammenfuehren, istKorrekturen, type Korrekturen } from './korrekturen'
import type { Regeldaten } from './regeln'

const vault = (): Regeldaten => ({ typ: 'regeldaten', version: 'x', geladen: '', quelle: '', sf: [], zauber: [
  { name: 'TESTBLITZ', alternativ: 'BLITZBANN', probe: ['KL', 'IN', 'GE'], komplexitaet: 'B', merkmale: ['Einfluss'], kosten: '4 AsP', dauer: '1 Aktion', reichweite: 'ZfW Schritt', wirkungsdauer: 'ZfW/2 Aktionen', ziel: 'Einzelwesen', repraesentationen: { Mag: 6 }, quelle: 'LC S. 49', wirkung: 'Vault-Text' },
] })
const korr = (): Korrekturen => ({ typ: 'korrekturen', version: 1, erstellt: '', zauber: [
  { name: 'Testblitz Blitzbann', wirkungsdauer: 'ZfP* Aktionen', probeZusatz: '+MR', quelle: 'Buch S. 25' },
  { name: 'Nur im Buch', probe: ['MU', 'KL', 'IN'], komplexitaet: 'C' },
] })

describe('SF-Korrekturen', () => {
  it('werden mit in den Bestand übernommen, auch ohne Zauber', () => {
    const k: Korrekturen = { typ: 'korrekturen', version: 1, erstellt: '', zauber: [], sf: [{ name: 'Astrale Meditation', wirkung: 'Testtext', quelle: 'Buch S. 1' }] }
    expect(zusammenfuehren(null, k)!.sfKorrekturen).toEqual(k.sf)
    expect(zusammenfuehren(vault(), k)!.sfKorrekturen).toHaveLength(1)
  })
})
describe('Korrekturen', () => {
  it('erkennt das Format', () => { expect(istKorrekturen(korr())).toBe(true); expect(istKorrekturen({})).toBe(false) })
  it('überschreibt feldweise, behält übrige Vault-Werte', () => {
    const r = zusammenfuehren(vault(), korr())!
    const z = r.zauber.find(x => x.name === 'TESTBLITZ')!
    expect(z.wirkungsdauer).toBe('ZfP* Aktionen'); expect(z.kosten).toBe('4 AsP'); expect(z.probeZusatz).toBe('+MR')
    expect(z.quelle).toBe('Buch S. 25'); expect(z.buch).toBe(true); expect(z.name).toBe('TESTBLITZ')
  })
  it('ergänzt Zauber, die nur im Buch stehen', () => {
    const r = zusammenfuehren(vault(), korr())!
    expect(r.zauber.map(x => x.name)).toEqual(['Nur im Buch', 'TESTBLITZ'])
  })
  it('funktioniert ohne Vault-Daten', () => expect(zusammenfuehren(null, korr())!.zauber).toHaveLength(2))
  it('ohne Korrekturen unverändert', () => { const v = vault(); expect(zusammenfuehren(v, null)).toBe(v) })
})
