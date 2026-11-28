import type { StorageLike } from './helden'

export type TourTab = 'Bogen' | 'Talente' | 'Zauber' | 'Kampf' | 'Steigern' | 'Würfler' | 'Regeln'
export interface TourSchritt { id: string; titel: string; text: string; anker?: string; tab?: TourTab; nur?: 'neu' }

export const KEY_GESEHEN = 'dsa41-tour-gesehen'
export const KEY_AUS = 'dsa41-tour-aus'

/** Schritte der Tour. „anker“ = Wert des Attributs data-tour im Bogen; fehlt der Anker, erscheint der Schritt mittig. „nur: neu“ = nur bei neu angelegtem leeren Helden. */
export const SCHRITTE: TourSchritt[] = [
  { id: 'willkommen', titel: 'Willkommen', text: 'Das ist dein digitaler Heldenbogen für DSA 4.1. Dein Held liegt nur in diesem Browser, es wird nichts hochgeladen. Die Tour zeigt dir die wichtigsten Stellen. Du kannst sie jederzeit überspringen oder ganz durchklicken.', tab: 'Bogen' },
  { id: 'helden', titel: 'Mehrere Helden', anker: 'helden', text: 'Hier verwaltest du alle Helden: öffnen, duplizieren, exportieren, löschen und neue hinzufügen (Excel-Heldenblatt, JSON-Export oder ein leerer Held). Jeder Browser-Tab kann einen eigenen Helden zeigen.' },
  { id: 'bearbeiten', titel: 'Bearbeiten-Modus', anker: 'bearbeiten', nur: 'neu', text: 'Bei einem neuen Helden ist „Bearbeiten“ eingeschaltet: Eigenschaften, Talente, Zauber, Waffen und SF trägst du ohne AP-Kosten ein. Schalte es danach wieder aus, damit Steigern AP kostet.' },
  { id: 'tabs', titel: 'Bereiche', anker: 'tabs', text: 'Bogen, Talente, Zauber, Kampf, Steigern, Würfler und Regeln: hier wechselst du zwischen den Bereichen.' },
  { id: 'eigenschaften', titel: 'Eigenschaften', anker: 'eigenschaften', tab: 'Bogen', text: 'Eigenschaftswerte mit Modifikator und Höchstwert. Mit „+1“ steigerst du gegen AP (Spalte H, Maximum 1,5 × Startwert). Im Bearbeiten-Modus trägst du die Werte direkt ein.' },
  { id: 'zustand', titel: 'Zustand', anker: 'zustand', tab: 'Bogen', text: 'Lebensenergie, Ausdauer, Astralenergie und Wunden mit „−1“, „+1“ und „voll“. Die Höchstwerte rechnet das Tool aus den Eigenschaften und Zukäufen.' },
  { id: 'talente', titel: 'Talente und Proben', anker: 'talente', tab: 'Talente', text: 'Pro Talent siehst du die Probe mit deinen aktuellen Eigenschaftswerten, den TaW und die Kosten für „+1“. Mit 🎲 würfelst du die Probe; das Ergebnis erscheint direkt darunter, jeder W20 gegen seinen Wert.' },
  { id: 'zauber', titel: 'Zauber', anker: 'zauber', tab: 'Zauber', text: 'ZfW, Kosten und Dauer je Zauber. ⚔ würfelt den Schaden, ℹ zeigt Details und Varianten. „Buch“ heißt: Werte aus deinen eigenen Buchseiten. „⚠ Vault“ ist nur eine Zusammenfassung und kann von deinem Buch abweichen.' },
  { id: 'kampf', titel: 'Kampf', anker: 'waffen', tab: 'Kampf', text: 'Attacke und Parade je Waffe, mit Behinderung und Wunden. „AT“ und „PA“ würfeln gegen den Wert, ⚔ würfelt den Schaden mit KK-Bonus und Rüstung des Ziels.' },
  { id: 'steigern', titel: 'Steigern', anker: 'steigern', tab: 'Steigern', text: 'Hier verwaltest du AP und Lernmethode. In der Spalte „Ziel“ trägst du Zielwerte ein und buchst mehrere Steigerungen auf einmal. Weiter unten: Zukäufe, Begabung, Abbau, Steigerungsvorschlag und das Protokoll, in dem sich Einträge einzeln zurücknehmen lassen.' },
  { id: 'wuerfler', titel: 'Würfler', anker: 'wuerfler', tab: 'Würfler', text: 'Freie Probe mit drei Eigenschaften, TaW/ZfW und Erschwernis, dazu Einzelwürfel.' },
  { id: 'regeln', titel: 'Regeldaten und Korrekturen', anker: 'regeln', tab: 'Regeln', text: 'Hier lädst du die Regeldaten der DSA-Vault (Zauber, SF), sicherst und aktualisierst sie. Eigene Buchwerte lädst du als Korrekturen: Sie haben Vorrang vor der Vault.' },
  { id: 'sichern', titel: 'Sichern', anker: 'sicherung', tab: 'Bogen', text: 'Der Browser speichert automatisch. „Export“ legt eine Datei an; in Chrome/Edge kannst du zusätzlich eine Auto-Sicherung in eine Datei verbinden (z. B. in einen OneDrive-Ordner). Du kannst die Seite auch als App installieren und offline nutzen.' },
  { id: 'fertig', titel: 'Fertig', text: 'Das war die Tour. Du findest sie jederzeit wieder über „Tour“ in der Kopfleiste. Viel Spaß am Spieltisch!', tab: 'Bogen' },
]
export const schritteFuer = (neu: boolean): TourSchritt[] => SCHRITTE.filter(s => !s.nur || (s.nur === 'neu' && neu))

const lies = (st: StorageLike, k: string) => { try { return st.getItem(k) === '1' } catch { return false } }
const setze = (st: StorageLike, k: string) => { try { st.setItem(k, '1') } catch { /* ignore */ } }
export const tourGesehen = (st: StorageLike) => lies(st, KEY_GESEHEN)
export const tourAus = (st: StorageLike) => lies(st, KEY_AUS)
export const markiereTourGesehen = (st: StorageLike) => setze(st, KEY_GESEHEN)
export const schalteTourAus = (st: StorageLike) => setze(st, KEY_AUS)
export const schalteTourAn = (st: StorageLike) => { try { st.removeItem(KEY_AUS) } catch { /* ignore */ } }

/** Automatischer Start: beim ersten Öffnen eines Heldenbogens und bei jedem neu angelegten leeren Helden, solange nicht „nicht mehr zeigen“ gewählt wurde. */
export function sollAutomatischStarten(st: StorageLike, neuerLeererHeld: boolean): boolean {
  if (tourAus(st)) return false
  return neuerLeererHeld || !tourGesehen(st)
}
