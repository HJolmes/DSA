export type Attr = 'MU' | 'KL' | 'IN' | 'CH' | 'FF' | 'GE' | 'KO' | 'KK'
export const ATTRS: Attr[] = ['MU', 'KL', 'IN', 'CH', 'FF', 'GE', 'KO', 'KK']
export const ATTR_NAMES: Record<Attr, string> = {
  MU: 'Mut', KL: 'Klugheit', IN: 'Intuition', CH: 'Charisma',
  FF: 'Fingerfertigkeit', GE: 'Gewandtheit', KO: 'Konstitution', KK: 'Körperkraft',
}
export type SktCol = 'A+' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'

export interface AttrVal { aktuell: number; gen: number; mod: number; zukauf: number }
/** Optionale Steigerungsmerkmale (alle Posten): SE = Spezielle Erfahrung, Begabung/Unfähigkeit pro Wert (zusätzlich zu den Listen am Helden). */
export interface Merkmale { se?: boolean; begabt?: boolean; unfaehig?: boolean }
export interface Talent extends Merkmale {
  group: string; name: string; probe: Attr[]; be: string | null; taw: number; skt: SktCol | null
}
export interface Sprache extends Merkmale { name: string; komp: number | null; taw: number; skt?: SktCol | null }
export interface Kampftalent extends Merkmale { name: string; skt: SktCol; be: string; taw: number; atPlus?: number }
export interface Zauber extends Merkmale {
  name: string; zfw: number; skt: SktCol; haus: boolean; merkmal: string
  art?: string; probe: string[]; probeWerte?: string; dauer?: string; kosten?: string
  reichweite?: string; wirkungsdauer?: string; /** Spezialisierungen laut Bogen */ spez?: string; /** Seite laut Bogen */ seite?: string
}
export interface Waffe {
  name: string; talent: string; tp: string; dk: string; at: number | null; pa: number | null
  wmAt: number; wmPa: number; ini: number; bf: string; tpkk?: string; anp?: WaffenAnp
}
/** Bonus/Malus und/oder fester Wert über dem berechneten Standard. */
export interface Anpassung { bonus?: number; fest?: number; grund?: string }
export type WaffenAnp = Partial<Record<'at' | 'pa' | 'fk' | 'tp', Anpassung>>
/** Fernkampfwaffe. entfernungen „10/25/50/100/200“, tpEntfernung „+3/+2/+1/+1/0“ (TP-Modifikator je Entfernung), spez = passende Waffenspezialisierung (+2 FK), wunden = im Bogen mit * markiert. */
export interface Fernwaffe {
  name: string; talent: string; be: string; tp: string; entfernungen: string; tpEntfernung: string
  laden: string; geschosse: number; spez?: boolean; wunden?: boolean; anp?: WaffenAnp
}
export interface Schild { name: string; typ: string; wm: string; ini: number; pa: string; bf: string; aktiv: boolean }
export interface Liturgie { name: string; grad: string; ziel: string; dauer: string; wirkung: string; reichweite: string; seite: string }
/** Freier Abschnitt des Bogens (Kleidung, Bücher, Bekannte …), nur vorhanden, wenn etwas drinsteht. */
export interface Abschnitt { titel: string; zeilen: string[] }
export interface Zukauf { LeP: number; AuP: number; AsP: number; MR: number }
export interface Begabungen { talente: string[]; gruppen: string[]; zauber: string[]; merkmale: string[] }
export interface Unfaehigkeiten { talente: string[]; gruppen: string[]; merkmale: string[] }
/** Ritual- oder Liturgiekenntnis (Spalte E, Alchimisten/Scharlatane D; Liturgiekenntnis F). */
export interface Kenntnis { name: string; art: 'ritual' | 'liturgie'; taw: number; skt: SktCol; leit?: Attr }
/** Nachteil (gp = GP-Wert) oder schlechte Eigenschaft (wert = aktueller Wert, gp = GP-Wert pro Punkt). */
export interface Abbaubar { name: string; gp: number; wert?: number }
/** Werte des Vertrauten (Excel-Blatt „Eigenschaften“, Block Vertrautentier). */
export type VWert = 'MU' | 'KL' | 'IN' | 'CH' | 'FF' | 'GE' | 'KO' | 'KK' | 'LE' | 'AE' | 'AU' | 'ATBiss' | 'ATAndere' | 'PA' | 'MR' | 'GS'
/** Vertrautentier einer Hexe/Geode/Schamanin u. Ä.: verbindung = Anheben bei der Verbindung, zukauf = mit Vertrauten-AP gekauft. */
export interface Vertrauter {
  art: string; unterart?: string; name: string; macht: boolean
  verbindung: Partial<Record<VWert, number>>; zukauf: Partial<Record<VWert, number>>
  rituale: string[]; /** Rituale „bei Generierung vorhanden“ (Excel: Spalte B = x), kostenlos */ gratis?: string[]; rkZukauf?: number; lo?: number; notizen?: string
}
/** Tierischer Begleiter (Reittier, Hund …) aus der Begleiter-Tabelle des Blatts „Ausrüstung“. */
export interface Begleiter { name: string; art: string; notizen?: string }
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
  /** Alle SF des Excel-Bogens mit Preis (nur beim Helden gespeichert). */
  sfListe?: SfPreis[]
  zukauf?: Zukauf; begabungen?: Begabungen; unfaehigkeiten?: Unfaehigkeiten
  vertrauter?: Vertrauter; begleiter?: Begleiter[]
  fernwaffen?: Fernwaffe[]; schilde?: Schild[]; liturgien?: Liturgie[]; rituale?: string[]; weiteres?: Abschnitt[]
  /** Schlüssel: „E:MU“, „D:LeP“, „T:Talent“, „Z:Zauber“, „R:RS|BE|INI“ */ anpassungen?: Record<string, Anpassung>
  /** Leiteigenschaft der Zauberei (Meisterliche Regeneration) */ leiteigenschaft?: Attr
  aussehen?: string; stand?: string; titel?: string; herkunft?: string; karmaenergie?: number; geschwindigkeit?: number
  kenntnisse?: Kenntnis[]; nachteile?: Abbaubar[]; schlechteEigenschaften?: Abbaubar[]
}
export interface Status { lep: number; aup: number; asp: number; wunden: number; kap?: number }
export interface SfPreis { n: string; g: string; ap: number }
export type Art = 'talent' | 'zauber' | 'kampf' | 'eigenschaft' | 'sf' | 'zauberneu' | 'zukauf' | 'sprache' | 'kenntnis' | 'talentneu' | 'kampfneu' | 'abbau' | 'konto'
export type Lernmethode = 'normal' | 'lehrmeister' | 'selbst'
/** Protokolleintrag. von/bis: Wertänderung; se: Spezielle Erfahrung wurde verbraucht; daten: Rückgängig-Information (z. B. entfernter Nachteil). */
export interface LogEntry { id?: string; t: string; text: string; ap: number; art?: Art; name?: string; von?: number; bis?: number; se?: boolean; daten?: unknown }
export interface Spielstand {
  version: 1
  held: Held
  apFrei: number
  apAusgegeben: number
  lernmethode?: Lernmethode
  status: Status
  log: LogEntry[]
  /** Gruppe zum Teilen von Zauber-/SF-Daten (ein Held gehört höchstens einer Gruppe an). */
  gruppe?: { code: string; name: string }
  /** Online-Sicherung dieses Helden (eigener Code; Zugang und Schlüssel zugleich). */
  sicherung?: { code: string }
}
