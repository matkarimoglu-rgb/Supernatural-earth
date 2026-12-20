import './net'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
import './map.css'
import './apple.css'
import './live.css'
import './dossier.css'
import './ui.css'
import './fix.css'
import './cursor.css'
import './themes.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
