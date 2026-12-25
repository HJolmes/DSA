import { describe, it, expect } from 'vitest'
import { abgeleitet, aendereZustand, eigenschaftMax, setzeEigenschaft } from './calc'
import { neuerHeld } from './neu'
import { spaltenText } from './spalten'

describe('Selbst angelegter Held', () => {
  it('Startwert zieht beim Eintragen mit, auch über Zwischenwerte beim Tippen', () => {
    let s = neuerHeld(); for (const v of [1, 14]) s = setzeEigenschaft(s, 'MU', v)
    expect(s.held.eigenschaften.MU).toMatchObject({ aktuell: 14, gen: 14 }); expect(eigenschaftMax(s.held.eigenschaften.MU)).toBe(21)
  })
  it('importierter oder bereits gesteigerter Held behält den Startwert', () => {
    const s = neuerHeld(); s.held.apGesamt = 1000
    expect(setzeEigenschaft(s, 'MU', 10).held.eigenschaften.MU.gen).toBe(8)
    const g = { ...neuerHeld(), log: [{ t: '', text: '', ap: 1, art: 'eigenschaft' as const, name: 'MU' }] }
    expect(setzeEigenschaft(g, 'MU', 10).held.eigenschaften.MU.gen).toBe(8)
  })
  it('Wundschwelle folgt KO, volle LeP bleiben voll', () => {
    const s = setzeEigenschaft(neuerHeld(), 'KO', 14)
    expect(abgeleitet(s.held).Wundschwelle).toBe(7); expect(s.status.lep).toBe(abgeleitet(s.held).LeP)
  })
  it('früher angelegte Helden mit fester 4 werden berechnet, Werte aus dem Bogen bleiben', () => {
    const s = setzeEigenschaft(neuerHeld(), 'KO', 14)
    s.held.abgeleitet.Wundschwelle = 4; expect(abgeleitet(s.held).Wundschwelle).toBe(7)
    s.held.abgeleitet.Wundschwelle = 9; expect(abgeleitet(s.held).Wundschwelle).toBe(9)
  })
})
describe('Zustand ändern', () => {
  it('nicht über das Maximum, nicht unter 0, überhöhte Werte werden nicht gekappt', () => {
    expect(aendereZustand(10, 5, 12)).toBe(12); expect(aendereZustand(3, -5, 12)).toBe(0); expect(aendereZustand(19, 1, 18)).toBe(19)
  })
})
describe('Spaltentrennung bei schmalem Text', () => {
  it('normaler Wortabstand nach dem Doppelpunkt ist keine Spaltenlücke', () => {
    const w = (text: string, x0: number, x1: number) => ({ text, x0, x1 })
    expect(spaltenText([
      { y: 10, woerter: [w('Wirkungsdauer:', 0, 200), w('augenblicklich', 208, 400)] },
      { y: 20, woerter: [w('Zauberdauer:', 0, 170), w('5', 183, 195), w('Aktionen', 203, 320)] },
    ])).toContain('Zauberdauer: 5 Aktionen')
  })
})
