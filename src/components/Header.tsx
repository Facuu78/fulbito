
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

function Header({ isAnnotator }: { isAnnotator: boolean }) {
    const navigate = useNavigate()

    async function handleLogout() {
        const { error } = await supabase.auth.signOut()

        if (error) {
            console.error('No se pudo cerrar la sesión:', error)
            return
        }

        navigate('/')
    }

    return (
        <header className="header">
            <Link to="/" className="brand">
                Fulbito <span>⚽</span>
            </Link>

            {isAnnotator ? (
                <button
                    type="button"
                    className="login-button"
                    onClick={handleLogout}
                >
                    Cerrar sesión
                </button>
            ) : (
                <Link to="/login" className="login-button">
                    Anotador
                </Link>
            )}
        </header>
    )
}

export default Header
