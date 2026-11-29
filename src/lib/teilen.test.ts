import { describe, expect, it } from 'vitest'
import { bereinigeCode, erzeugeCode, formularZuZauber, gruppeZuKorrekturen, kombiniere, ladeZugang, LEERES_FORMULAR, speichereZugang, zauberZuFormular, type GEintrag } from './teilen'

const e = (typ: 'zauber' | 'sf', daten: any): GEintrag => ({ id: `${typ}:${daten.name}`, typ, daten, von: 'A', geaendert: 't', verlauf: [] })
describe('teilen', () => {
  it('Gruppe -> Korrekturen', () => {
    expect(gruppeZuKorrekturen([])).toBeNull()
    const k = gruppeZuKorrekturen([e('zauber', { name: 'Z1' }), e('sf', { name: 'S1', wirkung: 'w' })])!
    expect(k.zauber.map(z => z.name)).toEqual(['Z1']); expect(k.sf).toEqual([{ name: 'S1', wirkung: 'w' }])
  })
  it('eigene Korrekturen haben Vorrang vor der Gruppe', () => {
    const g = gruppeZuKorrekturen([e('zauber', { name: 'Z1', kosten: 'Gruppe' }), e('zauber', { name: 'Z2' })])!
    const m = kombiniere(g, { typ: 'korrekturen', version: 1, erstellt: '', zauber: [{ name: 'z1', kosten: 'Eigen' }] })!
    expect(m.zauber).toHaveLength(2); expect(m.zauber.find(z => z.name === 'z1')?.kosten).toBe('Eigen')
    expect(kombiniere(null, g)).toBe(g); expect(kombiniere(g, null)).toBe(g)
  })
  it('Formular -> Zauber lässt leere Felder weg (überschreibt nichts mit Leerwerten)', () => {
    const z = formularZuZauber({ ...LEERES_FORMULAR, name: ' Test ', probe: 'kl/in ff', merkmale: 'Feuer, Schaden', repraesentationen: 'Mag 5, Hex: 3', kosten: '7 AsP', schadenFormel: '2W6+ZfP*', schadenArt: 'LeP' })
    expect(z).toEqual({ name: 'Test', probe: ['KL', 'IN', 'FF'], merkmale: ['Feuer', 'Schaden'], repraesentationen: { Mag: 5, Hex: 3 }, kosten: '7 AsP', schaden: { formel: '2W6+ZfP*', art: 'LeP' } })
  })
  it('Zauber -> Formular -> Zauber ist stabil', () => {
    const z = { name: 'X', probe: ['MU', 'KL', 'CH'], komplexitaet: 'C', merkmale: ['Herrschaft'], repraesentationen: { Mag: 3 }, wirkung: 'abc' }
    expect(formularZuZauber(zauberZuFormular(z as any))).toEqual(z)
  })
  it('Zugang speichern/laden', () => {
    const m = new Map<string, string>(); const ls = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
    expect(ladeZugang(ls)).toBeNull(); speichereZugang({ url: 'u', autor: 'a' }, ls); expect(ladeZugang(ls)).toMatchObject({ autor: 'a' }); speichereZugang(null, ls); expect(ladeZugang(ls)).toBeNull()
  })
  it('zufälliger Code: 24 Zeichen, Gruppen, verschieden, ohne Verwechslungszeichen', () => {
    const a = erzeugeCode(), b = erzeugeCode()
    expect(a).toMatch(/^([A-Z2-9]{4}-){5}[A-Z2-9]{4}$/); expect(a).not.toMatch(/[01IO]/); expect(a).not.toBe(b)
    expect(erzeugeCode(n => new Uint8Array(n))).toBe('AAAA-AAAA-AAAA-AAAA-AAAA-AAAA')
  })
  it('Code-Eingabe wird bereinigt', () => {
    const c = erzeugeCode()
    expect(bereinigeCode(c.replace(/-/g, '').toLowerCase())).toBe(c); expect(bereinigeCode(` ${c} `)).toBe(c)
    expect(bereinigeCode(' u6NsmV7iYBAERJKOD35d ')).toBe('u6NsmV7iYBAERJKOD35d')
  })
})
