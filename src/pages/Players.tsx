
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import './Players.css'

type Player = {
    id: string
    name: string
    is_active: boolean
}

function Players({ isAnnotator }: { isAnnotator: boolean }) {
    const [players, setPlayers] = useState<Player[]>([])
    const [name, setName] = useState('')
    const [editingId, setEditingId] = useState<string | null>(null)
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    async function loadPlayers() {
        setLoading(true)
        setError('')

        const { data, error } = await supabase
            .from('players')
            .select('*')
            .order('name')

        if (error) {
            setError('No se pudieron cargar los jugadores.')
        } else {
            setPlayers(data ?? [])
        }

        setLoading(false)
    }

    useEffect(() => {
        loadPlayers()
    }, [])

    const activePlayers = players.filter((player) => player.is_active)
    const inactivePlayers = players.filter((player) => !player.is_active)

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()

        const cleanName = name.trim()
        if (!cleanName || saving) return

        const duplicate = players.find(
            (player) =>
                player.name.trim().toLocaleLowerCase() ===
                    cleanName.toLocaleLowerCase() &&
                player.id !== editingId
        )

        if (duplicate) {
            setError('Ya existe un jugador con ese nombre.')
            return
        }

        setSaving(true)
        setError('')

        if (editingId) {
            const { error } = await supabase
                .from('players')
                .update({ name: cleanName })
                .eq('id', editingId)

            if (error) {
                setError('No se pudo actualizar el jugador.')
            } else {
                setName('')
                setEditingId(null)
                await loadPlayers()
            }
        } else {
            const { error } = await supabase
                .from('players')
                .insert({ name: cleanName })

            if (error) {
                setError('No se pudo crear el jugador.')
            } else {
                setName('')
                await loadPlayers()
            }
        }

        setSaving(false)
    }

    function handleEdit(player: Player) {
        setName(player.name)
        setEditingId(player.id)
        setError('')
        window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    async function toggleActive(player: Player) {
        if (saving) return

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('players')
            .update({ is_active: !player.is_active })
            .eq('id', player.id)

        if (error) {
            setError('No se pudo cambiar el estado del jugador.')
        } else {
            await loadPlayers()
        }

        setSaving(false)
    }

    function cancelEdit() {
        setName('')
        setEditingId(null)
        setError('')
    }

    function renderPlayer(player: Player) {
        return (
            <article className="players-card" key={player.id}>
                <div className="players-avatar">
                    {player.name.trim().charAt(0).toLocaleUpperCase()}
                </div>

                <span className="players-name">{player.name}</span>

                {isAnnotator && (
                    <div className="players-actions">
                        <button
                            type="button"
                            className="players-edit-button"
                            onClick={() => handleEdit(player)}
                            disabled={saving}
                        >
                            Editar
                        </button>

                        <button
                            type="button"
                            className="players-toggle-button"
                            onClick={() => toggleActive(player)}
                            disabled={saving}
                        >
                            {player.is_active ? 'Desactivar' : 'Activar'}
                        </button>
                    </div>
                )}
            </article>
        )
    }

    return (
        <section className="players-page">
            <div className="players-header">
                <div>
                    <span className="players-eyebrow">FULBITO</span>
                    <h1>Jugadores</h1>
                    <p>Los Players de siempre ⚽🏃‍♂️</p>
                </div>

                <div className="players-counter">
                    <strong>{activePlayers.length}</strong>
                    <span>ACTIVOS</span>
                </div>
            </div>
            
            {isAnnotator && (
                <div className="players-form-card">
                    <div className="players-form-heading">
                        <h2>{editingId ? 'Editar jugador' : 'Agregar jugador'}</h2>
                        <span>{editingId ? '✏️' : '+'}</span>
                    </div>

                    <form onSubmit={handleSubmit} className="players-form">
                        <input
                            type="text"
                            placeholder="Nombre del jugador"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            maxLength={80}
                            required
                        />

                        <button type="submit" disabled={saving || !name.trim()}>
                            {saving
                                ? 'Guardando...'
                                : editingId
                                    ? 'Guardar cambios'
                                    : 'Agregar jugador'}
                        </button>

                        {editingId && (
                            <button
                                type="button"
                                className="players-cancel-button"
                                onClick={cancelEdit}
                                disabled={saving}
                            >
                                Cancelar
                            </button>
                        )}
                    </form>

                    {error && <p className="players-error">{error}</p>}
                </div>
            )}

            {loading ? (
                <p className="players-message">Cargando jugadores...</p>
            ) : (
                <>
                    <div className="players-section">
                        <div className="players-section-heading">
                            <h2>Plantel activo</h2>
                            <span>{activePlayers.length}</span>
                        </div>

                        {activePlayers.length === 0 ? (
                            <p className="players-message">
                                Todavía no hay jugadores activos.
                            </p>
                        ) : (
                            <div className="players-grid">
                                {activePlayers.map(renderPlayer)}
                            </div>
                        )}
                    </div>

                    <details className="players-inactive-section">
                        <summary>
                            <span className="players-inactive-title">
                                Los desaparecidos
                            </span>
                            <span className="players-inactive-count">
                                {inactivePlayers.length}
                            </span>
                        </summary>

                        {inactivePlayers.length === 0 ? (
                            <p className="players-message">
                                Por ahora no hay desaparecidos. ¡Milagro!
                            </p>
                        ) : (
                            <div className="players-grid players-grid-inactive">
                                {inactivePlayers.map(renderPlayer)}
                            </div>
                        )}
                    </details>
                </>
            )}
        </section>
    )
}

export default Players
