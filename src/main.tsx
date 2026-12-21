import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { initStorage } from './storage'
import '@fontsource-variable/inter'
import './styles.css'

// Hydrate the in-memory cache from IndexedDB before first render
initStorage().then(() => {
  createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
})
