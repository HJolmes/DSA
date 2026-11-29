/** Texterkennung im Browser (Tesseract.js, deutsches Modell). Das Foto verlässt das Gerät nicht; die OCR-Dateien liegen auf der eigenen Seite (public/ocr, beim Build kopiert) und werden offline zwischengespeichert. */
import { spaltenText, type Zeile } from './spalten'
export const OCR_BASIS = () => new URL(`${import.meta.env.BASE_URL}ocr/`, location.href).href

/** Foto verkleinern und kontrastreicher machen: schneller und meist genauer. */
export async function bildVorbereiten(datei: Blob, maxSeite = 2400): Promise<Blob> {
  const bmp = await createImageBitmap(datei)
  const f = Math.min(1, maxSeite / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f)
  const g = c.getContext('2d')!; g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.()
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data
  let lo = 255, hi = 0
  for (let i = 0; i < p.length; i += 4) { const y = (p[i] * 0.3 + p[i + 1] * 0.59 + p[i + 2] * 0.11) | 0; p[i] = p[i + 1] = p[i + 2] = y; if (y < lo) lo = y; if (y > hi) hi = y }
  const sp = Math.max(1, hi - lo) // Kontrast strecken
  for (let i = 0; i < p.length; i += 4) { const y = Math.min(255, Math.max(0, ((p[i] - lo) * 255) / sp)); p[i] = p[i + 1] = p[i + 2] = y }
  g.putImageData(d, 0, 0)
  return await new Promise<Blob>((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Bild konnte nicht verarbeitet werden'))), 'image/png'))
}

export async function liesText(bild: Blob, fortschritt?: (text: string, anteil: number) => void): Promise<string> {
  const { createWorker } = await import('tesseract.js') // erst bei Bedarf laden
  const basis = OCR_BASIS()
  const w = await createWorker('deu', 1, {
    workerPath: basis + 'worker.min.js', corePath: basis, langPath: basis.replace(/\/$/, ''),
    logger: m => fortschritt?.(({ 'loading tesseract core': 'Lade Erkennung …', 'loading language traineddata': 'Lade Sprachmodell …', 'initializing api': 'Starte …', 'recognizing text': 'Lese Text …' } as Record<string, string>)[m.status] ?? m.status, m.progress ?? 0),
  })
  try {
    const { data } = await w.recognize(bild)
    // Zweispaltige Seiten: Zeilen an der Spaltenlücke teilen (bei Fehlern bleibt der Rohtext)
    try {
      const zeilen: Zeile[] = (data.blocks ?? []).flatMap(b => b.paragraphs.flatMap(p => p.lines)).map(l => ({ y: (l.bbox.y0 + l.bbox.y1) / 2, woerter: l.words.map(x => ({ text: x.text, x0: x.bbox.x0, x1: x.bbox.x1 })) }))
      const t = spaltenText(zeilen)
      if (t.trim().length > 20) return t
    } catch { /* Rohtext */ }
    return data.text
  } finally { await w.terminate() }
}
