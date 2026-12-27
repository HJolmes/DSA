import { describe, expect, it } from 'vitest'
import { trenneFormelwerte } from './formelwerte'
import { abgeleitet, beNahkampf, eig, talentWert } from './calc'
import { neuerHeld } from './neu'
import { key, spalte, type Cells, type Formeln } from './xlsx'

const k = (a: string) => { const m = /^([A-Z]+)(\d+)$/.exec(a)!; return key(spalte(m[1]), Number(m[2])) }
const blatt = (o: Record<string, string>): Cells => new Map(Object.entries(o).map(([a, v]) => [k(a), v]))
const fo = (...a: string[]) => new Map(a.map(x => [k(x), ''] as [string, string]))
const namen = { RASSE: 'Tab!$B:$C', KULTUR: 'Tab!$D:$E', PROFKAMPF: 'Prof!$A:$B' }

describe('Überschriebene Formeln', () => {
  const wb = {
    Generierung: blatt({ P5: 'Mensch', P6: 'Stadt', P9: 'Wache', R7: 'PROFKAMPF', G14: '3', G15: '0' }),
    Tab: blatt({ B1: 'Mensch', D1: 'Stadt', B17: '1' }), Prof: blatt({ B1: 'Wache' }),
    Talente: blatt({ A14: 'Bogen', B14: '9', CY14: '2', D14: '1', A15: 'Dolche', B15: '4' }),
    SF: blatt({ A14: 'Finte', B14: 'x', A15: 'Wuchtschlag', B15: 'x', AH50: ',Wuchtschlag,' }),
  }
  const formeln: Formeln = { Generierung: fo('G15', 'G16', 'G17', 'G18', 'G19', 'G20', 'G21'), Talente: fo('B15', 'B16', 'CY14', 'CY15'), SF: new Map([16, 17, 18].map(r => [k('B' + r), 'FIND(A,$AH$50)'])) }
  const h0 = neuerHeld('X').held
  const h = { ...h0, eigenschaften: { ...h0.eigenschaften, MU: { ...h0.eigenschaften.MU, aktuell: 14, mod: 3 } }, sf: ['Finte', 'Wuchtschlag'], kampftalente: [{ name: 'Bogen', skt: 'E' as const, be: 'BE-3', taw: 10, atPlus: 0 }, { name: 'Dolche', skt: 'D' as const, be: 'BE-1', taw: 4, atPlus: 0 }] }
  const r = trenneFormelwerte(h, wb, formeln, namen).held
  it('macht den Formelwert zum Standard, der Spielwert bleibt', () => {
    expect([r.eigenschaften.MU.aktuell, eig(r, 'MU')]).toEqual([12, 14])
    expect(r.kampftalente.map(t => [t.taw, talentWert(r, t)])).toEqual([[4, 10], [4, 4]])
    expect(abgeleitet(r)).toEqual(abgeleitet(h))
    expect(Object.keys(r.anpassungen!).filter(x => x.startsWith('S:'))).toEqual(['S:Finte'])
  })
  it('lässt einen unversehrten Bogen in Ruhe', () => expect(trenneFormelwerte(h, { ...wb }, {}, {})).toEqual({ held: h, hinweise: [] }))
  it('verteilt die Behinderung im Nahkampf wie der Bogen', () => expect([beNahkampf('BE', 3), beNahkampf('BE-1', 3), beNahkampf('BE-4', 3)]).toEqual([{ at: 1, pa: 2 }, { at: 1, pa: 1 }, { at: 0, pa: 0 }]))
})
