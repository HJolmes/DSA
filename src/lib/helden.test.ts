import { describe, it, expect } from 'vitest'
import { ladeIndex, speichereHeld, fuegeHeldHinzu, loescheHeld, dupliziereHeld, aktiverHeld, setzeAktiv, migriereAlt, ladeHeld, heldKey, KEY_ALT, KEY_INDEX, KEY_SESSION_AKTIV, type StorageLike } from './helden'
import type { Spielstand } from './types'

const mem = (): StorageLike & { d: Map<string, string> } => { const d = new Map<string, string>(); return { d, getItem: k => d.get(k) ?? null, setItem: (k, v) => void d.set(k, v), removeItem: k => void d.delete(k) } }
const stand = (name: string, ap = 0): Spielstand => ({ version: 1, apFrei: ap, apAusgegeben: 0, log: [], status: { lep: 1, aup: 1, asp: 0, wunden: 0 }, held: { name } as never })

describe('Mehrere Helden', () => {
  it('Helden hinzufügen: jeder bekommt eine eigene Id, auch bei gleichem Namen', () => {
    const st = mem(); const a = fuegeHeldHinzu(st, stand('Arion')), b = fuegeHeldHinzu(st, stand('Arion'))
    expect(a).not.toBe(b); expect(ladeIndex(st).helden.map(h => h.name)).toEqual(['Arion', 'Arion'])
    expect(ladeHeld(st, a)?.held.name).toBe('Arion')
  })
  it('Speichern ändert nur den eigenen Held, Name im Index wird aktualisiert', () => {
    const st = mem(); const a = fuegeHeldHinzu(st, stand('A', 1)), b = fuegeHeldHinzu(st, stand('B', 2))
    speichereHeld(st, a, stand('A2', 10))
    expect(ladeHeld(st, a)?.apFrei).toBe(10); expect(ladeHeld(st, b)?.apFrei).toBe(2)
    expect(ladeIndex(st).helden.map(h => h.name)).toEqual(['A2', 'B'])
  })
  it('Löschen: aktiver Held fällt auf den nächsten zurück, Daten sind weg', () => {
    const st = mem(); const a = fuegeHeldHinzu(st, stand('A')), b = fuegeHeldHinzu(st, stand('B'))
    setzeAktiv(st, mem(), a)
    const i = loescheHeld(st, a)
    expect(i.helden.map(h => h.id)).toEqual([b]); expect(i.aktiv).toBe(b); expect(st.getItem(heldKey(a))).toBeNull()
    expect(loescheHeld(st, b).helden).toEqual([])
  })
  it('Duplizieren: unabhängige Kopie mit Zusatz im Namen', () => {
    const st = mem(); const a = fuegeHeldHinzu(st, stand('A', 5)); const k = dupliziereHeld(st, a)!
    speichereHeld(st, k, { ...ladeHeld(st, k)!, apFrei: 99 })
    expect(ladeHeld(st, a)?.apFrei).toBe(5); expect(ladeHeld(st, k)?.held.name).toBe('A (Kopie)')
    expect(dupliziereHeld(st, 'gibt-es-nicht')).toBeNull()
  })
  it('Aktiver Held pro Tab (Session), sonst zuletzt benutzter', () => {
    const st = mem(), sess = mem(); const a = fuegeHeldHinzu(st, stand('A')), b = fuegeHeldHinzu(st, stand('B'))
    expect(aktiverHeld(st, sess)).toBe(a)                 // Index-Fallback: erster
    setzeAktiv(st, sess, b); expect(aktiverHeld(st, sess)).toBe(b)
    const anderer = mem(); expect(aktiverHeld(st, anderer)).toBe(b)   // neuer Tab: zuletzt benutzter
    setzeAktiv(st, anderer, a); expect(aktiverHeld(st, sess)).toBe(b); expect(aktiverHeld(st, anderer)).toBe(a)  // Tabs unabhängig
    sess.setItem(KEY_SESSION_AKTIV, 'geloescht'); expect(aktiverHeld(st, sess)).toBe(a)
  })
  it('Migration des früheren Einzel-Helden, nur einmal', () => {
    const st = mem(); st.setItem(KEY_ALT, JSON.stringify(stand('Alt', 7)))
    const id = migriereAlt(st)!
    expect(ladeHeld(st, id)?.apFrei).toBe(7); expect(st.getItem(KEY_ALT)).toBeNull(); expect(ladeIndex(st).helden).toHaveLength(1)
    expect(migriereAlt(st)).toBeNull()
    const st2 = mem(); fuegeHeldHinzu(st2, stand('Neu')); st2.setItem(KEY_ALT, JSON.stringify(stand('Alt'))); expect(migriereAlt(st2)).toBeNull()
  })
  it('Beschädigte Daten: Index ignoriert Einträge ohne Stand, kaputtes JSON stürzt nicht ab', () => {
    const st = mem(); const a = fuegeHeldHinzu(st, stand('A'))
    st.setItem(KEY_INDEX, JSON.stringify({ helden: [{ id: a, name: 'A' }, { id: 'weg', name: 'X' }], aktiv: 'weg' }))
    const i = ladeIndex(st); expect(i.helden.map(h => h.id)).toEqual([a]); expect(i.aktiv).toBe(a)
    st.setItem(KEY_INDEX, '{kaputt'); expect(ladeIndex(st)).toEqual({ helden: [], aktiv: undefined })
    st.setItem(heldKey(a), 'kaputt'); expect(ladeHeld(st, a)).toBeNull()
  })
})
