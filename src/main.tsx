import { createRoot } from 'react-dom/client'
import App from './App'
import './style.css'
// Service Worker (Offline-Betrieb). Meldet der App, wenn eine neue Version aktiv wurde.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const hatteSw = !!navigator.serviceWorker.controller
  window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* ignorieren */ }) })
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hatteSw) window.dispatchEvent(new Event('sw-update')) })
}
createRoot(document.getElementById('root')!).render(<App />)
