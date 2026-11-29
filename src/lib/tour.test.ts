import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { erkenneGeraet, hinweisFuer, type Umgebung, SCHRITTE, schritteFuer, sollAutomatischStarten, markiereTourGesehen, schalteTourAus, schalteTourAn, tourGesehen, tourAus } from './tour'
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

describe('Geräte-Hinweise', () => {
  it('Gerät erkennen', () => {
    expect(erkenneGeraet('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari')).toBe('ios')
    expect(erkenneGeraet('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5)).toBe('ios')
    expect(erkenneGeraet('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0)).toBe('pc')
    expect(erkenneGeraet('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120 Mobile')).toBe('android')
    expect(erkenneGeraet('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120')).toBe('pc')
  })
  it('Hinweise nur dort, wo es etwas Gerätespezifisches gibt', () => {
    for (const g of ['android', 'ios', 'pc'] as const) expect(hinweisFuer('installieren', g)).toBeTruthy()
    expect(hinweisFuer('sichern', 'ios')).toContain('löschen'); expect(hinweisFuer('sichern', 'android')).toBeNull(); expect(hinweisFuer('willkommen', 'ios')).toBeNull()
  })
  it('Nicht Funktionierendes wird gar nicht gezeigt', () => {
    const u = (o: Partial<Umgebung>): Umgebung => ({ geraet: 'pc', dateiSicherung: true, chromium: true, installiert: false, ...o })
    const ids = (x: Umgebung) => schritteFuer(false, x).map(s => s.id)
    expect(ids(u({}))).toContain('installieren')
    expect(ids(u({ installiert: true }))).not.toContain('installieren')           // schon installiert
    expect(ids(u({ chromium: false }))).not.toContain('installieren')              // PC-Firefox/Safari: keine Installation
    expect(ids(u({ geraet: 'ios', chromium: false }))).toContain('installieren')   // iOS: ja, über Safari
    const text = (x: Umgebung) => schritteFuer(false, x).find(s => s.id === 'sichern')!.text
    expect(text(u({}))).toContain('Auto-Sicherung'); expect(text(u({ dateiSicherung: false }))).not.toMatch(/Auto-Sicherung|Chrome|Edge/)
    expect(schritteFuer(false).some(s => s.id === 'installieren')).toBe(true)      // ohne Umgebung: alle
  })
  it('jeder Hinweis gehört zu einem Tour-Schritt', () => {
    for (const id of ['installieren', 'sichern']) expect(SCHRITTE.some(s => s.id === id)).toBe(true)
  })
})
