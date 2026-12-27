import { ATTRS, type Attr, type Held } from './types'
import { key, spalte, type Cells, type Formeln, type Workbook } from './xlsx'
import { abgeleitet, abgeleitetStd, type Abgeleitet } from './calc'
import { VON_HAND } from './boni'
import { ueberschrieben } from './heldenblattmehr'

const zelle = (a: string) => { const m = /^([A-Z]+)(\d+)$/.exec(a)!; return key(spalte(m[1]), Number(m[2])) }
const LEER: Cells = new Map()
const zahl = (s: string | undefined) => { const n = parseFloat(s ?? ''); return Number.isFinite(n) ? Math.trunc(n) : 0 }

/** Zellbereich eines im Bogen benannten Bereichs, z. B. RASSE = Tabellen_Rassen!$D:$AM. */
function bereich(wb: Workbook, namen: Record<string, string>, name: string) {
  const m = /^'?([^'!]+)'?!\$?([A-Z]+)(?:\$?(\d+))?(?::\$?([A-Z]+)(?:\$?(\d+))?)?$/.exec(namen[name]?.replace(/(\$[A-Z]+)\$(\d+)/g, '$1$2') ?? '')
  return m && wb[m[1]] ? { c: wb[m[1]], von: spalte(m[2]), bis: spalte(m[4] ?? m[2]), r: Number(m[3] ?? 1), rBis: Number(m[5] ?? m[3] ?? 1) } : null
}
/** Wie SVERWEIS/WVERWEIS im Bogen: Spalte mit der Überschrift suchen, Wert aus der n-ten Zeile. */
function wverweis(wb: Workbook, namen: Record<string, string>, name: string, kopf: string, n: number): number | null {
  const b = bereich(wb, namen, name)
  if (!b || !kopf) return null
  for (let c = b.von; c <= b.bis; c++) if ((b.c.get(key(c, b.r)) ?? '').toLowerCase() === kopf.toLowerCase()) return zahl(b.c.get(key(c, b.r + n - 1)))
  return null
}

/** Eigenschafts-Modifikatoren nach der Originalformel: Rasse + Kultur + Profession + Vor-/Nachteil. null = nicht berechenbar. */
export function eigenschaftsMods(wb: Workbook, namen: Record<string, string>): Record<Attr, number> | null {
  const g = wb.Generierung ?? LEER, k = (a: string) => g.get(zelle(a)) ?? ''
  const vt = bereich(wb, namen, 'VT_HEIGEN_B'), nt = bereich(wb, namen, 'NT_MEIGEN_WERT'), out = {} as Record<Attr, number>
  for (let i = 0; i < 8; i++) {
    const n = 17 + i, teile = [wverweis(wb, namen, 'RASSE', k('P5'), n), wverweis(wb, namen, 'KULTUR', k('P6'), n), wverweis(wb, namen, k('R7'), k('P9'), n)]
    if (teile.some(x => x === null)) return null
    let s = (teile as number[]).reduce((a, b) => a + b, 0)
    if (vt) for (let r = vt.r; r <= vt.rBis; r++) if (vt.c.get(key(vt.von, r)) === ATTRS[i]) { s += zahl(vt.c.get(key(vt.von + 1, r))); break }
    if (nt?.c.get(key(nt.von, nt.r)) === ATTRS[i]) s -= 1
    out[ATTRS[i]] = s
  }
  return out
}

const D_NAMEN: Record<string, string> = { ATB: 'AT-Basis', PAB: 'PA-Basis', FKB: 'FK-Basis', INI: 'INI-Basis' }

/**
 * Wo im Bogen eine Formel von Hand überschrieben ist, wird der Formelwert zum Standard und die Eingabe zum Bonus darüber.
 * Der Held spielt sich dadurch genau wie im Bogen, die Abweichung ist aber sichtbar und einzeln zurücknehmbar.
 */
export function trenneFormelwerte(held: Held, wb: Workbook, formeln: Formeln, namen: Record<string, string>): { held: Held; hinweise: string[] } {
  const hinweise: string[] = [], anp: NonNullable<Held['anpassungen']> = { ...held.anpassungen }, geaendert: string[] = [], offen: string[] = []
  const bonus = (k: string, b: number, text: string) => { if (b) { anp[k] = { bonus: b, grund: VON_HAND }; geaendert.push(`${text} ${b > 0 ? '+' : '−'}${Math.abs(b)}`) } }
  const gen = wb.Generierung ?? LEER, fg = formeln.Generierung, hb = wb.Heldenbogen ?? LEER
  let h: Held = { ...held }
  const vorher = abgeleitet(h)

  // Eigenschaften: Modifikator (Generierung G14–G21)
  const hand = ATTRS.filter((_, i) => gen.has(key(7, 14 + i)) && !fg?.has(key(7, 14 + i)))
  if (fg && hand.length && hand.length < 8) {
    const mods = eigenschaftsMods(wb, namen)
    if (!mods) offen.push(...hand)
    else {
      const e = { ...h.eigenschaften }
      for (const a of hand) {
        const d = zahl(gen.get(key(7, 14 + ATTRS.indexOf(a)))) - mods[a]
        e[a] = { ...e[a], aktuell: e[a].aktuell - d, mod: e[a].mod - d }
        bonus('E:' + a, d, a)
      }
      h.eigenschaften = e
      const w = h.abgeleitet.Wundschwelle, ko = held.eigenschaften.KO.aktuell
      if (typeof w === 'number') h.abgeleitet = { ...h.abgeleitet, Wundschwelle: w - Math.round(ko / 2) + Math.round(e.KO.aktuell / 2) }
    }
  }
  // Astralenergie (Heldenbogen K31): Summe der Einzelwerte, die der Bogen daneben führt
  const asp = h.abgeleitet.AsP
  if (hb.has(zelle('K31')) && formeln.Heldenbogen?.has(zelle('K29')) && !formeln.Heldenbogen.has(zelle('K31')) && typeof asp === 'object') {
    const summe = ['O31', 'P31', 'Q31'].reduce((n, a) => n + zahl(hb.get(zelle(a))), 0) + zahl(wb.Zauber1?.get(zelle('Q68'))) + zahl(wb.Eigenschaften?.get(zelle('N14')))
    h.abgeleitet = { ...h.abgeleitet, AsP: { ...asp, mod: asp.mod - (vorher.AsP - summe) } }
  }
  const std = abgeleitetStd(h)
  for (const k of Object.keys(std) as (keyof Abgeleitet)[]) bonus('D:' + k, vorher[k] - std[k], D_NAMEN[k] ?? k)

  // Talente: Startwert (Spalte B) = Paketwert (CY) + zusätzlich gewählt (D)
  const tal = wb.Talente ?? LEER
  const zeilen = new Map(ueberschrieben(tal, formeln.Talente, 157))
  const kuerze = <T extends { name: string; taw: number }>(l: T[]) => l.map(t => {
    const r = zeilen.get(t.name)
    if (!r) return t
    zeilen.delete(t.name)
    if (!formeln.Talente?.has(zelle('CY' + r))) { offen.push(t.name); return t }
    const d = zahl(tal.get(zelle('B' + r))) - zahl(tal.get(zelle('CY' + r))) - zahl(tal.get(zelle('D' + r)))
    bonus('T:' + t.name, d, t.name)
    return d ? { ...t, taw: t.taw - d } : t
  })
  h = { ...h, talente: kuerze(h.talente), kampftalente: kuerze(h.kampftalente) }

  // Sonderfertigkeiten: laut Formel nur, wenn das Paket sie enthält (Listen AH…) oder in D angekreuzt
  const sf = wb.SF ?? LEER, listen = new Set<string>()
  for (const [k, t] of formeln.SF ?? []) if (k.startsWith('2,')) for (const m of t.matchAll(/\$AH\$(\d+)/g)) listen.add(sf.get(zelle('AH' + m[1])) ?? '')
  const sfHand = ueberschrieben(sf, formeln.SF, 130).filter(([n, r]) => h.sf.includes(n) && (sf.get(zelle('D' + r)) ?? '').toUpperCase() !== 'X' && ![...listen].some(l => l.includes(n + ',')))
  for (const [n] of sfHand) anp['S:' + n] = { grund: VON_HAND }
  geaendert.push(...sfHand.map(([n]) => n))

  if (Object.keys(anp).length) h.anpassungen = anp
  if (geaendert.length) hinweise.push(`Im Excel-Bogen sind Formeln von Hand überschrieben. Standard ist jetzt der Formelwert, eure Eingabe steht als Bonus darüber (Karte „Boni & feste Werte“): ${geaendert.join(', ')}. Die Werte zum Spielen bleiben gleich. Das AP-Guthaben ist unverändert aus dem Bogen übernommen: bitte prüfen (Reiter „Steigern“ → AP-Konto korrigieren).`)
  if (offen.length) hinweise.push(`Von Hand überschrieben, Formelwert nicht berechenbar (Eingabe übernommen): ${offen.join(', ')}.`)
  const ei = wb.Eigenschaften ?? LEER
  const anders = ATTRS.flatMap((a, i) => { const k = key(2, 20 + i), v = ei.get(k), g = gen.get(key(8, 14 + i)); return v && g && formeln.Eigenschaften && !formeln.Eigenschaften.has(k) && zahl(v) !== zahl(g) ? [`${a} ${zahl(v)} statt ${zahl(g)}`] : [] })
  if (anders.length && anders.length < 8) hinweise.push(`Im Blatt „Eigenschaften“ steht von Hand ${anders.join(', ')}. Der Heldenbogen rechnet damit nicht; übernommen ist der Wert vom Heldenbogen.`)
  return { held: h, hinweise }
}
