import { ATTRS, type Attr, type Held, type LogEntry, type Spielstand } from './types'
import { abgeleitet } from './calc'
import { mitIds, postenInfo, setzeWert, type PostenArt } from './steigerung'
import { VON_HAND } from './boni'

export interface AktualisierenOpt { steigerungen: boolean; boni: boolean; zustand: boolean; besitz: boolean }
export const STANDARD_OPT: AktualisierenOpt = { steigerungen: true, boni: true, zustand: true, besitz: false }

/** Abschnitte unter „Weiteres“, die zum Besitz zählen (Titel wie in heldenblattmehr.ts). */
const BESITZ = ['Kleidung', 'Proviant', 'Bücher', 'Tränke & Gifte', 'Kräuter & Salben', 'Sonstiges Vermögen', 'Sonstiger Besitz']
const WERTE: PostenArt[] = ['eigenschaft', 'zukauf', 'talent', 'zauber', 'kampf', 'sprache', 'kenntnis']
const SCHLUESSEL: Partial<Record<PostenArt, string>> = { eigenschaft: 'E:', talent: 'T:', kampf: 'T:', zauber: 'Z:' }
const gleich = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
/** Wert samt Bonus aus überschriebenen Excel-Formeln (ohne eigene Boni), damit alte und neue Importe vergleichbar sind. */
const spielwert = (s: Spielstand, art: PostenArt, name: string): number | null => {
  const i = postenInfo(s, art, name); if (!i) return null
  const a = s.held.anpassungen?.[SCHLUESSEL[art] + name]
  return i.wert + (a?.grund === VON_HAND ? a.bonus ?? 0 : 0)
}

/**
 * Bestehenden Helden mit einem neu geladenen Excel-Bogen aktualisieren: Der Bogen ist die Vorgabe, im Tool Gekauftes kommt wieder darauf,
 * soweit es im neuen Bogen noch nicht enthalten ist (kein doppeltes Zählen). `ap`: AP der übernommenen Steigerungen.
 */
export function aktualisiere(alt: Spielstand, neu: Spielstand, opt: AktualisierenOpt = STANDARD_OPT): { stand: Spielstand; ap: number; behalten: number; hinweise: string[] } {
  const hinweise: string[] = [], a = alt.held
  let n: Spielstand = { ...neu, log: [], apAusgegeben: 0, lernmethode: alt.lernmethode, ...(alt.gruppe ? { gruppe: alt.gruppe } : {}), ...(alt.sicherung ? { sicherung: alt.sicherung } : {}) }
  const h: Held = { ...n.held }

  // Auswahl und Verteilung aus dem Tool ergänzen, wo der Bogen nichts vorgibt
  h.talente = h.talente.map(t => { const x = a.talente.find(y => y.name === t.name); return x ? { ...t, skt: t.skt ?? x.skt, ...(x.se ? { se: true } : {}) } : t })
  h.zauber = h.zauber.map(t => { const x = a.zauber.find(y => y.name === t.name); return x?.se ? { ...t, se: true } : t })
  h.kampftalente = h.kampftalente.map(t => { const x = a.kampftalente.find(y => y.name === t.name); return x ? { ...t, atPlus: t.atPlus || x.atPlus, ...(x.se ? { se: true } : {}) } : t })
  if (a.nachteile) h.nachteile = a.nachteile
  if (a.schlechteEigenschaften) h.schlechteEigenschaften = a.schlechteEigenschaften
  if (a.vertrauter) h.vertrauter = a.vertrauter
  h.leiteigenschaft ??= a.leiteigenschaft

  // Nur im Tool Vorhandenes nicht verlieren
  const nurTool: string[] = []
  const dazu = <T extends { name: string }>(x: T[] | undefined, y: T[] | undefined): T[] => { const f = (y ?? []).filter(t => !(x ?? []).some(z => gleich(z.name, t.name))); nurTool.push(...f.map(t => t.name)); return [...(x ?? []), ...f] }
  h.waffen = dazu(h.waffen, a.waffen)
  for (const k of ['fernwaffen', 'schilde', 'begleiter', 'kenntnisse'] as const) { const l = dazu<{ name: string }>(h[k], a[k]); if (l.length) (h as unknown as Record<string, unknown>)[k] = l }
  if (nurTool.length) hinweise.push(`Nicht im Excel-Bogen, aus dem Tool behalten: ${nurTool.join(', ')}.`)

  if (opt.besitz) {
    h.geld = a.geld; h.ausruestung = a.ausruestung
    const ist = (x: { titel: string }) => BESITZ.includes(x.titel)
    h.weiteres = [...(a.weiteres ?? []).filter(ist), ...(h.weiteres ?? []).filter(x => !ist(x))]
  }
  if (opt.boni) {
    const eigene = Object.fromEntries(Object.entries(a.anpassungen ?? {}).filter(([, v]) => v.grund !== VON_HAND))
    if (Object.keys(eigene).length) h.anpassungen = { ...h.anpassungen, ...eigene }
    const mit = <T extends { name: string; anp?: unknown }>(l: T[], v: T[] | undefined) => l.map(w => { const x = v?.find(y => gleich(y.name, w.name)); return x?.anp ? { ...w, anp: x.anp } : w })
    h.waffen = mit(h.waffen, a.waffen)
    if (h.fernwaffen) h.fernwaffen = mit(h.fernwaffen, a.fernwaffen)
  }
  n = { ...n, held: h }

  // Steigerungen aus dem Protokoll
  let ap = 0
  const uebernommen: LogEntry[] = [], log = mitIds(alt.log), imBogen: string[] = []
  if (opt.steigerungen) {
    const fertig = new Set<string>()
    for (const e of log) {
      if (!e.art || !e.name || e.art === 'konto') continue
      const name = e.name
      if (e.art === 'abbau') { uebernommen.push(e); ap += e.ap; continue }
      if (e.art === 'sf') {
        if (n.held.sf.some(x => gleich(x, name)) || !a.sf.includes(name)) { imBogen.push(name); continue }
        n = { ...n, held: { ...n.held, sf: [...n.held.sf, name] } }; uebernommen.push(e); ap += e.ap; continue
      }
      if (e.art === 'zauberneu' || e.art === 'talentneu' || e.art === 'kampfneu') {
        const f = e.art === 'zauberneu' ? 'zauber' : e.art === 'kampfneu' ? 'kampftalente' : 'talente', x = (a[f] as { name: string }[]).find(y => y.name === name)
        if (!x || (n.held[f] as { name: string }[]).some(y => gleich(y.name, name))) { imBogen.push(name); continue }
        const start = f === 'zauber' ? { ...x, zfw: 0 } : { ...x, taw: 0 }
        n = { ...n, held: { ...n.held, [f]: [...(n.held[f] as object[]), start] } }; uebernommen.push(e); ap += e.ap; continue
      }
      const art = e.art as PostenArt, id = art + '|' + name
      if (!WERTE.includes(art) || fertig.has(id)) continue
      fertig.add(id)
      const alle = log.filter(x => x.art === art && x.name === name && x.von !== undefined && x.bis !== undefined)
      const vorher = spielwert(alt, art, name), jetzt = spielwert(n, art, name)
      if (vorher === null || jetzt === null) { if (vorher !== null) hinweise.push(`${name} steht nicht im neuen Bogen, die Steigerung wurde nicht übernommen.`); continue }
      let rest = Math.min(vorher - jetzt, alle.reduce((s, x) => s + x.bis! - x.von!, 0))
      if (rest <= 0) { imBogen.push(name); continue }
      const teil: LogEntry[] = []
      for (const x of [...alle].reverse()) {
        if (rest <= 0) break
        const ganz = x.bis! - x.von!, d = Math.min(ganz, rest)
        teil.unshift({ ...x, von: 0, bis: d, ap: d === ganz ? x.ap : Math.round((x.ap * d) / ganz) }); rest -= d
      }
      let w = postenInfo(n, art, name)!.wert
      for (const x of teil) { const d = x.bis!; uebernommen.push({ ...x, von: w, bis: w + d, text: x.text.replace(/-?\d+ → -?\d+/, `${w} → ${w + d}`) }); w += d; ap += x.ap }
      n = setzeWert(n, art, name, w)
    }
    if (imBogen.length) hinweise.push(`Schon im neuen Excel-Bogen enthalten, nicht noch einmal gerechnet: ${[...new Set(imBogen)].join(', ')}.`)
    if (log.some(e => e.art === 'konto')) hinweise.push('Frühere Korrekturen am AP-Konto sind nicht übernommen. Bitte die freien AP prüfen.')
  }
  uebernommen.sort((x, y) => log.findIndex(e => e.id === x.id) - log.findIndex(e => e.id === y.id))

  // Von Hand Ergänztes, das weder im Bogen noch im Protokoll steht: nennen statt still verlieren
  const fehlt = [
    ...a.zauber.filter(z => !n.held.zauber.some(y => gleich(y.name, z.name))).map(z => z.name),
    ...a.talente.filter(t => t.taw > 0 && !n.held.talente.some(y => gleich(y.name, t.name))).map(t => t.name),
    ...a.sf.filter(x => !n.held.sf.some(y => gleich(y, x))),
  ]
  if (fehlt.length) hinweise.push(`Bisher im Tool, aber nicht im neuen Bogen (nicht übernommen): ${fehlt.join(', ')}.`)
  const attr = ATTRS.filter((k: Attr) => (spielwert(alt, 'eigenschaft', k) ?? 0) > (spielwert(n, 'eigenschaft', k) ?? 0))
  if (attr.length) hinweise.push(`Niedriger als bisher im Tool: ${attr.join(', ')}.`)

  if (opt.zustand) {
    const v = abgeleitet(a), m = abgeleitet(n.held)
    const w = (akt: number, vMax: number, nMax: number) => (akt >= vMax ? nMax : Math.min(akt, nMax))
    n = { ...n, status: { ...n.status, lep: w(alt.status.lep, v.LeP, m.LeP), aup: w(alt.status.aup, v.AuP, m.AuP), asp: w(alt.status.asp, v.AsP, m.AsP), wunden: alt.status.wunden, ...(n.held.karmaenergie ? { kap: w(alt.status.kap ?? 0, a.karmaenergie ?? 0, n.held.karmaenergie) } : {}) } }
  }
  const frei = neu.apFrei - ap
  if (frei < 0) hinweise.push(`Die behaltenen Steigerungen kosten ${ap} AP, der Bogen hat nur ${neu.apFrei} frei: ${-frei} AP fehlen.`)
  return { stand: { ...n, apFrei: Math.max(0, frei), apAusgegeben: ap, log: uebernommen }, ap, behalten: uebernommen.length, hinweise }
}
