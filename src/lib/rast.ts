import type { Attr, Held, Spielstand } from './types'
import { abgeleitet, eig } from './calc'

/** Regeneration pro Nacht, Formeln wie im Excel-Bogen (Blatt „Kampfwerte“, S50–S55). */
export interface RastRegel { lep: { w6: boolean; plus: number }; asp: { w6: boolean; plus: number } | null; kap: boolean; teileLep: string[]; teileAsp: string[]; leit: Attr }

const stufe = (s: string) => ({ I: 1, II: 2, III: 3 } as Record<string, number>)[s.toUpperCase()] ?? (Number(s) || 0)
/** Leiteigenschaft wie im Bogen: KL für Magier, Druiden, Scharlatane, Alchimisten, Zibilijas; sonst IN. */
export const leitVorgabe = (h: Held): Attr => h.leiteigenschaft ?? (/magier|druide|scharlatan|alchimist|zibilja/i.test(h.profession) || h.sf.some(x => /^Repräsentation (Mag|Srl|Dru|Alch)/i.test(x)) ? 'KL' : 'IN')

export function rastRegel(h: Held): RastRegel {
  const vor = h.vorteile.join(', '), nach = [h.nachteileText, ...(h.nachteile ?? []).map(n => n.name)].join(', '), hat = (n: string) => h.sf.some(x => x.toLowerCase() === n.toLowerCase())
  const teileLep: string[] = [], teileAsp: string[] = [], leit = leitVorgabe(h)
  let lep = 0, asp = 0
  const heil = stufe(/Schnelle Heilung\s*(III|II|I|\d)?/i.exec(vor)?.[1] ?? '')
  const l = (n: number, t: string) => { if (n) { lep += n; teileLep.push(`${t} ${n > 0 ? '+' : '−'}${Math.abs(n)}`) } }
  const z = (n: number, t: string) => { if (n) { asp += n; teileAsp.push(`${t} ${n > 0 ? '+' : '−'}${Math.abs(n)}`) } }
  l(heil, 'Schnelle Heilung'); l(/Schlechte Regeneration/i.test(nach) ? -1 : 0, 'Schlechte Regeneration')
  const meister = hat('Meisterliche Regeneration')
  if (meister) z(Math.round(eig(h, leit) / 3) + 3, `Meisterliche Regeneration (${leit} ${eig(h, leit)}/3 + 3)`)
  else z(hat('Regeneration II') ? 2 : hat('Regeneration I') ? 1 : 0, hat('Regeneration II') ? 'Regeneration II' : 'Regeneration I')
  z(stufe(/Astrale Regeneration\s*(III|II|I|\d)/i.exec(vor)?.[1] ?? ''), 'Astrale Regeneration')
  z(/Astraler Block/i.test(nach) ? -1 : 0, 'Astraler Block'); z(/Heimwehkrank/i.test(nach) ? -1 : 0, 'Heimwehkrank')
  return { lep: { w6: true, plus: lep }, asp: abgeleitet(h).AsP > 0 ? { w6: !meister, plus: asp } : null, kap: !!h.karmaenergie, teileLep, teileAsp, leit }
}
export const rastFormel = (r: { w6: boolean; plus: number }) => r.w6 ? `1W6${r.plus ? (r.plus > 0 ? '+' : '−') + Math.abs(r.plus) : ''}` : String(r.plus)

export interface RastWurf { lep: number; asp: number; textLep: string; textAsp: string }
/** Würfelt eine Nacht: Grundwert, +1 bei gelungener KO- bzw. IN-Probe (W20 ≤ Wert), dazu Zu-/Abschlag. Nie unter 0. */
export function wuerfleRast(h: Held, modLep = 0, modAsp = 0, w: (n: number) => number = n => 1 + Math.floor(Math.random() * n)): RastWurf {
  const r = rastRegel(h)
  const eins = (x: { w6: boolean; plus: number }, a: Attr, mod: number) => {
    const g = x.w6 ? w(6) : 0, p = w(20), ziel = eig(h, a), ok = p <= ziel
    const teile = [x.w6 ? `W6: ${g}` : '', x.plus ? `${x.plus > 0 ? '+' : '−'}${Math.abs(x.plus)}` : '', mod ? `Zu-/Abschlag ${mod > 0 ? '+' : '−'}${Math.abs(mod)}` : '', `${a}-Probe ${p} gegen ${ziel}: ${ok ? '+1' : 'misslungen'}`]
    return { n: Math.max(0, g + x.plus + mod + (ok ? 1 : 0)), t: teile.filter(Boolean).join(' · ') }
  }
  const l = eins(r.lep, 'KO', modLep), z = r.asp ? eins(r.asp, 'IN', modAsp) : { n: 0, t: '' }
  return { lep: l.n, asp: z.n, textLep: l.t, textAsp: z.t }
}
/** Werte gutschreiben, höchstens bis zum Maximum. */
export function raste(s: Spielstand, lep: number, asp: number, ausdauer: boolean): Spielstand {
  const a = abgeleitet(s.held), auf = (x: number, d: number, max: number) => Math.max(x, Math.min(max, x + Math.max(0, d)))
  return { ...s, status: { ...s.status, lep: auf(s.status.lep, lep, a.LeP), asp: auf(s.status.asp, asp, a.AsP), aup: ausdauer ? Math.max(s.status.aup, a.AuP) : s.status.aup, ...(s.held.karmaenergie ? { kap: auf(s.status.kap ?? 0, 1, s.held.karmaenergie) } : {}) } }
}
