import './net'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import AuthGate from './AuthGate'
import { installCrosshair } from './crosshair'
import './index.css'
import './map.css'
import './apple.css'
import './live.css'
import './dossier.css'
import './ui.css'
import './fix.css'
import './spy.css'
import './layout2.css'
import './header3.css'
import './header4.css'
import './layout5.css'
import './stage1.css'
import './stage2.css'
import './stage3.css'
import './layout6.css'
import './layout7.css'
import './themes2.css'
import './layout8.css'
import './auth.css'
import './spyA.css'
import './railA.css'
import './finalA.css'

if (!localStorage.getItem('obsidian.theme')) {
  localStorage.setItem('obsidian.theme', 'spy')
  document.body.className = 'theme-spy'
}

installCrosshair()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthGate>
      <App />
    </AuthGate>
  </StrictMode>
)
