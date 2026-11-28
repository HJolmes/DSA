import type { Regeldaten, SfKorrektur, ZauberEintrag } from './regeln'
import { gleicherZauber } from './regeln'

/** Eigene Korrekturen: Zauberwerte aus dem eigenen Buch. Sie überschreiben Vault-Werte feldweise und bleiben bei Vault-Updates erhalten. */
export type Korrektur = Partial<Omit<ZauberEintrag, 'name'>> & { name: string }
export interface Korrekturen { typ: 'korrekturen'; version: 1; erstellt: string; quelle?: string; zauber: Korrektur[]; sf?: SfKorrektur[] }
export const istKorrekturen = (x: unknown): x is Korrekturen => !!x && (x as Korrekturen).typ === 'korrekturen' && Array.isArray((x as Korrekturen).zauber)

const LEER: Omit<ZauberEintrag, 'name'> = {
  probe: [], komplexitaet: '', merkmale: [], kosten: '', dauer: '', reichweite: '', wirkungsdauer: '', ziel: '',
  repraesentationen: {}, quelle: '', wirkung: '',
}
/** Vault-Liste + Korrekturen. Korrektur-Felder gewinnen; Zauber nur in den Korrekturen werden ergänzt. */
export function zusammenfuehren(r: Regeldaten | null, k: Korrekturen | null): Regeldaten | null {
  if (!k || (!k.zauber.length && !k.sf?.length)) return r
  const basis: Regeldaten = { ...(r ?? { typ: 'regeldaten', version: '', geladen: '', quelle: '', zauber: [], sf: [] }), sfKorrekturen: k.sf ?? [] }
  const rest = [...k.zauber]
  const zauber = basis.zauber.map(z => {
    const i = rest.findIndex(c => gleicherZauber(c.name, z) || gleicherZauber(z.name, { name: c.name, alternativ: c.alternativ }))
    if (i < 0) return z
    const [c] = rest.splice(i, 1)
    return { ...z, ...Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)), name: z.name, buch: true } as ZauberEintrag
  })
  for (const c of rest) zauber.push({ ...LEER, ...c, buch: true })
  zauber.sort((a, b) => a.name.localeCompare(b.name, 'de'))
  return { ...basis, zauber }
}
