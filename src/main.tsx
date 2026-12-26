import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/be-vietnam-pro/latin-800.css'
import '@fontsource/be-vietnam-pro/vietnamese-800.css'
import '@fontsource/jetbrains-mono/latin-500.css'
import '@fontsource/jetbrains-mono/vietnamese-500.css'
import '@fontsource/jetbrains-mono/latin-800.css'
import '@fontsource/jetbrains-mono/vietnamese-800.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'
import { Rescue } from './ui/Rescue'
import './ui/styles.css'
import './ui/extras.css'
import './ui/shell.css'
import './ui/hall.css'
import './ui/shine.css'

const root = createRoot(document.getElementById('root')!)

if (import.meta.env.DEV && location.hash.startsWith('#lab')) {
  // Phòng thử: vẽ riêng từng câu hỏi để soi bố cục.
  void import('./ui/Lab').then(({ Lab }) => root.render(<Lab />))
} else {
  root.render(
    <StrictMode>
      <Rescue>
        <App />
      </Rescue>
    </StrictMode>,
  )
}
