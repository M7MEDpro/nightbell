import '@fontsource-variable/albert-sans'
import { createRoot } from 'react-dom/client'
import '../base.css'
import './chat.css'
import { ChatWindow } from './ChatWindow.tsx'

createRoot(document.getElementById('root')!).render(<ChatWindow />)
