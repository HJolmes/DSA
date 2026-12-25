import type { StorageLike } from './helden'

export type TourTab = 'Bogen' | 'Talente' | 'Zauber' | 'Kampf' | 'Steigern' | 'Begleiter' | 'Würfler' | 'Regeln'
export type Geraet = 'android' | 'ios' | 'pc'
/** Was auf diesem Gerät/Browser tatsächlich geht. Schritte und Texte zeigen nur Funktionen, die hier funktionieren. */
export interface Umgebung { geraet: Geraet; dateiSicherung: boolean; chromium: boolean; installiert: boolean }
export interface TourSchritt { id: string; titel: string; text: string; anker?: string; tab?: TourTab; nur?: 'neu'; wenn?: (u: Umgebung) => boolean; zusatz?: { wenn: (u: Umgebung) => boolean; text: string } }

export const KEY_GESEHEN = 'dsa41-tour-gesehen'
export const KEY_AUS = 'dsa41-tour-aus'

/** Schritte der Tour. „anker“ = Wert des Attributs data-tour im Bogen; fehlt der Anker, erscheint der Schritt mittig. „nur: neu“ = nur bei neu angelegtem leeren Helden. */
export const SCHRITTE: TourSchritt[] = [
  { id: 'willkommen', titel: 'Willkommen', text: 'Das ist dein digitaler Heldenbogen für DSA 4.1. Dein Held liegt nur in diesem Browser; hochgeladen wird nur, wenn du eine Online-Sicherung oder Gruppe einrichtest. Die Tour zeigt dir die wichtigsten Stellen. Du kannst sie jederzeit überspringen oder ganz durchklicken.', tab: 'Bogen' },
  { id: 'helden', titel: 'Mehrere Helden', anker: 'helden', text: 'Hier verwaltest du alle Helden: öffnen, duplizieren, exportieren, löschen und neue hinzufügen (Excel-Heldenblatt, JSON-Export oder ein leerer Held). Jeder Browser-Tab kann einen eigenen Helden zeigen.' },
  { id: 'bearbeiten', titel: 'Bearbeiten-Modus', anker: 'bearbeiten', nur: 'neu', text: 'Bei einem neuen Helden ist „Bearbeiten“ eingeschaltet: Eigenschaften, Talente, Zauber, Waffen und SF trägst du ohne AP-Kosten ein. Schalte es danach wieder aus, damit Steigern AP kostet.' },
  { id: 'tabs', titel: 'Bereiche', anker: 'tabs', text: 'Bogen, Talente, Zauber, Kampf, Steigern, Begleiter, Würfler und Regeln: hier wechselst du zwischen den Bereichen.' },
  { id: 'eigenschaften', titel: 'Eigenschaften', anker: 'eigenschaften', tab: 'Bogen', text: 'Eigenschaftswerte mit Modifikator und Höchstwert. Mit „+1“ steigerst du gegen AP (Spalte H, Maximum 1,5 × Startwert). Im Bearbeiten-Modus trägst du die Werte direkt ein.' },
  { id: 'zustand', titel: 'Zustand', anker: 'zustand', tab: 'Bogen', text: 'Lebensenergie, Ausdauer, Astralenergie und Wunden mit „−1“, „+1“ und „voll“. Die Höchstwerte rechnet das Tool aus den Eigenschaften und Zukäufen.' },
  { id: 'talente', titel: 'Talente und Proben', anker: 'talente', tab: 'Talente', text: 'Pro Talent siehst du die Probe mit deinen aktuellen Eigenschaftswerten, den TaW und die Kosten für „+1“. Mit 🎲 würfelst du die Probe; das Ergebnis erscheint direkt darunter, jeder W20 gegen seinen Wert.' },
  { id: 'zauber', titel: 'Zauber', anker: 'zauber', tab: 'Zauber', text: 'ZfW, Kosten und Dauer je Zauber. ⚔ würfelt den Schaden, ℹ zeigt Details und Varianten. „Buch“ heißt: Werte aus deinen eigenen Buchseiten. „⚠ Vault“ ist nur eine Zusammenfassung und kann von deinem Buch abweichen.' },
  { id: 'kampf', titel: 'Kampf', anker: 'waffen', tab: 'Kampf', text: 'Attacke und Parade je Waffe, mit Behinderung und Wunden. „AT“ und „PA“ würfeln gegen den Wert, ⚔ würfelt den Schaden mit KK-Bonus und Rüstung des Ziels.' },
  { id: 'steigern', titel: 'Steigern', anker: 'steigern', tab: 'Steigern', text: 'Hier verwaltest du AP und Lernmethode. In der Spalte „Ziel“ trägst du Zielwerte ein und buchst mehrere Steigerungen auf einmal. Weiter unten: Zukäufe, Begabung, Abbau, Steigerungsvorschlag und das Protokoll, in dem sich Einträge einzeln zurücknehmen lassen.' },
  { id: 'begleiter', titel: 'Begleiter', anker: 'begleiter', tab: 'Begleiter', text: 'Vertrautentier (z. B. einer Hexe) mit Werten, Verbindung, Zukauf mit Vertrauten-AP und Vertrautenmagie, dazu tierische Begleiter wie Reittiere. Rechenregeln wie im Excel-Blatt.' },
  { id: 'wuerfler', titel: 'Würfler', anker: 'wuerfler', tab: 'Würfler', text: 'Freie Probe mit drei Eigenschaften, TaW/ZfW und Erschwernis, dazu Einzelwürfel.' },
  { id: 'regeln', titel: 'Regeldaten und Korrekturen', anker: 'regeln', tab: 'Regeln', text: 'Hier lädst du die Regeldaten der DSA-Vault (Zauber, SF), sicherst und aktualisierst sie. Eigene Buchwerte lädst du als Korrekturen: Sie haben Vorrang vor der Vault.' },
  { id: 'installieren', titel: 'Als App installieren', wenn: u => !u.installiert && (u.geraet !== 'pc' || u.chromium), text: 'Du kannst den Heldenbogen wie eine App installieren. Er startet dann im eigenen Fenster und funktioniert nach dem ersten Laden auch ohne Netz.' },
  { id: 'sichern', titel: 'Sichern', anker: 'sicherung', tab: 'Bogen', text: 'Der Browser speichert automatisch. „Export“ legt eine Datei an. Mit „☁ Online-Sicherung“ sicherst du den Helden automatisch online und holst ihn mit einem Code auf jedem Gerät zurück.', zusatz: { wenn: u => u.dateiSicherung, text: 'Zusätzlich kannst du eine Auto-Sicherung in eine Datei verbinden (z. B. in einen OneDrive-Ordner).' } },
  { id: 'fertig', titel: 'Fertig', text: 'Das war die Tour. Du findest sie jederzeit wieder über „Tour“ in der Kopfleiste. Viel Spaß am Spieltisch!', tab: 'Bogen' },
]
/** Gerät aus User-Agent erkennen; iPadOS meldet sich als Mac, erkennbar an Touch. */
export function erkenneGeraet(ua: string, touchPunkte = 0): Geraet {
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && touchPunkte > 1)) return 'ios'
  if (/Android/i.test(ua)) return 'android'
  return 'pc'
}
/** Geräte-Hinweise je Schritt. Nur Dinge, die vom Gerät abhängen. */
const HINWEISE: Record<string, Partial<Record<Geraet, string>>> = {
  installieren: {
    android: 'Android: Im Chrome-Menü (⋮) „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.',
    ios: 'iPhone/iPad: Am zuverlässigsten in Safari: Teilen-Symbol → „Zum Home-Bildschirm“.',
    pc: 'PC: Das Installieren-Symbol erscheint in der Adressleiste.',
  },
  sichern: {
    ios: 'iPhone/iPad: Safari kann Webseiten-Daten nach längerer Nichtnutzung löschen, wenn die Seite nicht als Home-Bildschirm-App installiert ist: exportiere regelmäßig.',
  },
}
export const hinweisFuer = (id: string, g: Geraet): string | null => HINWEISE[id]?.[g] ?? null

/** Umgebung des aktuellen Browsers (nur im Browser aufrufen). */
export function erkenneUmgebung(): Umgebung {
  const ua = navigator.userAgent
  return {
    geraet: erkenneGeraet(ua, navigator.maxTouchPoints),
    dateiSicherung: 'showSaveFilePicker' in window,
    chromium: /Chrome\/|Edg\/|OPR\//.test(ua),
    installiert: window.matchMedia?.('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true,
  }
}

/** Schritte für diesen Helden (neu/alt) und diese Umgebung; ohne Umgebung werden alle Schritte geliefert. */
export const schritteFuer = (neu: boolean, u?: Umgebung): TourSchritt[] =>
  SCHRITTE.filter(s => (!s.nur || (s.nur === 'neu' && neu)) && (!u || !s.wenn || s.wenn(u)))
    .map(s => (u && s.zusatz?.wenn(u) ? { ...s, text: `${s.text} ${s.zusatz.text}` } : s))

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
