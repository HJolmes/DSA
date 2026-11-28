import type { Spielstand } from '../lib/types'
export interface P { s: Spielstand; setS: (f: (s: Spielstand) => Spielstand) => void }
