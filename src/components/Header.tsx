
import { Link } from 'react-router-dom'

function Header() {
  return (
    <header className="header">
      <Link to="/" className="brand">
        Fulbito <span>⚽</span>
      </Link>

      <Link to="/login" className="login-button">
        Anotador
      </Link>
    </header>
  )
}

export default Header
