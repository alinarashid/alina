// Entry point: mounts <App /> into the <div id="root"> in index.html.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
// Archivo (with its width axis), bundled with the site instead of Google Fonts,
// so the wordmark font is always there, even offline.
import '@fontsource-variable/archivo/wdth.css'
// VT323: the Linux-console font for the terminal intro (and the loader digits).
import '@fontsource/vt323'
import './styles.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
