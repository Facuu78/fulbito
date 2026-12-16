
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'
import './Matches.css'

type Match = {
    id: string
    played_at: string
    status: 'scheduled' | 'in_progress' | 'finished'
    hasEvents: boolean
}

function Matches({ isAnnotator }: { isAnnotator: boolean }) {
    const navigate = useNavigate()
    const [matches, setMatches] = useState<Match[]>([])
    const [date, setDate] = useState(
        new Date().toLocaleDateString('en-CA')
    )
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [deletingId, setDeletingId] = useState<string | null>(null)
    const [error, setError] = useState('')

    async function loadMatches() {
        setLoading(true)
        setError('')

        const { data, error } = await supabase
            .from('matches')
            .select('*')
            .order('played_at', { ascending: false })

        if (error) {
            setError('No se pudieron cargar los partidos.')
            setLoading(false)
            return
        }

        const matchRows = data ?? []

        if (matchRows.length === 0) {
            setMatches([])
            setLoading(false)
            return
        }

        const { data: eventRows, error: eventsError } = await supabase
            .from('events')
            .select('match_id')
            .in('match_id', matchRows.map((match) => match.id))

        if (eventsError) {
            // Si no podemos verificar los eventos, bloqueamos el borrado por seguridad.
            setError('No se pudo verificar si los partidos tienen goles. Actualizá la página para intentar nuevamente.')
            setMatches(matchRows.map((match) => ({ ...match, hasEvents: true })))
        } else {
            const matchesWithEvents = new Set((eventRows ?? []).map((event) => event.match_id))
            setMatches(matchRows.map((match) => ({
                ...match,
                hasEvents: matchesWithEvents.has(match.id),
            })))
        }

        setLoading(false)
    }

    useEffect(() => {
        loadMatches()
    }, [])

    async function createMatch(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()
        if (saving) return

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('matches')
            .insert({
                played_at: date,
                status: 'scheduled',
            })

        if (error) {
            setError('No se pudo crear el partido.')
        } else {
            await loadMatches()
        }

        setSaving(false)
    }

    async function deleteMatch(match: Match) {
        if (!isAnnotator || match.hasEvents || deletingId) return

        const confirmed = window.confirm(
            '¿Eliminar este partido vacío? Se borrarán también sus equipos y jugadores asignados. Esta acción no se puede deshacer.'
        )

        if (!confirmed) return

        setDeletingId(match.id)
        setError('')

        const { error } = await supabase
            .from('matches')
            .delete()
            .eq('id', match.id)

        if (error) {
            setError(
                error.message.toLowerCase().includes('eventos') || error.message.toLowerCase().includes('events')
                    ? 'No se puede eliminar este partido porque tiene goles registrados.'
                    : 'No se pudo eliminar el partido. Verificá los permisos e intentá nuevamente.'
            )
        } else {
            await loadMatches()
        }

        setDeletingId(null)
    }

    function getMatchStatus(match: Match) {
        if (match.status === 'in_progress') return 'En juego'
        if (match.status === 'finished' || match.played_at < new Date().toLocaleDateString('en-CA')) {
            return 'Jugado'
        }
        return 'Programado'
    }

    function getMatchStatusClass(match: Match) {
        return getMatchStatus(match) === 'Jugado' ? 'finished' : match.status
    }

    return (
        <section className="matches-page">
            <div className="matches-header">
                <span className="matches-eyebrow">FULBITO</span>
                <h1>Partidos</h1>
                <p>Todos los Fulbitos y birritas registrados.</p>
            </div>

            {isAnnotator && (
                <div className="matches-create-card">
                    <div className="matches-card-heading">
                        <div>
                            <span className="matches-eyebrow">NUEVO FULBITO</span>
                            <h2>Crear partido</h2>
                        </div>
                        <span className="matches-icon">⚽</span>
                    </div>

                    <form onSubmit={createMatch} className="matches-create-form">
                        <div className="matches-date-field">
                            <label htmlFor="match-date">
                                Fecha del partido
                            </label>
                            <input
                                id="match-date"
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                required
                            />
                        </div>

                        <button
                            type="submit"
                            className="matches-create-button"
                            disabled={saving}
                        >
                            {saving ? 'Creando...' : '+ Crear partido'}
                        </button>
                    </form>
                </div>
            )}

            {error && (
                <div className="matches-error">
                    {error}
                </div>
            )}

            <div className="matches-history">
                <div className="matches-history-heading">
                    <div>
                        <span className="matches-eyebrow">FULBITOS</span>
                        <h2>Historial</h2>
                    </div>

                    <span className="matches-count">
                        {matches.length} {matches.length === 1 ? 'partido' : 'partidos'}
                    </span>
                </div>

                {loading ? (
                    <p className="matches-message">Cargando partidos...</p>
                ) : matches.length === 0 ? (
                    <div className="matches-empty">
                        <span>⚽</span>
                        <h3>Todavía no hay partidos</h3>
                        <p>Cuando se cree el primero, aparecerá acá.</p>
                    </div>
                ) : (
                    <div className="matches-list">
                        {matches.map((match) => (
                            <article className="matches-item" key={match.id}>
                                <div className="matches-item-date">
                                    <span>FECHA DEL FULBITO</span>
                                    <strong>
                                        {new Date(
                                            `${match.played_at}T12:00:00`
                                        ).toLocaleDateString('es-AR', {
                                            day: '2-digit',
                                            month: 'long',
                                            year: 'numeric',
                                        })}
                                    </strong>
                                </div>

                                <div className="matches-item-actions">
                                    <span className={`matches-status status-${getMatchStatusClass(match)}`}>
                                        {getMatchStatus(match)}
                                    </span>

                                    <div className="matches-item-buttons">
                                        <button
                                            type="button"
                                            className="matches-view-button"
                                            onClick={() => navigate(`/partidos/${match.id}`)}
                                        >
                                            Ver partido →
                                        </button>

                                        {isAnnotator && !match.hasEvents && (
                                            <button
                                                type="button"
                                                className="matches-delete-button"
                                                disabled={deletingId !== null}
                                                onClick={() => deleteMatch(match)}
                                            >
                                                {deletingId === match.id ? 'Eliminando...' : 'Eliminar'}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </section>
    )
}

export default Matches
