import { describe, expect, it } from 'vitest'
// @ts-ignore reines JS-Modul
import w from './teilen.js'

const kv = () => { const m = new Map<string, string>(); return { get: async (k: string, t?: string) => (m.has(k) ? (t === 'json' ? JSON.parse(m.get(k)!) : m.get(k)) : null), put: async (k: string, v: string) => { m.set(k, v) } } }
const env = () => ({ DATEN: kv(), GRUPPE_CODE: 'g', ADMIN_CODE: 'a' })
const call = async (e: any, method: string, path: string, h: Record<string, string>, body?: unknown) => {
  const r = await w.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...h }, body: body ? JSON.stringify(body) : undefined }), e)
  return { s: r.status, j: await r.json() as any }
}
const G = { 'x-gruppe': 'g' }

describe('Worker teilen', () => {
  it('falscher Code wird abgewiesen', async () => expect((await call(env(), 'GET', '/eintraege', { 'x-gruppe': 'x' })).s).toBe(401))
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
    expect((await call(e, 'DELETE', '/eintrag?id=zauber:z', { 'x-admin': 'a' })).s).toBe(200)
  })
  it('ungültige Einträge', async () => expect((await call(env(), 'POST', '/eintrag', G, { typ: 'x', daten: {} })).s).toBe(400))
})
