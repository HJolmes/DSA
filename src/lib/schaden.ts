export interface Formel { n: number; s: number; add: number; zfp: boolean }

/** Liest Schadensformeln wie „2W6+ZfP*“, „1W+1“ (W = W6), „3W6“, „1W+0“. */
export function parseFormel(text: string): Formel | null {
  const m = /(\d*)\s*W\s*(\d*)\s*(?:([+-])\s*(\d+|ZfP\*?))?/i.exec(text.replace(/,/g, ''))
  if (!m || (!m[1] && !m[2] && !m[3])) return null
  const zfp = !!m[4] && /^zfp/i.test(m[4])
  return { n: m[1] ? Number(m[1]) : 1, s: m[2] ? Number(m[2]) : 6, add: !zfp && m[4] ? (m[3] === '-' ? -1 : 1) * Number(m[4]) : 0, zfp: zfp && m[3] !== '-' }
}
export const formelText = (f: Formel) => `${f.n}W${f.s}${f.add ? (f.add > 0 ? '+' : '') + f.add : ''}${f.zfp ? '+ZfP*' : ''}`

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

/** Wunden: SP über Wundschwelle (KO/2) = 1 Wunde, über 2× = 2, … (Wundschwelle nach Waffe/Zustand ggf. angepasst). */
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
