// Kopiert die OCR-Dateien (Tesseract-Worker, Kern, deutsches Sprachmodell) aus node_modules nach public/ocr.
// So lädt die App sie von der eigenen Seite statt von einem fremden Server und kann sie offline zwischenspeichern.
// Die Dateien werden nicht ins Repo eingecheckt (public/ocr ist ignoriert), sondern bei jedem Build neu kopiert.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const ziel = join(wurzel, 'public', 'ocr')
const quellen = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/deu/4.0.0_best_int/deu.traineddata.gz', 'deu.traineddata.gz'],
]
mkdirSync(ziel, { recursive: true })
for (const [von, nach] of quellen) {
  const p = join(wurzel, von)
  if (!existsSync(p)) { console.error(`OCR-Datei fehlt: ${von} (npm ci ausführen)`); process.exit(1) }
  copyFileSync(p, join(ziel, nach))
}
console.log(`OCR-Dateien nach public/ocr kopiert (${quellen.length})`)
