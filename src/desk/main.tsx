import '@fontsource-variable/albert-sans'
import { createRoot } from 'react-dom/client'
import '../base.css'
import './desk.css'
import { DeskPage } from './DeskPage.tsx'

createRoot(document.getElementById('root')!).render(<DeskPage />)
