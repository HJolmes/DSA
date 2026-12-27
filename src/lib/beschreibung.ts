import { kvLaden, kvSpeichern, QUELLE } from './regeln'

/** Beschreibungen zu Talenten, SF, Vor- und Nachteilen. Sie werden erst beim Nutzer geladen (gleiche Quelle wie die Regeldaten) und sind nicht Teil dieses Repos. */
export type BArt = 'talent' | 'sf' | 'teil'
export interface Beschreibung { a: BArt; n: string; /** kurz */ t: string; /** ausführlich */ l?: string; /** Voraussetzungen */ v?: string }

const ART: [string, BArt][] = [
  ['vor-nachteile/sonderfertigkeiten-allgemein', 'sf'], ['kampf/kampfregeln', 'sf'],
  ['sonderfertigkeiten/magische-sonderfertigkeiten', 'sf'], ['sonderfertigkeiten/allgemeine-sonderfertigkeiten', 'sf'],
  ['talente/talentregeln', 'talent'], ['vor-nachteile/vorteile', 'teil'], ['vor-nachteile/nachteile', 'teil'], ['vor-nachteile/schlechte-eigenschaften', 'teil'],
]
const rein = (s: string) => s.replace(/\[\[(?:[^\]|]*\\?\|)?([^\]]*)\]\]/g, '$1').replace(/\*\((?:Errata)[^)]*\)\*/g, '').replace(/\*\*|\\(?=[*|])/g, '').replace(/\*([^*]+)\*/g, '$1').replace(/\s+/g, ' ').trim()
/** Vergleichsname: Kürzel wie „(ZH)“, Sternchen, Klammerzusätze, Leerzeichen und Groß-/Kleinschreibung zählen nicht. */
export const bnorm = (s: string) => s.toLowerCase().replace(/\[.*?\]|\(.*?\)+/g, ' ').replace(/\*/g, '').replace(/schnellladen/, 'schnelladen').replace(/[^a-zäöüß0-9]+/g, ' ').trim()
const NAME = /^(talent|sf|name|gabe|manöver|stil)$/, TEXT = /^(wichtigste besonderheiten|besonderheiten?|effekt|kurzbeschreibung|haupteffekt|boni)$/

/** Liest Tabellen mit Namens- und Wirkungsspalte sowie Abschnitte „## Name“ mit Fließtext. */
export function parseBeschreibungen(md: string, a: BArt): Beschreibung[] {
  const out: Beschreibung[] = []
  let cols: string[] | null = null, ab: Beschreibung | null = null
  for (const roh of md.split(/\r?\n/)) {
    const h = /^(#{2,4})\s+(.*)$/.exec(roh)
    if (h) { cols = null; ab = a !== 'teil' ? { a, n: rein(h[2]).replace(/\s+(Basis|Spezial)$/, ''), t: '', l: '' } : null; if (ab) out.push(ab); continue }
    if (/^---+\s*$/.test(roh)) { ab = null; continue }
    if (!roh.startsWith('|')) { cols = null; if (ab) { const z = rein(roh.replace(/^\s*-\s+/, '• ')); if (z && !z.startsWith('>') && !/^(•?\s*)(Typ|Voraussetzungen|Kosten|Verbreitung|Synergien|Erlernen):|^• (Verbilligt auf )?\d+ AP\b/.test(z)) ab.l += (ab.l ? '\n' : '') + z } continue }
    const c = roh.replace(/^\||\|\s*$/g, '').split(/(?<!\\)\|/).map(rein)
    if (c.every(x => /^[-: ]*$/.test(x))) continue
    if (!cols) { cols = c.map(x => x.toLowerCase()); continue }
    const i = cols.findIndex(x => TEXT.test(x)), sf = cols.findIndex(x => x.startsWith('voraus') || x === 'sf nötig')
    if (!NAME.test(cols[0]) || i < 1) continue
    const man = cols.findIndex(x => x.startsWith('enthaltene')), an = cols.findIndex(x => x.startsWith('ansage')), leer = (x?: string) => !x || /^[–—−-]$/.test(x)
    let t = leer(c[i]) || /^\S+(-| )(manöver|manöver verbessert)$/i.test(c[i]) || /Manöver(?: verbessert)?$/.test(c[i]) ? '' : c[i]
    if (t && man > 0 && !leer(c[man])) t += `. Enthält: ${c[man]}`
    if (t && an > 0 && !leer(c[an])) t += ` (Erschwernis: ${c[an]})`
    out.push({ a, n: c[0], t, ...(sf > 0 && !leer(c[sf]) ? { v: c[sf] } : {}) })
  }
  return out.filter(x => x.t || x.l || x.v)
}

const GELAENDE = /^(dschungel|eis|gebirgs|höhlen|maraskan|meeres|steppen|sumpf|wald|wüsten)kundig$/
const ALIAS: Record<string, string> = { 'schriftl ausdruck': 'schriftlicher ausdruck', 'kristallzüchter': 'kristallzucht', 'waffenlos bornländisch': 'bornländischer gossen stil', 'waffenlos gladiatorenstil': 'gladiatorenstil', 'waffenlos hammerfaust': 'hammerfaust stil', 'waffenlos hruruzat': 'hruruzat', 'waffenlos mercenario': 'mercenario', 'waffenlos unauer schule': 'ringer nach unauer schule' }
/** Alle Namen, unter denen ein Eintrag gilt: „Astrale Regeneration I/II/III“ steht für jede Stufe. */
const namen = (n: string): string[] => {
  const m = /^(.*?)\s*\b((?:I{1,3}|IV|V)(?:\/(?:I{1,3}|IV|V))+)/.exec(n)
  return m ? m[2].split('/').map(x => bnorm(`${m[1]} ${x}`)) : [bnorm(n)]
}
/** Beschreibung zu einem Namen vom Heldenbogen, auch mit Zusatz („Merkmalskenntnis Scha“, „Arroganz 5“). Mehrere Fundstellen werden zusammengeführt. */
export function findeBeschreibung(l: Beschreibung[], a: BArt, name: string): Beschreibung | null {
  // „Begabung für [Merkmal] Scha“: das Wort in der eckigen Klammer entscheidet
  const beg = a === 'teil' ? /^(Begabung|Unfähigkeit) für \[([^\]]+)\]/i.exec(name) : null
  if (beg) { const w = beg[2].slice(0, 6).toLowerCase(), e = l.find(x => x.a === a && x.n.toLowerCase().startsWith(beg[1].toLowerCase() + ' für [') && x.n.toLowerCase().split('[')[1].includes(w)); if (e) return e }
  let n = bnorm(name.split(':')[0]); n = ALIAS[n] ?? (GELAENDE.test(n) ? 'geländekunde' : n)
  const treffer = (f: (x: string) => boolean) => l.filter(x => x.a === a && namen(x.n).some(f))
  // Bei „Adlig (Amtsadel)“ zuerst den Eintrag mit demselben Klammerzusatz
  let g = treffer(x => x === n || x.replace(/ /g, '') === n.replace(/ /g, ''))
  const zus = /\((.+)\)/.exec(name)?.[1].toLowerCase(); const genau = zus ? g.filter(x => x.n.toLowerCase().includes(`(${zus}`)) : []
  if (genau.length) g = genau
  if (!g.length) { const len = (x: Beschreibung) => Math.max(...namen(x.n).filter(y => n.startsWith(y + ' ')).map(y => y.length)); const k = treffer(x => x.length > 2 && n.startsWith(x + ' ')), max = Math.max(0, ...k.map(len)); g = k.filter(x => len(x) === max) }
  if (!g.length) return null
  return { a, n: g[0].n, t: g.find(x => x.t)?.t ?? '', l: g.find(x => x.l)?.l, v: g.find(x => x.v)?.v }
}

const KEY = 'beschreibungen-1', TAGE = 14 * 864e5
interface Ablage { geladen: number; l: Beschreibung[] }
let lauf: Promise<Beschreibung[]> | null = null
/** Beim ersten Bedarf laden, danach aus dem Browserspeicher (auch offline). */
export function ladeBeschreibungen(): Promise<Beschreibung[]> {
  return lauf ??= (async () => {
    const alt = await kvLaden<Ablage>(KEY)
    if (alt && Date.now() - alt.geladen < TAGE) return alt.l
    try {
      const l = (await Promise.all(ART.map(async ([p, a]) => {
        const r = await fetch(`https://raw.githubusercontent.com/${QUELLE.owner}/${QUELLE.repo}/${QUELLE.branch}/wiki/dsa-4.1/${p}.md`)
        if (!r.ok) throw new Error(`${p}: ${r.status}`)
        return parseBeschreibungen(await r.text(), a)
      }))).flat()
      await kvSpeichern<Ablage>(KEY, { geladen: Date.now(), l })
      return l
    } catch (e) { if (alt) return alt.l; throw e }
  })().catch(e => { lauf = null; throw e })
}
