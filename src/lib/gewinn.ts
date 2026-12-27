import type { Held, Spielstand } from './types'
import { ATTRS, ATTR_NAMES, type Attr } from './types'
import { abgeleitet, beAbzug, effBe, eig, normProbe, probe, wert } from './calc'
import { plan, postenInfo, setzeWert, type PostenArt } from './steigerung'

/** Exakte Erfolgschance einer 3W20-Probe in Prozent (alle 8000 Würfe). */
export function chance(eigenschaften: number[], taw: number): number {
  let n = 0
  for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) for (let c = 1; c <= 20; c++) if (probe(eigenschaften, taw, 0, [a, b, c]).erfolg) n++
  return n / 80
}
export interface Gewinn { wert: number; /** mit Bonus oder festem Wert */ zeigt: number; max: number | null; ap: number | null; fehler?: string; /** Erfolgschance jetzt und nach +1 */ chance?: [number, number]; abzug?: number; zeilen: string[] }
const ABGELEITET = { LeP: 'Lebensenergie', AuP: 'Ausdauer', AsP: 'Astralenergie', MR: 'Magieresistenz', INI: 'Initiative-Basis', ATB: 'Attacke-Basis', PAB: 'Parade-Basis', FKB: 'Fernkampf-Basis', Wundschwelle: 'Wundschwelle' } as const
const probeWerte = (h: Held, p: string[]) => { const n = p.map(normProbe); return n.length === 3 && n.every(x => x in h.eigenschaften) ? n.map(x => eig(h, x as Attr)) : null }

/** Was der nächste Punkt bringt. */
export function gewinn(s: Spielstand, art: PostenArt, name: string, fern = false): Gewinn | null {
  const h = s.held, i = postenInfo(s, art, name)
  if (!i) return null
  const p = plan(s, art, name, i.wert + 1), schluessel = ({ talent: 'T:', kampf: 'T:', zauber: 'Z:', eigenschaft: 'E:' } as Partial<Record<PostenArt, string>>)[art]
  const g: Gewinn = { wert: i.wert, zeigt: schluessel ? wert(h, schluessel + name, i.wert) : i.wert, max: i.max, ap: p.fehler ? null : p.summe, fehler: p.fehler, zeilen: [] }
  if (art === 'talent' || art === 'zauber') {
    const t = art === 'talent' ? h.talente.find(x => x.name === name) : undefined, z = art === 'zauber' ? h.zauber.find(x => x.name === name) : undefined
    const w = probeWerte(h, (t ?? z)!.probe)
    if (w) { g.abzug = t ? beAbzug(t.be, effBe(h)) : 0; const taw = wert(h, (t ? 'T:' : 'Z:') + name, i.wert) - g.abzug; g.chance = [chance(w, taw), chance(w, taw + 1)] }
    g.zeilen.push(`1 Punkt mehr, um zu hohe Würfel auszugleichen, und bis zu 1 ${t ? 'TaP*' : 'ZfP*'} mehr Ergebnis.`)
  } else if (art === 'eigenschaft') {
    const a = abgeleitet(h), n = abgeleitet(setzeWert(s, art, name, i.wert + 1).held)
    for (const k of Object.keys(ABGELEITET) as (keyof typeof ABGELEITET)[]) if (a[k] !== n[k] && (k !== 'AsP' || a.AsP > 0)) g.zeilen.push(`${ABGELEITET[k]} ${a[k]} → ${n[k]}`)
    if (!g.zeilen.length) g.zeilen.push('Lebensenergie, Kampfwerte und Co. ändern sich mit diesem einen Punkt noch nicht (Rundung).')
    const zahl = (l: { probe: string[] }[]) => l.filter(x => x.probe.map(normProbe).includes(name)).length, t = zahl(h.talente), z = zahl(h.zauber)
    if (t + z) g.zeilen.push(`Leichtere Proben auf ${[t && `${t} deiner Talente`, z && `${z} deiner Zauber`].filter(Boolean).join(' und ')}.`)
  } else if (art === 'kampf') g.zeilen.push(fern ? 'Fernkampfwert mit diesen Waffen +1.' : 'Attacke oder Parade mit diesen Waffen +1, du verteilst den Punkt selbst.')
  else if (art === 'zukauf') g.zeilen.push(`${ABGELEITET[name as 'LeP']} ${abgeleitet(h)[name as 'LeP']} → ${abgeleitet(h)[name as 'LeP'] + 1}`)
  else if (art === 'sprache') g.zeilen.push(i.max ? `Du beherrschst ${i.wert} von ${i.max} Punkten. Bei ${i.max} sprichst oder schreibst du so gut wie ein Einheimischer.` : 'Du verstehst mehr und drückst dich besser aus.')
  else g.zeilen.push('Proben auf die zugehörigen Rituale oder Liturgien werden um 1 Punkt leichter.')
  return g
}
export const attrName = (n: string) => (ATTRS as readonly string[]).includes(n) ? `${ATTR_NAMES[n as Attr]} (${n})` : n
