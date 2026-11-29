// Cloudflare Worker: gemeinsamer Speicher für Zauber-/SF-Einträge einer Freundesgruppe.
// Bindings: KV "DATEN"; Secrets GRUPPE_CODE, ADMIN_CODE; Variable MODUS ("sofort" | "freigabe").
const ERLAUBT = ['https://hjolmes.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173']
const MAX_BYTES = 20000, MAX_EINTRAEGE = 2000, KEY = 'eintraege'

const cors = (req) => {
  const o = req.headers.get('Origin') || ''
  return {
    'Access-Control-Allow-Origin': ERLAUBT.includes(o) ? o : ERLAUBT[0],
    'Access-Control-Allow-Headers': 'content-type,x-gruppe,x-admin',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Vary': 'Origin',
  }
}
const antwort = (req, obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', ...cors(req) } })

// Zeitkonstanter Vergleich über SHA-256
async function gleich(a, b) {
  if (!a || !b) return false
  const h = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [x, y] = [await h(a), await h(b)]
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]
  return d === 0
}
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
const lade = async (env) => (await env.DATEN.get(KEY, 'json')) || []

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
    const url = new URL(req.url)
    const admin = await gleich(req.headers.get('x-admin'), env.ADMIN_CODE)
    if (!admin && !(await gleich(req.headers.get('x-gruppe'), env.GRUPPE_CODE))) return antwort(req, { fehler: 'Code falsch' }, 401)
    const modus = env.MODUS === 'freigabe' ? 'freigabe' : 'sofort'

    if (req.method === 'GET' && url.pathname === '/eintraege') {
      return antwort(req, { modus, admin, eintraege: await lade(env) })
    }

    if (req.method === 'POST' && url.pathname === '/eintrag') {
      const roh = await req.text()
      if (roh.length > MAX_BYTES) return antwort(req, { fehler: 'Eintrag zu groß' }, 413)
      let b; try { b = JSON.parse(roh) } catch { return antwort(req, { fehler: 'Kein JSON' }, 400) }
      if (!['zauber', 'sf'].includes(b.typ) || !b.daten || typeof b.daten !== 'object' || typeof b.daten.name !== 'string' || !b.daten.name.trim())
        return antwort(req, { fehler: 'Ungültiger Eintrag' }, 400)
      const autor = String(b.autor || 'anonym').slice(0, 40)
      const id = `${b.typ}:${norm(b.daten.name)}:${norm(autor)}`
      const liste = await lade(env)
      const alt = liste.findIndex((e) => e.id === id)
      if (alt < 0 && liste.length >= MAX_EINTRAEGE) return antwort(req, { fehler: 'Speicher voll' }, 507)
      const neu = { id, typ: b.typ, autor, daten: b.daten, status: modus === 'sofort' ? 'ungeprueft' : 'neu', geaendert: new Date().toISOString() }
      if (alt >= 0) liste[alt] = neu; else liste.push(neu)
      await env.DATEN.put(KEY, JSON.stringify(liste))
      return antwort(req, { ok: true, id })
    }

    if (!admin) return antwort(req, { fehler: 'Nur Admin' }, 403)

    if (req.method === 'POST' && url.pathname === '/status') {
      const b = await req.json().catch(() => ({}))
      if (!['geprueft', 'ungeprueft', 'abgelehnt'].includes(b.status)) return antwort(req, { fehler: 'Status ungültig' }, 400)
      const liste = await lade(env), e = liste.find((x) => x.id === b.id)
      if (!e) return antwort(req, { fehler: 'Nicht gefunden' }, 404)
      e.status = b.status; e.geaendert = new Date().toISOString()
      await env.DATEN.put(KEY, JSON.stringify(liste))
      return antwort(req, { ok: true })
    }

    if (req.method === 'DELETE' && url.pathname === '/eintrag') {
      const id = url.searchParams.get('id') || ''
      const liste = await lade(env), rest = liste.filter((x) => x.id !== id)
      if (rest.length === liste.length) return antwort(req, { fehler: 'Nicht gefunden' }, 404)
      await env.DATEN.put(KEY, JSON.stringify(rest))
      return antwort(req, { ok: true })
    }

    return antwort(req, { fehler: 'Unbekannt' }, 404)
  },
}
