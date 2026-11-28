import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { SCHRITTE, schritteFuer, sollAutomatischStarten, markiereTourGesehen, schalteTourAus, schalteTourAn, tourGesehen, tourAus } from './tour'
import type { StorageLike } from './helden'

const mem = (): StorageLike => { const d = new Map<string, string>(); return { getItem: k => d.get(k) ?? null, setItem: (k, v) => void d.set(k, v), removeItem: k => void d.delete(k) } }
const dateien = (d: string): string[] => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? dateien(p) : p.endsWith('.tsx') ? [p] : [] })

describe('Tour-Schritte', () => {
  it('Ids eindeutig, erster Schritt Willkommen, letzter Fertig', () => {
    const ids = SCHRITTE.map(s => s.id); expect(new Set(ids).size).toBe(ids.length)
    expect(ids[0]).toBe('willkommen'); expect(ids[ids.length - 1]).toBe('fertig')
  })
  it('Bearbeiten-Schritt nur bei neuem leeren Helden', () => {
    expect(schritteFuer(false).some(s => s.id === 'bearbeiten')).toBe(false)
    expect(schritteFuer(true).some(s => s.id === 'bearbeiten')).toBe(true)
    expect(schritteFuer(true)).toHaveLength(schritteFuer(false).length + 1)
  })
  it('Jeder Anker existiert als data-tour im Quelltext', () => {
    const quelle = dateien('src').map(f => readFileSync(f, 'utf8')).join('\n')
    for (const a of new Set(SCHRITTE.map(s => s.anker).filter(Boolean))) expect(quelle.includes(`data-tour="${a}"`) || new RegExp(`data-tour=\\{[^}]*'${a}'`).test(quelle), `Anker ${a}`).toBe(true)
  })
})

describe('Tour-Start', () => {
  it('erstes Öffnen startet, danach nicht mehr', () => {
    const st = mem(); expect(sollAutomatischStarten(st, false)).toBe(true)
    markiereTourGesehen(st); expect(tourGesehen(st)).toBe(true); expect(sollAutomatischStarten(st, false)).toBe(false)
  })
  it('neuer leerer Held startet auch nach dem ersten Mal', () => {
    const st = mem(); markiereTourGesehen(st); expect(sollAutomatischStarten(st, true)).toBe(true)
  })
  it('„Nicht mehr zeigen“ stoppt den Automatikstart, auch bei neuem Helden; wieder anschaltbar', () => {
    const st = mem(); schalteTourAus(st); expect(tourAus(st)).toBe(true)
    expect(sollAutomatischStarten(st, false)).toBe(false); expect(sollAutomatischStarten(st, true)).toBe(false)
    schalteTourAn(st); expect(sollAutomatischStarten(st, true)).toBe(true)
  })
})
