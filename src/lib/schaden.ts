/** zfp: 0 = ohne ZfP, 1 = plus ZfP, k > 1 = plus ZfP geteilt durch k (kaufmännisch gerundet, wie im Armatrutz-Beispiel der Regelwerke). */
export interface Formel { n: number; s: number; add: number; zfp: number }

// Liest Schadensformeln wie 2W6+ZfP, 5W6+ZfP/2 (ZfP-Sterne), 1W+1 (W = W6), 1W6-2 oder nur ZfP.
export function parseFormel(text: string): Formel | null {
  const t = text.replace(/,/g, '').replace(/[−–]/g, '-')
  const zfpTeil = (s: string) => { const m = /ZfP\*?\s*(?:\/\s*(\d+))?/i.exec(s); return m ? (m[1] ? Number(m[1]) : 1) : 0 }
  const m = /(\d*)\s*W\s*(\d*)\s*((?:[+-]\s*(?:\d+(?!\d*\s*W)|ZfP\*?(?:\s*\/\s*\d+)?))*)/i.exec(t)
  if (m && (m[1] || m[2] || m[3])) {
    const rest = m[3] ?? ''
    const zfp = zfpTeil(rest)
    const zahl = [...rest.replace(/ZfP\*?(\s*\/\s*\d+)?/gi, '').matchAll(/([+-])\s*(\d+)/g)].reduce((a, x) => a + (x[1] === '-' ? -1 : 1) * Number(x[2]), 0)
    return { n: m[1] ? Number(m[1]) : 1, s: m[2] ? Number(m[2]) : 6, add: zahl, zfp }
  }
  if (/^\s*ZfP\*?/i.test(t)) return { n: 0, s: 6, add: 0, zfp: zfpTeil(t) }
  return null
}
export const zfpAnteil = (f: Formel, zfp: number) => (f.zfp ? Math.floor(zfp / f.zfp + 0.5) : 0)
export const formelText = (f: Formel) =>
  [f.n ? `${f.n}W${f.s}` : '', f.zfp ? `${f.n ? '+' : ''}ZfP*${f.zfp > 1 ? '/' + f.zfp : ''}` : '', f.add ? (f.add > 0 && (f.n || f.zfp) ? '+' : '') + f.add : ''].join('')

export interface Wurf { wuerfe: number[]; summe: number }
export function wuerfeln(n: number, s: number, rng: () => number = Math.random): Wurf {
  const wuerfe = Array.from({ length: Math.max(0, n) }, () => 1 + Math.floor(rng() * s))
  return { wuerfe, summe: wuerfe.reduce((a, b) => a + b, 0) }
}

/** KK-Bonus auf TP: Schwelle/Schritt, z. B. 11/5. Unter der Schwelle gilt jeder angefangene Schritt als −1 (Annahme, bitte prüfen). */
export function tpKk(kk: number, schwelle: number, schritt: number): number {
  const d = kk - schwelle
  return d >= 0 ? Math.floor(d / schritt) : -Math.ceil(-d / schritt)
}
export function parseTpKk(t?: string): [number, number] | null {
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec((t ?? '').trim())
  return m ? [Number(m[1]), Number(m[2])] : null
}

/** Wunden: SP über Wundschwelle (KO/2) = 1 Wunde, über 2× = 2, … */
export function wunden(sp: number, ws: number): number {
  return ws > 0 && sp > ws ? Math.floor((sp - 1) / ws) : 0
}
export interface Treffer { tp: number; rs: number; sp: number; wunden: number; ruestungVerschleiss: number }
export function nachRuestung(tp: number, rs: number, ko: number, ignoriereRs = false, wsMod = 0): Treffer {
  const eff = ignoriereRs ? 0 : Math.max(0, rs)
  const sp = Math.max(0, tp - eff)
  const ws = Math.ceil(ko / 2) + wsMod
  return { tp, rs: eff, sp, wunden: wunden(sp, ws), ruestungVerschleiss: Math.floor(tp / 10) }
}
