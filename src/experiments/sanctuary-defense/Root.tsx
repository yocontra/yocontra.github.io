import './styles.css'
import './bootstrap'
import { installFonts } from './fonts'
import App from './App'

// Guarded internally: no-ops when evaluated without a document.
installFonts()

export default function Root() {
  return <App />
}
