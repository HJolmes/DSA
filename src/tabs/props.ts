import type { Held, Spielstand } from '../lib/types'
export interface P { s: Spielstand; setS: (f: (s: Spielstand) => Spielstand) => void; edit?: boolean }
export const patch = (setS: P['setS'], p: Partial<Held>) => setS(x => ({ ...x, held: { ...x.held, ...p } }))
