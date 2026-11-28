import { probe as wuerfle } from './calc'
import { parseFormel, zfpAnteil } from './schaden'
import type { ZauberEintrag } from './regeln'

/** Exakte Verteilung einer 3W20-Probe (8000 Würfe): Erfolgswahrscheinlichkeit und TaP*-Verteilung (nur Erfolge). */
export function tapVerteilung(werte: number[], zfw: number, erschwernis = 0): { pErfolg: number; tap: Map<number, number>; eTap: number } {
  const tap = new Map<number, number>()
  let erfolg = 0, eTap = 0
  for (let a = 1; a <= 20; a++) for (let b = 1; b <= 20; b++) for (let c = 1; c <= 20; c++) {
    const r = wuerfle(werte, zfw, erschwernis, [a, b, c])
    if (!r.erfolg) continue
    erfolg++; eTap += r.tapStern
    tap.set(r.tapStern, (tap.get(r.tapStern) ?? 0) + 1)
  }
  const n = 8000
  return { pErfolg: erfolg / n, tap: new Map([...tap].map(([k, v]) => [k, v / n])), eTap: eTap / n }
}
/** Verteilung der Augensumme von n Würfeln mit s Seiten. */
export function wuerfelVerteilung(n: number, s: number): Map<number, number> {
  let d = new Map<number, number>([[0, 1]])
  for (let i = 0; i < n; i++) {
    const nd = new Map<number, number>()
    for (const [summe, p] of d) for (let f = 1; f <= s; f++) nd.set(summe + f, (nd.get(summe + f) ?? 0) + p / s)
    d = nd
  }
  return d
}

export type SchadenArt = 'LeP' | 'direkt' | 'AuP'
export interface Modell {
  name: string; formel: { n: number; s: number; add: number; zfp: number }; art: SchadenArt; ignoriertRs: boolean
  wuerfelMaxZfw: boolean; kosten: { fix?: number; proPunkt?: number }; quelle: 'Buch' | 'Vault'; hinweis?: string; vergleich: boolean
}
export function kostenAusText(text: string): { fix?: number; proPunkt?: number } {
  const pro = /(\d+)\s*AsP\s*pro\s*(?:zugefügtem\s*)?(?:Schadenspunkt|SP|TP|LeP)/i.exec(text)
  if (pro) return { proPunkt: Number(pro[1]) }
  if (/TP\s*in\s*AsP/i.test(text)) return { proPunkt: 1 }
  const fix = /(\d+)\s*AsP/i.exec(text)
  return fix ? { fix: Number(fix[1]) } : {}
}
/** Schadensmodell eines Zaubers. Buchwerte nur aus den Korrekturen (entry.schaden); sonst grobe Formel aus dem Vault-Text, als „Vault“ gekennzeichnet. */
export function modellAusEintrag(e: ZauberEintrag): Modell | null {
  const sr = e.schaden
  if (sr) {
    const f = parseFormel(sr.formel)
    if (!f) return null
    return { name: e.name, formel: f, art: sr.art ?? 'LeP', ignoriertRs: !!sr.ignoriertRs, wuerfelMaxZfw: !!sr.wuerfelMaxZfw, kosten: kostenAusText(e.kosten), quelle: e.buch ? 'Buch' : 'Vault', hinweis: sr.hinweis, vergleich: sr.vergleich !== false }
  }
  const m = /(\d*W\d*\s*(?:[+-]\s*(?:\d+|ZfP\*?))?)\s*(?:SP|TP|Schaden)/i.exec(e.wirkung) ?? /Schaden:\s*([^.]*)/i.exec(e.wirkung)
  const f = m ? parseFormel(m[1]) : null
  if (!f || !/Scha/i.test(e.merkmale.join(','))) return null
  return { name: e.name, formel: f, art: 'LeP', ignoriertRs: /durchdring|ignoriert.*(RS|Rüstung)/i.test(e.wirkung), wuerfelMaxZfw: /ZfW\s*Würfel|max\.?\s*ZfW/i.test(e.kosten + e.wirkung), kosten: kostenAusText(e.kosten), quelle: 'Vault', vergleich: true }
}

export interface Erwartung { pErfolg: number; eTap: number; schaden: number; tp: number; kosten: number; asPProSchaden: number }
/** Erwarteter Schaden pro Wirken (Fehlschläge zählen 0), bei Ziel-RS `rs`. TP = Wurf + ZfP*-Anteil; AsP-Kosten pro Punkt auf die ungekürzten TP. */
export function erwartung(m: Modell, probeWerte: number[], zfw: number, rs = 0, erschwernis = 0, asp?: number): Erwartung {
  const v = tapVerteilung(probeWerte, zfw, erschwernis)
  const proP = m.kosten.proPunkt
  // AsP-Vorrat: Festkosten über dem Vorrat = kein Wirken. Kosten pro Punkt: höchstens AsP/Kosten Punkte.
  const kannWirken = !(asp !== undefined && m.kosten.fix !== undefined && m.kosten.fix > asp)
  const maxPunkte = asp !== undefined && proP ? asp / proP : Infinity
  const rsEff = m.ignoriertRs || m.art !== 'LeP' ? 0 : Math.max(0, rs)
  const rechne = (n: number) => {
    const dist = wuerfelVerteilung(n, m.formel.s)
    let schaden = 0, tp = 0
    for (const [t, pt] of v.tap) {
      const bonus = m.formel.add + zfpAnteil(m.formel, t)
      for (const [summe, pd] of dist) {
        let gesamt = Math.max(0, summe + bonus)
        // „ZfW Würfel“ (Ignifaxius): mehr TP als AsP lässt den Zauber misslingen; sonst (z. B. Fulminictus) werden nur so viele Punkte erzeugt, wie AsP reichen
        if (gesamt > maxPunkte) { if (m.wuerfelMaxZfw) continue; gesamt = maxPunkte }
        tp += pt * pd * gesamt
        schaden += pt * pd * Math.max(0, gesamt - rsEff)
      }
    }
    return { schaden, tp }
  }
  // Bei „ZfW Würfel“ wählt der Spieler die Würfelzahl vorab: hier die Zahl mit dem höchsten Erwartungswert
  let beste = rechne(m.wuerfelMaxZfw ? (Number.isFinite(maxPunkte) ? 1 : zfw) : m.formel.n)
  if (m.wuerfelMaxZfw && Number.isFinite(maxPunkte)) for (let n = 2; n <= zfw; n++) { const r = rechne(n); if (r.schaden > beste.schaden) beste = r }
  const { schaden, tp } = beste
  // AsP-Kosten je gelungenem Wirken (bei Fehlschlag hier nicht eingerechnet)
  const kostenErfolg = proP !== undefined ? (v.pErfolg ? tp / v.pErfolg * proP : 0) : (m.kosten.fix ?? 0)
  const schadenErfolg = v.pErfolg ? schaden / v.pErfolg : 0
  if (!kannWirken) return { pErfolg: v.pErfolg, eTap: v.eTap, schaden: 0, tp: 0, kosten: m.kosten.fix ?? 0, asPProSchaden: Infinity }
  return { pErfolg: v.pErfolg, eTap: v.eTap, schaden, tp, kosten: kostenErfolg, asPProSchaden: schadenErfolg > 0 ? kostenErfolg / schadenErfolg : Infinity }
}
