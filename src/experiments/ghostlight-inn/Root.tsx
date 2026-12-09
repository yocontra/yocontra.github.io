import './styles.css'
import './bootstrap'
import App from './App'
import { installFonts } from './fonts'

installFonts()

export default function Root() {
  return <App />
}
