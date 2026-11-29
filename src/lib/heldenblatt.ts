import { ATTRS, type Attr, type Held, type Kampftalent, type Spielstand, type SktCol, type Talent, type Zauber } from './types'
import { key, leseWorkbook, type Cells } from './xlsx'
import { SKT_COLS } from './skt'
import { leseBegleiter, leseVertrauter } from './begleiterimport'

const num = (v: string | undefined, d = 0) => {
  const n = parseFloat(v ?? '')
  return Number.isFinite(n) ? Math.trunc(n) : d
}
const isSkt = (v?: string): v is SktCol => !!v && (SKT_COLS as string[]).includes(v)
const letters = (v?: string) => (v ?? '').replace(/\s/g, '').replace(/\+MR/gi, '').split('•').filter(Boolean)
const txt = (c: Cells, col: number, row: number) => (c.get(key(col, row)) ?? '').trim()
const kl = (s: string) => s.trim().toLowerCase()

export interface ImportErgebnis { stand: Spielstand; hinweise: string[] }

/** Liest ein Excel-Heldenblatt (heldenblatt.ch, DSA 4.1, Version 3.9x) in einen Spielstand. */
export function ausHeldenblatt(buf: ArrayBuffer | Uint8Array): ImportErgebnis {
  const wb = leseWorkbook(buf)
  const need = ['Heldenbogen', 'Talentwerte', 'Kampfwerte', 'Tabellen_Andere']
  const fehlt = need.filter(n => !wb[n])
  if (fehlt.length) throw new Error(`Das ist kein Excel-Heldenblatt von heldenblatt.ch (Blätter fehlen: ${fehlt.join(', ')})`)
  const hb = wb.Heldenbogen, tv = wb.Talentwerte, kw = wb.Kampfwerte, ta = wb.Tabellen_Andere
  const za = wb.ZauberAll ?? new Map(), zz = wb.Zauber ?? new Map(), au = wb['Ausrüstung'] ?? new Map(), sfSheet = wb.SF ?? new Map()
  const hinweise: string[] = []

  // SKT je Talentname aus der Regeltabelle des Blatts
  const skt = new Map<string, SktCol>()
  for (let r = 3; r < 260; r++) {
    const n = txt(ta, 1, r), k = ta.get(key(6, r))
    if (n && isSkt(k)) skt.set(kl(n), k)
  }
  const mk = (group: string, name: string, probe: string[], taw: string | undefined, be: string | null, alias?: string): Talent => {
    const s = skt.get(kl(alias || name)) ?? null
    return { group, name: name.trim(), probe: probe as Attr[], be, taw: num(taw), skt: s }
  }
  const talente: Talent[] = []
  for (let r = 12; r <= 23; r++) if (txt(tv, 2, r)) talente.push(mk('Körperlich', txt(tv, 2, r), letters(tv.get(key(4, r))), tv.get(key(8, r)), txt(tv, 3, r) || null, txt(tv, 18, r)))
  for (let r = 31; r <= 35; r++) if (txt(tv, 2, r)) talente.push(mk('Gesellschaft', txt(tv, 2, r), letters(tv.get(key(6, r))), tv.get(key(8, r)), null, txt(tv, 18, r)))
  for (let r = 44; r <= 58; r++) if (txt(tv, 2, r)) talente.push(mk('Wissen', txt(tv, 2, r), letters(tv.get(key(6, r))), tv.get(key(8, r)), null, txt(tv, 18, r)))
  for (let r = 14; r <= 16; r++) if (txt(tv, 10, r)) talente.push(mk('Natur', txt(tv, 10, r), letters(tv.get(key(12, r))), tv.get(key(16, r)), null, txt(tv, 21, r)))
  for (let r = 24; r <= 31; r++) if (txt(tv, 10, r)) talente.push(mk('Handwerk', txt(tv, 10, r), letters(tv.get(key(12, r))), tv.get(key(16, r)), null, txt(tv, 21, r)))
  for (let r = 101; r <= 110; r++) if (txt(tv, 10, r)) talente.push(mk('Eigene', txt(tv, 10, r), letters(tv.get(key(12, r))), tv.get(key(16, r)), null, ''))
  talente.splice(0, talente.length, ...talente.filter(t => t.probe.length === 3))
  const ohneSkt = talente.filter(t => !t.skt).map(t => t.name)
  if (ohneSkt.length) hinweise.push(`Ohne Steigerungsspalte (im Tool wählbar): ${ohneSkt.join(', ')}`)

  const sprachen = []
  for (let r = 72; r <= 90; r++) if (txt(tv, 2, r) && tv.has(key(8, r))) sprachen.push({ name: txt(tv, 2, r), komp: num(tv.get(key(6, r))) || null, taw: num(tv.get(key(8, r))) })

  const kampftalente: Kampftalent[] = []
  for (let r = 72; r <= 98; r++) {
    const n = txt(tv, 10, r), k = tv.get(key(11, r))
    if (n && isSkt(k)) kampftalente.push({ name: n, skt: k, be: txt(tv, 12, r), taw: num(tv.get(key(16, r))), atPlus: 0 })
  }
  // AT-Verteilung grob aus dem Blatt: AT-Wert laut Talentblock minus AT-Basis
  const atBasis = num(hb.get(key(11, 37)))
  for (const k of kampftalente) {
    const row = [...Array(27)].map((_, i) => 72 + i).find(r => txt(tv, 10, r) === k.name)!
    const at = tv.get(key(13, row))
    if (row && num(at) > atBasis && k.taw > 0) k.atPlus = Math.min(k.taw, num(at) - atBasis)
  }

  // Zauber: alle Zeilen mit ZfW > 0
  const probes = new Map<string, Record<string, string | undefined>>()
  for (let r = 7; r < 200; r++) {
    const n = txt(za, 2, r)
    if (n) probes.set(n, { art: za.get(key(5, r)), p: za.get(key(6, r)), pw: za.get(key(9, r)), dauer: za.get(key(13, r)), kosten: za.get(key(15, r)), rw: za.get(key(19, r)), wd: za.get(key(22, r)) })
  }
  const zauber: Zauber[] = []
  for (let r = 5; r < 300; r++) {
    const n = txt(zz, 1, r), zfw = num(zz.get(key(13, r)), -1)
    const s = zz.get(key(7, r))
    if (!n || zfw <= 0 || !isSkt(s)) continue
    const p = probes.get(n)
    zauber.push({
      name: n, zfw, skt: s, haus: r < 20, merkmal: txt(zz, 4, r).replace(/[, ]+$/, ''),
      art: p?.art, probe: letters(p?.p), probeWerte: (p?.pw ?? '').trim(), dauer: p?.dauer, kosten: p?.kosten,
      reichweite: p?.rw, wirkungsdauer: p?.wd,
    })
  }
  const zOhneProbe = zauber.filter(z => !z.probe.length).map(z => z.name)
  if (zOhneProbe.length) hinweise.push(`Zauber ohne Probe (bitte ergänzen): ${zOhneProbe.join(', ')}`)

  // Eigenschaften
  const rows: Record<Attr, number> = { MU: 29, KL: 30, IN: 31, CH: 32, FF: 33, GE: 35, KO: 37, KK: 38 }
  const eigenschaften = {} as Held['eigenschaften']
  for (const a of ATTRS) {
    const r = rows[a]
    eigenschaften[a] = { aktuell: num(hb.get(key(2, r))), gen: num(hb.get(key(3, r))), mod: num(hb.get(key(4, r))), zukauf: num(hb.get(key(5, r))) }
  }
  const bog = (col: number, row: number) => num(hb.get(key(col, row)), 0)
  const basis = {
    LeP: Math.round((eigenschaften.KO.aktuell * 2 + eigenschaften.KK.aktuell) / 2),
    AuP: Math.round((eigenschaften.MU.aktuell + eigenschaften.KO.aktuell + eigenschaften.GE.aktuell) / 2),
    AsP: Math.round((eigenschaften.MU.aktuell + eigenschaften.IN.aktuell + eigenschaften.CH.aktuell) / 2),
    MR: Math.round((eigenschaften.MU.aktuell + eigenschaften.KL.aktuell + eigenschaften.KO.aktuell) / 5),
    INI: Math.round((eigenschaften.MU.aktuell * 2 + eigenschaften.IN.aktuell + eigenschaften.GE.aktuell) / 5),
    AT: Math.round((eigenschaften.MU.aktuell + eigenschaften.GE.aktuell + eigenschaften.KK.aktuell) / 5),
    PA: Math.round((eigenschaften.IN.aktuell + eigenschaften.GE.aktuell + eigenschaften.KK.aktuell) / 5),
    FK: Math.round((eigenschaften.IN.aktuell + eigenschaften.FF.aktuell + eigenschaften.KK.aktuell) / 5),
  }
  const werte = { LeP: bog(11, 29), AuP: bog(11, 30), AsP: bog(11, 31), MR: bog(11, 33), INI: bog(11, 35), AT: bog(11, 37), PA: bog(11, 38), FK: bog(11, 39) }
  const zukauf = { LeP: bog(17, 29), AuP: bog(17, 30), AsP: bog(17, 31), MR: bog(17, 33) }
  const abgeleitet: Held['abgeleitet'] = { Wundschwelle: bog(12, 38) || Math.round(eigenschaften.KO.aktuell / 2) }
  for (const k of Object.keys(werte) as (keyof typeof werte)[]) {
    // AsP nur, wenn das Blatt einen Wert führt (Nicht-Zauberer: 0)
    const zk = k in zukauf ? zukauf[k as keyof typeof zukauf] : 0
    // Der Bogen-Wert enthält den Zukauf; der Zukauf wird getrennt geführt, damit er steigerbar bleibt.
    abgeleitet[k] = { bogen: werte[k], mod: werte[k] === 0 && k === 'AsP' ? -basis.AsP : werte[k] - basis[k] - zk }
  }

  // Waffen
  const waffen = []
  for (let r = 5; r <= 11; r++) {
    const n = txt(kw, 1, r)
    if (!n) continue
    const m = /^(.*?)\s*\((-?\d+)\)\s*$/.exec(txt(kw, 3, r))
    const wm = txt(kw, 19, r).split('/').map(x => num(x))
    waffen.push({ name: n, talent: (m ? m[1] : txt(kw, 3, r)).trim(), tp: txt(kw, 8, r), dk: txt(kw, 7, r), at: null, pa: null, wmAt: wm[0] ?? 0, wmPa: wm[1] ?? wm[0] ?? 0, ini: num(kw.get(key(18, r))), bf: txt(kw, 23, r), tpkk: txt(kw, 11, r) })
  }
  // Rüstung (aktive Zeile mit X in Spalte E)
  let ruestung = { name: '–', rs: 0, be: 0, gewoehnung: 0 }
  for (let r = 38; r <= 44; r++) {
    if (txt(kw, 1, r) && txt(kw, 5, r).toUpperCase() === 'X') {
      const be = num(kw.get(key(4, r))), eff = num(kw.get(key(8, r)), be)
      ruestung = { name: txt(kw, 1, r), rs: num(kw.get(key(3, r))), be, gewoehnung: Math.max(0, be - eff) }
      break
    }
  }
  // SF: Listen im SF-Blatt („Gegebene SF …“ als kommagetrennte Zellen) + SF-Texte im Bogen
  const sf = new Set<string>()
  for (let r = 1; r < 400; r++) {
    const v = sfSheet.get(key(34, r))
    if (v && /,/.test(v) && !/\s{2}/.test(v) && v.length < 400) v.split(',').map(x => x.trim()).filter(Boolean).filter(x => x.length > 3).forEach(x => sf.add(x))
  }
  for (const r of [35, 36, 37]) {
    const m = /^([^(]+?)\s*\(/.exec(txt(hb, 13, r)); if (m) sf.add(m[1].trim())
  }
  hinweise.push('Sonderfertigkeiten wurden aus dem Blatt abgeleitet: bitte auf Vollständigkeit prüfen.')

  const vor = txt(hb, 1, 20), nach = txt(hb, 1, 23)
  // Begabungen/Unfähigkeiten aus den Textfeldern des Bogens
  const begabungen = { talente: [] as string[], gruppen: [] as string[], zauber: [] as string[], merkmale: [] as string[] }
  for (const m of vor.matchAll(/Begabung f(?:ü|u)r\s*\[(Merkmal|Talentgruppe|Talent|Zauber)\]\s*([^,;(\[]+)/gi)) {
    const w = m[2].trim(), t = m[1].toLowerCase()
    ;(t === 'merkmal' ? begabungen.merkmale : t === 'talentgruppe' ? begabungen.gruppen : t === 'talent' ? begabungen.talente : begabungen.zauber).push(w)
  }
  const unfaehigkeiten = { talente: [] as string[], gruppen: [] as string[], merkmale: [] as string[] }
  for (const m of nach.matchAll(/Unf(?:ä|a)higkeit f(?:ü|u)r\s*\[(Merkmal|Talentgruppe|Talent)\]\s*([^,;(\[]+)/gi)) {
    const w = m[2].trim(), t = m[1].toLowerCase()
    ;(t === 'merkmal' ? unfaehigkeiten.merkmale : t === 'talentgruppe' ? unfaehigkeiten.gruppen : unfaehigkeiten.talente).push(w)
  }
  // Der Zauberteil des Excel-Blatts enthält die Merkmals-Begabung bereits in der Steigerungsspalte: hier als Basis zurückrechnen,
  // damit sie im Tool einheitlich über die Begabungsliste wirkt.
  for (const z of zauber) {
    if (begabungen.merkmale.some(b => (z.merkmal ?? '').toLowerCase().split(/[,;/]/).some(t => t.trim().slice(0, 4) === b.toLowerCase().slice(0, 4)))) z.skt = SKT_COLS[Math.min(SKT_COLS.length - 1, SKT_COLS.indexOf(z.skt) + 1)]
  }
  if (begabungen.merkmale.length) hinweise.push('Begabung (Merkmal) erkannt: Steigerungsspalten der betroffenen Zauber wurden auf die Basis zurückgerechnet, die Begabung wirkt über die Liste am Helden. Bitte mit dem Bogen abgleichen.')
  const vertrauter = leseVertrauter(wb.Eigenschaften ?? new Map(), vor)
  const begleiter = leseBegleiter(au)
  if (vertrauter) hinweise.push(`Vertrautentier „${vertrauter.name || vertrauter.art}“ übernommen (Art, Werte, Rituale): bitte im Tab Begleiter prüfen.`)
  const held: Held = {
    name: txt(hb, 2, 3), spieler: txt(hb, 20, 3), rasse: txt(hb, 2, 4), kultur: txt(hb, 2, 5).replace(/\s+/g, ' '), profession: txt(hb, 2, 6),
    geschlecht: txt(hb, 2, 8), tsatag: txt(hb, 2, 9), groesse: txt(hb, 2, 10), gewicht: txt(hb, 2, 11), haar: txt(hb, 2, 12), augen: txt(hb, 2, 13),
    sozialstatus: num(hb.get(key(14, 10))),
    eigenschaften, apGesamt: num(hb.get(key(1, 42))),
    vorteile: vor.includes(':') ? vor.split(':').slice(1).join(':').split(',').map(x => x.trim()).filter(Boolean) : [],
    nachteileText: nach.includes(':') ? nach.split(':').slice(1).join(':').trim() : nach,
    talente, sprachen, kampftalente, zauber, sf: [...sf], waffen, ruestung,
    geld: { D: num(au.get(key(2, 36))), S: num(au.get(key(2, 37))), H: num(au.get(key(2, 38))), K: num(au.get(key(2, 39))) },
    ausruestung: [10, 11, 12, 13, 14, 15].map(r => txt(au, 1, r)).filter(Boolean),
    abgeleitet, zukauf, begabungen, unfaehigkeiten,
    ...(vertrauter ? { vertrauter } : {}), ...(begleiter.length ? { begleiter } : {}),
  }
  if (!held.name) throw new Error('Heldenname nicht gefunden – ist das Blatt ausgefüllt?')
  return {
    hinweise,
    stand: {
      version: 1, held, apFrei: 0, apAusgegeben: 0, log: [],
      status: { lep: werte.LeP, aup: werte.AuP, asp: werte.AsP, wunden: 0 },
    },
  }
}
