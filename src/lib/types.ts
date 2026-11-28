export type Attr = 'MU' | 'KL' | 'IN' | 'CH' | 'FF' | 'GE' | 'KO' | 'KK'
export const ATTRS: Attr[] = ['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK']
export const ATTR_NAMES: Record<Attr, string> = {
  MU: 'Mut', KL: 'Klugheit', IN: 'Intuition', CH: 'Charisma',
  FF: 'Fingerfertigkeit', GE: 'Gewandtheit', KO: 'Konstitution', KK: 'Körperkraft',
}
export type SktCol = 'A+' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'

export interface AttrVal { aktuell: number; gen: number; mod: number; zukauf: number }
export interface Talent {
  group: string; name: string; probe: Attr[]; be: string | null; taw: number; skt: SktCol | null
}
export interface Sprache { name: string; komp: number | null; taw: number }
export interface Kampftalent { name: string; skt: SktCol; be: string; taw: number; atPlus?: number }
export interface Zauber {
  name: string; zfw: number; skt: SktCol; haus: boolean; merkmal: string
  art?: string; probe: string[]; probeWerte?: string; dauer?: string; kosten?: string
  reichweite?: string; wirkungsdauer?: string
}
export interface Waffe {
  name: string; talent: string; tp: string; dk: string; at: number | null; pa: number | null
  wmAt: number; wmPa: number; ini: number; bf: string; tpkk?: string
}
export interface Held {
  name: string; spieler: string; rasse: string; kultur: string; profession: string
  geschlecht: string; tsatag: string; groesse: string; gewicht: string; haar: string; augen: string
  sozialstatus: number
  eigenschaften: Record<Attr, AttrVal>
  apGesamt: number
  vorteile: string[]; nachteileText: string
  talente: Talent[]; sprachen: Sprache[]; kampftalente: Kampftalent[]; zauber: Zauber[]
  sf: string[]; waffen: Waffe[]
  ruestung: { name: string; rs: number; be: number; gewoehnung: number }
  geld: { D: number; S: number; H: number; K: number }
  ausruestung: string[]
  abgeleitet: Record<string, { bogen: number; mod: number } | number>
}
export interface Status { lep: number; aup: number; asp: number; wunden: number }
export type Art = 'talent' | 'zauber' | 'kampf' | 'eigenschaft' | 'sf' | 'zauberneu'
export interface LogEntry { t: string; text: string; ap: number; art?: Art; name?: string }
export interface Spielstand {
  version: 1
  held: Held
  apFrei: number
  apAusgegeben: number
  status: Status
  log: LogEntry[]
}
