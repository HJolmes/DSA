// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { ausHeldenblatt } from './heldenblatt'

// Nur lokal ausführbar: Pfad zu einem echten Heldenblatt per Umgebungsvariable (private Daten, nicht im Repo).
const pfad = process.env.HELDENBLATT
describe.skipIf(!pfad || !existsSync(pfad))('Excel-Import', () => {
  it('liest ein echtes Heldenblatt', () => {
    const { stand } = ausHeldenblatt(new Uint8Array(readFileSync(pfad!)))
    const h = stand.held
    expect(h.eigenschaften.MU.aktuell).toBeGreaterThan(0)
    expect(h.talente.length).toBeGreaterThan(30)
    expect(h.kampftalente.length).toBeGreaterThan(3)
    expect(h.talente.filter(t => t.probe.length !== 3).map(t => t.name + ':' + t.group)).toEqual([])
    expect(h.zauber.length).toBeGreaterThan(0)
  }, 60000)
})
