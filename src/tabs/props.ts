import type { Held, Spielstand } from '../lib/types'
import type { Regeldaten } from '../lib/regeln'
export interface P { s: Spielstand; setS: (f: (s: Spielstand) => Spielstand) => void; edit?: boolean; regeln?: Regeldaten | null }
export const patch = (setS: P['setS'], p: Partial<Held>) => setS(x => ({ ...x, held: { ...x.held, ...p } }))
