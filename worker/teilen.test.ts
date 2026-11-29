import { describe, expect, it } from 'vitest'
// @ts-ignore reines JS-Modul
import w from './teilen.js'

const kv = () => { const m = new Map<string, string>(); return { get: async (k: string, t?: string) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)!) : m.get(k)) : null), put: async (k: string, v: string) => { m.set(k, v) }, delete: async (k: string) => { m.delete(k) } } }
const env = () => ({ DATEN: kv(), GRUPPE_CODE: 'alte-gruppe-code-123', ADMIN_CODE: 'a' })
const call = async (e: any, method: string, path: string, h: Record<string, string>, body?: unknown) => {
  const r = await w.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...h }, body: body ? JSON.stringify(body) : undefined }), e)
  return { s: r.status, j: await r.json() as any }
}
const G = { 'x-gruppe': 'alte-gruppe-code-123' }
const CODE_A = 'zufallscode-aaaaaaaaaaaa', CODE_B = 'zufallscode-bbbbbbbbbbbb'

describe('Worker teilen', () => {
  it('zu kurzer Code wird abgewiesen, unbekannte Gruppe = 404', async () => {
    expect((await call(env(), 'GET', '/eintraege', { 'x-gruppe': 'x' })).s).toBe(401)
    expect((await call(env(), 'GET', '/eintraege', { 'x-gruppe': CODE_A })).s).toBe(404)
  })
  it('mehrere Gruppen sind getrennt', async () => {
    const e = env(); const A = { 'x-gruppe': CODE_A }, B = { 'x-gruppe': CODE_B }
    expect((await call(e, 'POST', '/gruppe', A)).j.vorhanden).toBe(false); expect((await call(e, 'POST', '/gruppe', A)).j.vorhanden).toBe(true)
    await call(e, 'POST', '/gruppe', B)
    await call(e, 'POST', '/eintrag', A, { typ: 'zauber', von: 'x', daten: { name: 'NurA' } })
    expect((await call(e, 'GET', '/eintraege', A)).j.eintraege).toHaveLength(1)
    expect((await call(e, 'GET', '/eintraege', B)).j.eintraege).toHaveLength(0)
    expect((await call(e, 'DELETE', '/gruppe', A)).s).toBe(403)
    expect((await call(e, 'DELETE', '/gruppe', { ...A, 'x-admin': 'a' })).s).toBe(200)
    expect((await call(e, 'GET', '/eintraege', A)).s).toBe(404)
  })
  it('Anlegen, Ändern mit Basis, Verlauf', async () => {
    const e = env()
    const a = await call(e, 'POST', '/eintrag', G, { typ: 'zauber', von: 'Anna', daten: { name: 'Testzauber', kosten: '5' } })
    expect(a.s).toBe(200)
    const b = await call(e, 'POST', '/eintrag', G, { typ: 'zauber', von: 'Ben', basis: a.j.geaendert, daten: { name: 'TESTZAUBER', kosten: '7' } })
    expect(b.s).toBe(200)
    const l = (await call(e, 'GET', '/eintraege', G)).j.eintraege
    expect(l).toHaveLength(1); expect(l[0].daten.kosten).toBe('7'); expect(l[0].von).toBe('Ben'); expect(l[0].verlauf[0]).toMatchObject({ von: 'Anna' })
  })
  it('veraltete Basis -> 409, erzwingen überschreibt', async () => {
    const e = env()
    const a = await call(e, 'POST', '/eintrag', G, { typ: 'sf', von: 'A', daten: { name: 'X', wirkung: '1' } })
    await call(e, 'POST', '/eintrag', G, { typ: 'sf', von: 'B', basis: a.j.geaendert, daten: { name: 'X', wirkung: '2' } })
    const c = await call(e, 'POST', '/eintrag', G, { typ: 'sf', von: 'C', basis: a.j.geaendert, daten: { name: 'X', wirkung: '3' } })
    expect(c.s).toBe(409); expect(c.j.aktuell.von).toBe('B')
    expect((await call(e, 'POST', '/eintrag', G, { typ: 'sf', von: 'C', erzwingen: true, daten: { name: 'X', wirkung: '3' } })).s).toBe(200)
  })
  it('Löschen nur mit Admin-Code', async () => {
    const e = env()
    await call(e, 'POST', '/eintrag', G, { typ: 'zauber', von: 'A', daten: { name: 'Z' } })
    expect((await call(e, 'DELETE', '/eintrag?id=zauber:z', G)).s).toBe(403)
    expect((await call(e, 'DELETE', '/eintrag?id=zauber:z', { ...G, 'x-admin': 'a' })).s).toBe(200)
  })
  it('ungültige Einträge', async () => expect((await call(env(), 'POST', '/eintrag', G, { typ: 'x', daten: {} })).s).toBe(400))
})

describe('Worker Online-Sicherung', () => {
  const S = { 'x-sicherung': 'sicherungscode-aaaaaaaaaaaa' }
  const stand = (n: string, extra = {}) => ({ daten: { held: { name: n, ...extra } }, von: 'Hans' })
  it('Anlegen, Speichern, Laden; Code zu kurz = 401, unbekannt = 404', async () => {
    const e = env()
    expect((await call(e, 'GET', '/sicherung', { 'x-sicherung': 'x' })).s).toBe(401)
    expect((await call(e, 'GET', '/sicherung', S)).s).toBe(404)
    expect((await call(e, 'POST', '/sicherung/neu', S)).j.vorhanden).toBe(false)
    expect((await call(e, 'POST', '/sicherung/neu', S)).j.vorhanden).toBe(true)
    const a = await call(e, 'POST', '/sicherung', S, stand('Arion'))
    expect(a.s).toBe(200)
    const g = await call(e, 'GET', '/sicherung', S)
    expect(g.j.daten.held.name).toBe('Arion'); expect(g.j.geaendert).toBe(a.j.geaendert)
  })
  it('Konfliktschutz: veraltete Basis = 409, erzwingen überschreibt', async () => {
    const e = env(); await call(e, 'POST', '/sicherung/neu', S)
    const a = await call(e, 'POST', '/sicherung', S, stand('V1'))
    await call(e, 'POST', '/sicherung', S, { ...stand('V2'), basis: a.j.geaendert })
    const c = await call(e, 'POST', '/sicherung', S, { ...stand('V3'), basis: a.j.geaendert })
    expect(c.s).toBe(409); expect(c.j.aktuell.daten.held.name).toBe('V2')
    expect((await call(e, 'POST', '/sicherung', S, { ...stand('V3'), erzwingen: true })).s).toBe(200)
  })
  it('Verlauf höchstens eine Fassung je 30 Minuten; ungültiger Held abgewiesen', async () => {
    const e = env(); await call(e, 'POST', '/sicherung/neu', S)
    let basis = ''
    for (const n of ['A', 'B', 'C']) basis = (await call(e, 'POST', '/sicherung', S, { ...stand(n), basis })).j.geaendert
    expect((await call(e, 'GET', '/sicherung', S)).j.verlauf.length).toBeLessThanOrEqual(1)
    expect((await call(e, 'POST', '/sicherung', S, { daten: { x: 1 }, basis })).s).toBe(400)
  })
  it('Löschen mit dem eigenen Code (ohne Admin); Sicherungen sind getrennt von Gruppen', async () => {
    const e = env(); await call(e, 'POST', '/sicherung/neu', S); await call(e, 'POST', '/sicherung', S, stand('X'))
    expect((await call(e, 'GET', '/eintraege', { 'x-gruppe': 'sicherungscode-aaaaaaaaaaaa' })).s).toBe(404)
    expect((await call(e, 'DELETE', '/sicherung', { 'x-sicherung': 'anderer-code-bbbbbbbbbbbbbb' })).s).toBe(404)
    expect((await call(e, 'DELETE', '/sicherung', S)).s).toBe(200)
    expect((await call(e, 'GET', '/sicherung', S)).s).toBe(404)
  })
})
