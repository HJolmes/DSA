import { describe, expect, it } from 'vitest'
import { anhebungKosten, artVon, bindungKosten, endwert, leererVertrauter, pruefe, ritualeGelernt, ritualKosten, vertrautenAp, vertrautenGp, zukaufKosten } from './begleiter'
import { BEGLEITER_KATALOG, VERTRAUTENARTEN } from './begleiterdaten'
import type { Held } from './types'

const held = (ap: number, vorteile: string[] = []) => ({ apGesamt: ap, vorteile }) as Held
const hund = () => ({ ...leererVertrauter(), art: 'Hund' })

describe('Vertrautentier (Excel-Regeln)', () => {
  it('Tabellen sind vollständig', () => {
    expect(VERTRAUTENARTEN).toHaveLength(14)
    expect(BEGLEITER_KATALOG.length).toBeGreaterThan(200)
  })
  it('Anheben: 2 AP je Punkt, über dem Höchstwert 2 bis Max + 5 darüber; LE/AE 5, AU 2', () => {
    const baer = artVon('Bär')!
    expect(anhebungKosten(baer, 'MU', 2)).toBe(4)
    expect(anhebungKosten(baer, 'MU', 9)).toBe(2 * 7 + 5 * 2) // Start 10, Max 17
    expect(anhebungKosten(baer, 'LE', 2)).toBe(10)
    expect(anhebungKosten(baer, 'AU', 3)).toBe(6)
  })
  it('Bindungskosten: Grundpreis + Anheben; Machtvoller Vertrauter 120 (Bär 200)', () => {
    const v = { ...hund(), verbindung: { MU: 2 } }
    expect(bindungKosten(v)).toBe(80 + 4)
    expect(bindungKosten({ ...v, macht: true })).toBe(120 + 4)
    expect(bindungKosten({ ...leererVertrauter(), art: 'Bär', macht: true })).toBe(200)
  })
  it('Zukauf mit Spalte F der Steigerungstabelle', () => {
    expect(zukaufKosten({ ...hund(), zukauf: { KK: 2 } }, 'KK')).toBe(85 + 95) // 8 → 10: Schritte 9 und 10
    expect(zukaufKosten({ ...hund(), verbindung: { LE: 1 }, zukauf: { LE: 1 } }, 'LE')).toBe(14) // LE zählt ab Anheben-Wert
    expect(zukaufKosten({ ...hund(), zukauf: { MR: 2 } }, 'MR')).toBe(6 + 14)
    expect(zukaufKosten({ ...hund(), zukauf: { AE: 2 } }, 'AE')).toBe(0) // AE nicht zukaufbar
  })
  it('Vertrauten-AP: ein Viertel der Gesamt-AP, minus Zukäufe und Rituale', () => {
    const v = { ...hund(), zukauf: { KK: 1 }, rituale: ['Tarnung', 'Zwiegespräch'] }
    const ap = vertrautenAp(held(2000), v)
    expect(ap.gesamt).toBe(500)
    expect(ap.gesteigert).toBe(85 + 15)
    expect(ap.guthaben).toBe(500 - 100)
  })
  it('Rituale: Zwiegespräch gratis, Krötenschlag bei Kröte gratis, Erster unter Gleichen 10 bei Macht', () => {
    expect(ritualKosten(hund(), 'Zwiegespräch')).toBe(0)
    expect(ritualKosten({ ...hund(), art: 'Kröte' }, 'Krötenschlag')).toBe(0)
    expect(ritualKosten(hund(), 'Krötenschlag')).toBe(50)
    expect(ritualKosten(hund(), 'Erster unter Gleichen')).toBe(20)
    expect(ritualKosten({ ...hund(), macht: true }, 'Erster unter Gleichen')).toBe(10)
    expect(ritualeGelernt({ ...hund(), rituale: ['Tarnung'] })).toEqual(['Tarnung', 'Zwiegespräch'])
  })
  it('Fehlermeldungen wie im Excel', () => {
    const baer = { ...leererVertrauter(), art: 'Bär' }
    expect(pruefe({ ...baer, verbindung: { MU: 9 } }).wert.MU).toBe('Maximalwert überschritten')
    expect(pruefe({ ...baer, macht: true, verbindung: { MU: 9 } }).wert.MU).toBeUndefined()
    expect(pruefe({ ...baer, verbindung: { LE: 4 } }).wert.LE).toBe('Maximal 3 Punkte anheben')
    expect(pruefe({ ...baer, zukauf: { MU: 20 } }).wert.MU).toBe('Gesamtwert zu hoch')
    expect(pruefe({ ...baer, verbindung: { MU: 7, KL: 5, IN: 5, CH: 5 } }).global).toContain('Maximal 20 Punkte für Anhebung')
  })
  it('Endwert und GP', () => {
    expect(endwert({ ...hund(), verbindung: { MU: 1 }, zukauf: { MU: 2 } }, 'MU')).toBe(10)
    expect(endwert(leererVertrauter(), 'MU')).toBeNull()
    expect(vertrautenGp({ ...hund(), rituale: ['Tarnung'] })).toBe(4 + 1)
  })
})

describe('Excel-Import des Vertrauten', () => {
  it('liest Art, Anheben, Zukauf und Rituale', async () => {
    const { key } = await import('./xlsx')
    const { leseBegleiter, leseVertrauter } = await import('./begleiterimport')
    const c = new Map<string, string>([
      [key(1, 111), 'Hund'], [key(1, 117), 'Rex'], [key(2, 152), 'x'], [key(3, 119), '2'], [key(7, 126), '1'], [key(7, 127), '3'],
      [key(1, 151), 'Zwiegespräch'], [key(2, 151), 'x'], [key(1, 152), 'Dinge aufspüren'], [key(1, 153), 'Tarnung'], [key(7, 153), 'x'], [key(1, 154), 'Hexe finden'],
    ])
    const v = leseVertrauter(c, 'Machtvoller Vertrauter, Adlig')!
    expect(v).toMatchObject({ art: 'Hund', name: 'Rex', macht: true, verbindung: { MU: 2 }, zukauf: { KK: 1, LE: 3 }, rituale: ['Tarnung'], gratis: ['Zwiegespräch', 'Dinge aufspüren'] })
    expect(leseVertrauter(new Map(), '')).toBeNull()
    const au = new Map<string, string>([[key(1, 52), 'Blitz'], [key(2, 52), 'Reitpferd'], [key(1, 53), 'Fido'], [key(2, 53), 'Gibtsnicht']])
    expect(leseBegleiter(au)).toEqual([{ name: 'Blitz', art: 'Reitpferd' }, { name: 'Fido', art: '', notizen: 'Gibtsnicht' }])
  })
})
