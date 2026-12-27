import { describe, expect, it } from 'vitest'
import { neuerHeld } from './neu'
import { hatSf, leseSfListe, sfAngebot } from './sfliste'
import { aktiviereKampftalent, zuruecknehmenLetzte } from './steigerung'
import { aktualisiere } from './aktualisieren'
import { key, spalte } from './xlsx'
import type { Regeldaten } from './regeln'

const zellen = (o: Record<string, string>) => new Map(Object.entries(o).map(([k, v]) => { const m = /([A-Z]+)(\d+)/.exec(k)!; return [key(spalte(m[1]), Number(m[2])), v] as const }))
describe('SF-Liste aus dem Excel-Bogen', () => {
  const l = leseSfListe(zellen({ A50: 'Nahkampf', A53: 'Test-SF A', C53: 'x', AC53: '2', A54: 'ohne Preis', M34: 'Magische', M37: 'Test-SF B', AR37: '2', M38: 'Test-SF B' }), zellen({ FG4: 'Test-SF A', FH4: '75', FG5: 'Test-SF B', FH5: '80' }), 'Tabellen_Andere!$FG$4:$FO$239')
  it('liest Name, Gruppe und Preis samt Verbilligung', () => { expect(l).toEqual([{ n: 'Test-SF A', g: 'Nahkampf', ap: 38 }, { n: 'Test-SF B', g: 'Magisch', ap: 80 }]) })
  it('Preis aus dem Bogen geht vor, beide Quellen erscheinen einmal', () => {
    const h = { ...neuerHeld('X').held, sfListe: l }, e = (name: string) => ({ name, kategorie: '', kosten: '100 AP', ap: 100, voraussetzungen: '', effekt: '' })
    const a = sfAngebot(h, { zauber: [], sf: [e('Test-SF B'), e('Test-SF C')] } as unknown as Regeldaten)
    expect(a.map(x => [x.name, x.excel ?? x.ap])).toEqual([['Test-SF A', 38], ['Test-SF B', 80], ['Test-SF C', 100]])
  })
  it('erkennt vorhandene SF mit Zusatz', () => {
    const h = { ...neuerHeld('X').held, sf: ['Gewöhnung I (Leder)', 'Kunde: Land'] }
    expect([hatSf(h, 'Gewöhnung I'), hatSf(h, 'Kunde'), hatSf(h, 'Gewöhnung')]).toEqual([true, true, false])
  })
})
it('Kampftalent aktivieren, zurücknehmen und beim Aktualisieren behalten', () => {
  const s0 = neuerHeld('X'), s = { ...s0, apFrei: 500, held: { ...s0.held, kampftalente: [] } }
  const n = aktiviereKampftalent(s, 'Bogen')!
  expect(n.held.kampftalente[0]).toMatchObject({ name: 'Bogen', taw: 0 }); expect(n.apFrei).toBeLessThan(500)
  expect(aktiviereKampftalent(n, 'Bogen')).toBeNull()
  const z = zuruecknehmenLetzte(n); expect([z.apFrei, z.held.kampftalente.length]).toEqual([500, 0])
  expect(aktualisiere(n, s).stand.held.kampftalente.map(x => x.name)).toEqual(['Bogen'])
})
