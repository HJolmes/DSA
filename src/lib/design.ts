export type Design = 'dsa' | 'schlicht'
const KEY = 'dsa41-design'
export const DESIGNS: Record<Design, string> = { dsa: 'Aventurien', schlicht: 'Schlicht' }
export const ladeDesign = (): Design => { try { return localStorage.getItem(KEY) === 'schlicht' ? 'schlicht' : 'dsa' } catch { return 'dsa' } }
/** Design auf die Seite anwenden (Farbe der Browserleiste inklusive). */
export function wendeAn(d: Design) {
  document.documentElement.dataset.design = d
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', d === 'dsa' ? '#4a2618' : '#7a1f1f')
}
export function speichereDesign(d: Design) { try { localStorage.setItem(KEY, d) } catch { /* ignore */ } wendeAn(d) }
