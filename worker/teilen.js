// Cloudflare Worker: gemeinsamer Speicher für Zauber-/SF-Einträge einer Freundesgruppe.
// Bindings: KV "DATEN"; Secrets ADMIN_CODE (löscht Einträge/Gruppen) und optional GRUPPE_CODE (alte Gruppe, Daten unter Schlüssel "eintraege").
// Es gibt beliebig viele Gruppen: der Gruppen-Code ist der Schlüssel (nur sein Hash wird gespeichert). Neue Gruppen legt die App mit einem
// zufälligen Code an (POST /gruppe). Pro Zauber/SF gibt es einen Eintrag je Gruppe; jeder darf ihn ändern, die letzten Fassungen bleiben im Verlauf.
const ERLAUBT = ['https://hjolmes.github.io', 'http://localhost:5173', 'http://127.0.0.1:5173']
const MAX_BYTES = 20000, MAX_HELD = 500000, MAX_SICH = 500, MIN_ABSTAND_VERLAUF = 30 * 60 * 1000, SICH_ZAEHLER = 'sicherungen-anzahl', MAX_EINTRAEGE = 2000, MAX_VERLAUF = 5, MAX_GRUPPEN = 200, MIN_CODE = 16, ZAEHLER = 'gruppen-anzahl'

const cors = (req) => {
  const o = req.headers.get('Origin') || ''
  return {
    'Access-Control-Allow-Origin': ERLAUBT.includes(o) ? o : ERLAUBT[0],
    'Access-Control-Allow-Headers': 'content-type,x-gruppe,x-sicherung,x-admin',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Vary': 'Origin',
  }
}
const antwort = (req, obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', ...cors(req) } })

async function gleich(a, b) {
  if (!a || !b) return false
  const h = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
  const [x, y] = [await h(a), await h(b)]
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]
  return d === 0
}
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9äöüß]+/g, '-').replace(/^-|-$/g, '').slice(0, 80)
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('')
// Schlüssel einer Gruppe; null, wenn der Code ungültig ist
async function schluessel(req, env) {
  const code = req.headers.get('x-gruppe') || ''
  if (env.GRUPPE_CODE && (await gleich(code, env.GRUPPE_CODE))) return 'eintraege'
  return code.length >= MIN_CODE ? 'g:' + (await hash(code)) : null
}

// Online-Sicherung eines Helden: ein Code = eine Sicherung (nur der Hash ist Schlüssel). Aktueller Stand plus die letzten Fassungen (höchstens eine je 30 Minuten).
async function sicherung(req, env, url) {
  const code = req.headers.get('x-sicherung') || ''
  if (code.length < MIN_CODE) return antwort(req, { fehler: 'Code ungültig' }, 401)
  const KEY = 's:' + (await hash(code))
  const admin = await gleich(req.headers.get('x-admin'), env.ADMIN_CODE)
  const alt = await env.DATEN.get(KEY, 'json')
  if (req.method === 'POST' && url.pathname === '/sicherung/neu') {
    if (alt) return antwort(req, { ok: true, vorhanden: true })
    const n = Number(await env.DATEN.get(SICH_ZAEHLER)) || 0
    if (n >= MAX_SICH) return antwort(req, { fehler: 'Zu viele Sicherungen' }, 507)
    await env.DATEN.put(KEY, JSON.stringify({ daten: null, von: '', geaendert: '', verlauf: [] })); await env.DATEN.put(SICH_ZAEHLER, String(n + 1))
    return antwort(req, { ok: true, vorhanden: false })
  }
  if (!alt) return antwort(req, { fehler: 'Sicherung unbekannt' }, 404)
  if (req.method === 'GET' && url.pathname === '/sicherung') {
    const v = url.searchParams.get('version')
    if (v !== null) { const f = alt.verlauf[Number(v)]; return f ? antwort(req, f) : antwort(req, { fehler: 'Fassung unbekannt' }, 404) }
    return antwort(req, { admin, daten: alt.daten, von: alt.von, geaendert: alt.geaendert, verlauf: alt.verlauf.map((x) => ({ von: x.von, geaendert: x.geaendert })) })
  }
  if (req.method === 'POST' && url.pathname === '/sicherung') {
    const roh = await req.text()
    if (roh.length > MAX_HELD) return antwort(req, { fehler: 'Held zu groß' }, 413)
    let b; try { b = JSON.parse(roh) } catch { return antwort(req, { fehler: 'Kein JSON' }, 400) }
    if (!b.daten || typeof b.daten !== 'object' || !b.daten.held || typeof b.daten.held.name !== 'string') return antwort(req, { fehler: 'Ungültiger Held' }, 400)
    if (alt.geaendert && !b.erzwingen && (b.basis || '') !== alt.geaendert) return antwort(req, { fehler: 'Zwischenzeitlich geändert', aktuell: { daten: alt.daten, von: alt.von, geaendert: alt.geaendert } }, 409)
    const t = Math.max(Date.now(), alt.geaendert ? Date.parse(alt.geaendert) + 1 : 0)
    let verlauf = alt.verlauf
    if (alt.daten && (!verlauf.length || Date.parse(alt.geaendert) - Date.parse(verlauf[0].geaendert) >= MIN_ABSTAND_VERLAUF)) verlauf = [{ daten: alt.daten, von: alt.von, geaendert: alt.geaendert }, ...verlauf].slice(0, MAX_VERLAUF)
    const geaendert = new Date(t).toISOString()
    await env.DATEN.put(KEY, JSON.stringify({ daten: b.daten, von: String(b.von || 'anonym').slice(0, 40), geaendert, verlauf }))
    return antwort(req, { ok: true, geaendert })
  }
  if (req.method === 'DELETE' && url.pathname === '/sicherung') {
    if (!admin) return antwort(req, { fehler: 'Nur Admin' }, 403)
    await env.DATEN.delete(KEY)
    const n = Number(await env.DATEN.get(SICH_ZAEHLER)) || 0
    await env.DATEN.put(SICH_ZAEHLER, String(Math.max(0, n - 1)))
    return antwort(req, { ok: true })
  }
  return antwort(req, { fehler: 'Unbekannt' }, 404)
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
    const url = new URL(req.url)
    if (url.pathname.startsWith('/sicherung')) return sicherung(req, env, url)
    const admin = await gleich(req.headers.get('x-admin'), env.ADMIN_CODE)
    const KEY = await schluessel(req, env)
    if (!KEY) return antwort(req, { fehler: 'Code ungültig' }, 401)
    const lade = async () => (await env.DATEN.get(KEY, 'json')) ?? (KEY === 'eintraege' ? [] : null)

    if (req.method === 'POST' && url.pathname === '/gruppe') {
      if (await lade()) return antwort(req, { ok: true, vorhanden: true })
      const n = Number(await env.DATEN.get(ZAEHLER)) || 0
      if (n >= MAX_GRUPPEN) return antwort(req, { fehler: 'Zu viele Gruppen' }, 507)
      await env.DATEN.put(KEY, '[]'); await env.DATEN.put(ZAEHLER, String(n + 1))
      return antwort(req, { ok: true, vorhanden: false })
    }

    const liste0 = await lade()
    if (!liste0) return antwort(req, { fehler: 'Gruppe unbekannt' }, 404)

    if (req.method === 'GET' && url.pathname === '/eintraege') return antwort(req, { admin, eintraege: liste0 })

    if (req.method === 'POST' && url.pathname === '/eintrag') {
      const roh = await req.text()
      if (roh.length > MAX_BYTES) return antwort(req, { fehler: 'Eintrag zu groß' }, 413)
      let b; try { b = JSON.parse(roh) } catch { return antwort(req, { fehler: 'Kein JSON' }, 400) }
      if (!['zauber', 'sf'].includes(b.typ) || !b.daten || typeof b.daten !== 'object' || typeof b.daten.name !== 'string' || !b.daten.name.trim())
        return antwort(req, { fehler: 'Ungültiger Eintrag' }, 400)
      const von = String(b.von || 'anonym').slice(0, 40)
      const id = `${b.typ}:${norm(b.daten.name)}`
      const liste = liste0
      const i = liste.findIndex((e) => e.id === id)
      let t = Date.now()
      if (i >= 0) {
        const alt = liste[i]
        t = Math.max(t, Date.parse(alt.geaendert) + 1) // Zeitstempel einer Fassung ist immer neu: er dient dem Konfliktschutz
        // Wurde der Eintrag seit dem Laden des Absenders geändert? Dann nicht stillschweigend überschreiben.
        if (!b.erzwingen && (b.basis || '') !== alt.geaendert) return antwort(req, { fehler: 'Zwischenzeitlich geändert', aktuell: alt }, 409)
        const verlauf = [{ daten: alt.daten, von: alt.von, geaendert: alt.geaendert }, ...(alt.verlauf || [])].slice(0, MAX_VERLAUF)
        liste[i] = { id, typ: b.typ, daten: b.daten, von, geaendert: new Date(t).toISOString(), verlauf }
      } else {
        if (liste.length >= MAX_EINTRAEGE) return antwort(req, { fehler: 'Speicher voll' }, 507)
        liste.push({ id, typ: b.typ, daten: b.daten, von, geaendert: new Date(t).toISOString(), verlauf: [] })
      }
      await env.DATEN.put(KEY, JSON.stringify(liste))
      return antwort(req, { ok: true, id, geaendert: new Date(t).toISOString() })
    }

    if (req.method === 'DELETE' && url.pathname === '/eintrag') {
      if (!admin) return antwort(req, { fehler: 'Nur Admin' }, 403)
      const id = url.searchParams.get('id') || ''
      const rest = liste0.filter((x) => x.id !== id)
      if (rest.length === liste0.length) return antwort(req, { fehler: 'Nicht gefunden' }, 404)
      await env.DATEN.put(KEY, JSON.stringify(rest))
      return antwort(req, { ok: true })
    }

    if (req.method === 'DELETE' && url.pathname === '/gruppe') {
      if (!admin) return antwort(req, { fehler: 'Nur Admin' }, 403)
      await env.DATEN.delete(KEY)
      const n = Number(await env.DATEN.get(ZAEHLER)) || 0
      if (KEY !== 'eintraege') await env.DATEN.put(ZAEHLER, String(Math.max(0, n - 1)))
      return antwort(req, { ok: true })
    }

    return antwort(req, { fehler: 'Unbekannt' }, 404)
  },
}
