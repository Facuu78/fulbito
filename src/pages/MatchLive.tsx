
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './MatchLive.css'

type Team = {
    id: string
    name: string
}

type Player = {
    id: string
    name: string
    is_active: boolean
}

type Assignment = {
    player_id: string
    team_id: string
}

type GoalEvent = {
    id: string
    team_id: string
    scorer_id: string
    assister_id: string | null
}

function MatchLive({ isAnnotator }: { isAnnotator: boolean }) {
    const { id } = useParams()

    const [teams, setTeams] = useState<Team[]>([])
    const [players, setPlayers] = useState<Player[]>([])
    const [assignments, setAssignments] = useState<Assignment[]>([])
    const [events, setEvents] = useState<GoalEvent[]>([])

    const [scorerId, setScorerId] = useState('')
    const [assisterId, setAssisterId] = useState('')
    const [newPlayerName, setNewPlayerName] = useState('')
    const [showAddPlayer, setShowAddPlayer] = useState(false)
    const [editingEventId, setEditingEventId] = useState<string | null>(null)
    const [editingAssisterId, setEditingAssisterId] = useState('')
    const [editingGoalId, setEditingGoalId] = useState<string | null>(null)
    const [editingScorerId, setEditingScorerId] = useState('')
    const [editingTeamId, setEditingTeamId] = useState('')
    const [teamId, setTeamId] = useState('')

    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    async function loadMatch() {
        if (!id) return

        setLoading(true)
        setError('')

        const [teamsResult, playersResult, assignmentsResult, eventsResult] =
            await Promise.all([
                supabase
                    .from('teams')
                    .select('id, name')
                    .eq('match_id', id),

                supabase
                    .from('players')
                    .select('id, name, is_active')
                    .order('name'),

                supabase
                    .from('match_players')
                    .select('player_id, team_id')
                    .eq('match_id', id),

                supabase
                    .from('events')
                    .select('id, team_id, scorer_id, assister_id')
                    .eq('match_id', id)
                    .order('created_at', { ascending: false }),
            ])

        if (
            teamsResult.error ||
            playersResult.error ||
            assignmentsResult.error ||
            eventsResult.error
        ) {
            setError('No se pudo cargar la información del partido.')
        } else {
            setTeams(teamsResult.data ?? [])
            setPlayers(playersResult.data ?? [])
            setAssignments(assignmentsResult.data ?? [])
            setEvents(eventsResult.data ?? [])
        }

        setLoading(false)
    }

    useEffect(() => {
        loadMatch()
    }, [id])

    const assignedTeamId = assignments.find(
        (assignment) => assignment.player_id === scorerId
    )?.team_id

    const effectiveTeamId = assignedTeamId || teamId

    const activePlayers = players.filter((player) => player.is_active)
    useEffect(() => {
        if (assignedTeamId) {
            setTeamId(assignedTeamId)
        }
    }, [assignedTeamId])

    const scoreFor = (team: Team) =>
        events.filter((event) => event.team_id === team.id).length

    function playerName(playerId: string | null) {
        if (!playerId) return 'Sin asistencia'

        return players.find((player) => player.id === playerId)?.name
            ?? 'Jugador'
    }

    function teamName(teamId: string) {
            return teams.find((team) => team.id === teamId)?.name ?? 'Equipo'
        }

        function isEligibleAssister(
        playerId: string,
        goalTeamId: string,
        scorerPlayerId: string
    ) {
        if (playerId === scorerPlayerId) return false

        const playerTeamId = assignments.find(
            (assignment) => assignment.player_id === playerId
        )?.team_id

        return !playerTeamId || !goalTeamId || playerTeamId === goalTeamId
    }
    
    async function addPlayer() {
        const cleanName = newPlayerName.trim()
        if (!cleanName) return

        const duplicate = players.find(
            (player) => player.name.trim().toLocaleLowerCase() === cleanName.toLocaleLowerCase()
        )

        if (duplicate) {
            setError(
                duplicate.is_active
                    ? 'Ya existe un jugador con ese nombre.'
                    : 'Ya existe un jugador inactivo con ese nombre. Activálo desde Jugadores para usarlo.'
            )
            return
        }

        setSaving(true)
        setError('')

        const { data, error } = await supabase
            .from('players')
            .insert({ name: cleanName })
            .select('id, name, is_active')
            .single()

        if (error || !data) {
            setError('No se pudo agregar el jugador.')
        } else {
            setPlayers((currentPlayers) =>
                [...currentPlayers, data].sort((a, b) => a.name.localeCompare(b.name))
            )
            setScorerId(data.id)
            setAssisterId('')
            setTeamId('')
            setNewPlayerName('')
            setShowAddPlayer(false)
        }

        setSaving(false)
    }

    
    async function saveGoalEdit(eventId: string) {
        const assignedTeam = assignments.find(
            (assignment) => assignment.player_id === editingScorerId
        )?.team_id

        const selectedTeamId = assignedTeam || editingTeamId

        if (!editingScorerId || !selectedTeamId) {
            setError('Seleccioná el goleador y el equipo.')
            return
        }

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('events')
            .update({
                scorer_id: editingScorerId,
                team_id: selectedTeamId,
            })
            .eq('id', eventId)

        if (error) {
            setError('No se pudo actualizar el gol.')
        } else {
            setEvents((currentEvents) =>
                currentEvents.map((event) =>
                    event.id === eventId
                        ? {
                            ...event,
                            scorer_id: editingScorerId,
                            team_id: selectedTeamId,
                        }
                        : event
                )
            )

            setEditingGoalId(null)
            setEditingScorerId('')
            setEditingTeamId('')
        }

        setSaving(false)
    }
    
    async function addGoal(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault()

        if (!id || !scorerId || !effectiveTeamId) {
            setError('Seleccioná el goleador y el equipo.')
            return
        }

        if (assisterId &&
            !isEligibleAssister(assisterId, effectiveTeamId, scorerId)
        ) {
            setError('El asistidor debe pertenecer al mismo equipo que el goleador o no tener equipo asignado.')
            return
        }

        setSaving(true)
        setError('')

        const { data, error } = await supabase
            .from('events')
            .insert({
                match_id: id,
                team_id: effectiveTeamId,
                scorer_id: scorerId,
                assister_id: assisterId || null,
            })
            .select('id, team_id, scorer_id, assister_id')
            .single()

        if (error || !data) {
            setError('No se pudo registrar el gol.')
        } else {
            setEvents((currentEvents) => [data, ...currentEvents])
            setScorerId('')
            setAssisterId('')
            setTeamId('')
        }

        setSaving(false)
    }
    
    async function deleteGoal(eventId: string) {
        if (saving) return
        if (!window.confirm('¿Eliminar este gol?')) return

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('events')
            .delete()
            .eq('id', eventId)

        if (error) {
            setError('No se pudo eliminar el gol.')
        } else {
            setEvents((currentEvents) =>
                currentEvents.filter((event) => event.id !== eventId)
            )
        }

        setSaving(false)
    }
    
    async function saveAssistance(eventId: string) {
        const currentEvent = events.find((event) => event.id === eventId)
        if (editingAssisterId &&
            currentEvent &&
            !isEligibleAssister(
                editingAssisterId,
                currentEvent.team_id,
                currentEvent.scorer_id
            )
        ) {
            setError('El asistidor debe pertenecer al mismo equipo que el goleador o no tener equipo asignado.')
            return
        }

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('events')
            .update({
                assister_id: editingAssisterId || null,
            })
            .eq('id', eventId)

        if (error) {
            setError('No se pudo actualizar la asistencia.')
        } else {
            setEvents((currentEvents) =>
                currentEvents.map((event) =>
                    event.id === eventId
                        ? {
                            ...event,
                            assister_id: editingAssisterId || null,
                        }
                        : event
                )
            )

            setEditingEventId(null)
            setEditingAssisterId('')
        }

        setSaving(false)
    }

    if (loading) {
        return <p className="live-loading">Cargando partido...</p>
    }

    if (teams.length !== 2) {
        return <p>Este partido necesita tener sus dos equipos creados.</p>
    }

    return (
        <section className="live-page">
            <div className="live-header">
                <span className="live-eyebrow">FULBITO</span>
                <h1>Durante el partido</h1>
                <p>Registrá los goles y asistencias del partido.</p>
            </div>

            <div className="live-score">
                {teams.map((team, index) => (
                    <div className="live-team" key={team.id}>
                        <span className="live-team-label">
                            {index === 0 ? 'LOCAL' : 'VISITANTE'}
                        </span>

                        <h2>{team.name}</h2>

                        <strong>{scoreFor(team)}</strong>
                    </div>
                ))}

                <span className="live-score-divider">:</span>
            </div>
            {isAnnotator && (
                <div className="live-form-card">
                    <div className="live-section-heading">
                        <div>
                            <span className="live-eyebrow">CARGA DEL PARTIDO</span>
                            <h2>Registrar gol</h2>
                        </div>

                        <div className="live-form-header-actions">
                            <button
                                type="button"
                                className="live-add-player-header"
                                onClick={() => setShowAddPlayer((current) => !current)}
                            >
                                {showAddPlayer ? 'Cancelar' : '+ Agregar jugador'}
                            </button>

                            <span className="live-ball-icon">⚽</span>
                        </div>
                    </div>

                    <div className="live-add-player">
                        {showAddPlayer && (
                            <div className="live-add-player-form">
                                <label htmlFor="new-live-player">Agregar jugador al partido</label>
                                <div className="live-add-player-controls">
                                    <input
                                        id="new-live-player"
                                        value={newPlayerName}
                                        onChange={(e) => setNewPlayerName(e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault()
                                                addPlayer()
                                            }
                                        }}
                                        placeholder="Nombre del jugador"
                                        maxLength={80}
                                        autoFocus
                                        required
                                    />
                                    <button type="button" onClick={addPlayer} disabled={saving}>
                                        {saving ? 'Agregando…' : 'Agregar'}
                                    </button>
                                    <button
                                        type="button"
                                        className="live-add-player-cancel"
                                        onClick={() => {
                                            setShowAddPlayer(false)
                                            setNewPlayerName('')
                                        }}
                                        disabled={saving}
                                    >
                                        Cancelar
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>

                    <form onSubmit={addGoal} className="live-form">
                        <div className="live-player-step">
                            <div className="live-player-step-heading">
                                <label>¿Quién hizo el gol?</label>
                                <span>Elegí un jugador</span>
                            </div>

                                {activePlayers.length === 0 ? (
                                <p className="live-no-players">
                                    No hay jugadores activos para seleccionar.
                                </p>
                            ) : (
                                <div className="live-player-grid" role="group" aria-label="Goleador">
                                    {activePlayers.map((player) => (
                                        <button
                                            className={`live-player-choice${scorerId === player.id ? ' is-selected' : ''}`}
                                            type="button"
                                            key={player.id}
                                            aria-pressed={scorerId === player.id}
                                            onClick={() => {
                                                setScorerId(player.id)
                                                setAssisterId((currentAssisterId) =>
                                                    currentAssisterId === player.id ? '' : currentAssisterId
                                                )
                                                setTeamId(
                                                    assignments.find(
                                                        (assignment) => assignment.player_id === player.id
                                                    )?.team_id ?? ''
                                                )
                                            }}
                                        >
                                            <span className="live-player-avatar" aria-hidden="true">
                                                {player.name.trim().charAt(0).toLocaleUpperCase()}
                                            </span>
                                            <span className="live-player-name">{player.name}</span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="live-player-step">
                            <div className="live-player-step-heading">
                                <label>¿Quién dio la asistencia?</label>
                                <span>
                                    {scorerId
                                        ? 'Podés dejarlo sin asistencia'
                                        : 'Elegí la asistencia ahora o después del goleador'}
                                </span>
                            </div>

                            <div className="live-player-grid live-assister-grid" role="group" aria-label="Asistencia">
                                <button
                                    className={`live-player-choice live-no-assist${assisterId === '' ? ' is-selected' : ''}`}
                                    type="button"
                                    aria-pressed={assisterId === ''}
                                    onClick={() => setAssisterId('')}
                                >
                                    <span className="live-player-avatar" aria-hidden="true">—</span>
                                    <span className="live-player-name">Sin asistencia</span>
                                </button>

                                {activePlayers
                                    .filter((player) =>
                                        isEligibleAssister(player.id, effectiveTeamId, scorerId)
                                    )
                                    .map((player) => (
                                        <button
                                            className={`live-player-choice${assisterId === player.id ? ' is-selected' : ''}`}
                                            type="button"
                                            key={player.id}
                                            aria-pressed={assisterId === player.id}
                                            onClick={() => setAssisterId(player.id)}
                                        >
                                            <span className="live-player-avatar" aria-hidden="true">
                                                {player.name.trim().charAt(0).toLocaleUpperCase()}
                                            </span>
                                            <span className="live-player-name">{player.name}</span>
                                        </button>
                                    ))}
                            </div>
                        </div>

                        

                        {!assignedTeamId && (
                            <div className="live-field">
                                <label htmlFor="team">¿Para qué equipo fue el gol?</label>

                                <div className="live-team-choices" role="group" aria-label="Equipo del gol">
                                    {teams.map((team) => (
                                        <button
                                            className={`live-team-choice${teamId === team.id ? ' is-selected' : ''}`}
                                            type="button"
                                            key={team.id}
                                            aria-pressed={teamId === team.id}
                                            onClick={() => setTeamId(team.id)}
                                        >
                                            {team.name}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {assignedTeamId && (
                            <div className="live-detected-team">
                                <span>Gol para</span>
                                <strong>{teamName(assignedTeamId)}</strong>
                                <span>✓</span>
                            </div>
                        )}

                        <button
                            type="submit"
                            className="live-submit"
                            disabled={saving}
                        >
                            {saving ? 'Guardando...' : '⚽ Registrar gol'}
                        </button>
                    </form>
                </div>
            )}  

            {error && (
                <div className="live-error">
                    {error}
                </div>
            )}

            <div className="live-events-section">
                <div className="live-section-heading">
                    <div>
                        <span className="live-eyebrow">RESUMEN</span>
                        <h2>Últimos goles</h2>
                    </div>

                    <span className="live-event-count">
                        {events.length} {events.length === 1 ? 'gol' : 'goles'}
                    </span>
                </div>

                {events.length === 0 ? (
                    <div className="live-empty">
                        <span>⚽</span>
                        <p>Todavía no hay goles registrados.</p>
                        <small>Cuando se registre el primero, aparecerá acá.</small>
                    </div>
                ) : (
                    <div className="live-events-list">
                        {events.map((event) => (
                            <article className="live-event-card" key={event.id}>
                                <div className="live-event-main">
                                    <div className="live-event-ball">⚽</div>

                                    <div className="live-event-info">
                                        <strong>{playerName(event.scorer_id)}</strong>
                                        <span>{teamName(event.team_id)}</span>
                                    </div>

                                    {isAnnotator && (
                                        <button
                                            type="button"
                                            className="live-delete-button"
                                            onClick={() => deleteGoal(event.id)}
                                            title="Eliminar gol"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>

                                {isAnnotator && (editingGoalId === event.id ? (
                                    <div className="live-edit-goal">
                                        <strong>Editar goleador</strong>
                                        <div className="live-player-grid" role="group" aria-label="Elegir nuevo goleador">
                                            {activePlayers.map((player) => (
                                                <button
                                                    className={`live-player-choice${editingScorerId === player.id ? ' is-selected' : ''}`}
                                                    type="button"
                                                    key={player.id}
                                                    aria-pressed={editingScorerId === player.id}
                                                    onClick={() => {
                                                        setEditingScorerId(player.id)
                                                        setEditingTeamId(
                                                            assignments.find(
                                                                (assignment) => assignment.player_id === player.id
                                                            )?.team_id ?? ''
                                                        )
                                                    }}
                                                >
                                                    <span className="live-player-avatar" aria-hidden="true">
                                                        {player.name.trim().charAt(0).toLocaleUpperCase()}
                                                    </span>
                                                    <span className="live-player-name">{player.name}</span>
                                                </button>
                                            ))}
                                        </div>

                                        {editingScorerId && !assignments.some(
                                            (assignment) => assignment.player_id === editingScorerId
                                        ) && (
                                            <div className="live-team-choices" role="group" aria-label="Equipo del gol">
                                                {teams.map((team) => (
                                                    <button
                                                        className={`live-team-choice${editingTeamId === team.id ? ' is-selected' : ''}`}
                                                        type="button"
                                                        key={team.id}
                                                        aria-pressed={editingTeamId === team.id}
                                                        onClick={() => setEditingTeamId(team.id)}
                                                    >
                                                        {team.name}
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                        <div className="live-edit-actions">
                                            <button
                                                type="button"
                                                onClick={() => saveGoalEdit(event.id)}
                                                disabled={saving}
                                            >
                                                Guardar goleador
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setEditingGoalId(null)}
                                                disabled={saving}
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <button
                                        type="button"
                                        className="live-edit-goal-toggle"
                                        onClick={() => {
                                            setEditingGoalId(event.id)
                                            setEditingScorerId(event.scorer_id)
                                            setEditingTeamId(event.team_id)
                                        }}
                                    >
                                        Editar goleador
                                    </button>
                                ))}
                                

                                <div className="live-event-assistance">
                                    <span
                                        className={`live-event-assistance-label${event.assister_id ? ' has-assistance' : ' no-assistance'}`}
                                    >
                                        ↳ Asistencia: <strong>{playerName(event.assister_id)}</strong>
                                    </span>

                                    {isAnnotator && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingEventId(event.id)
                                                setEditingAssisterId(event.assister_id || '')
                                            }}
                                        >
                                            Editar asistencia
                                        </button>
                                    )}
                                </div>

                                {isAnnotator && editingEventId === event.id && (
                                    <div className="live-edit-assistance">
                                        <label>Asistencia</label>

                                        <select
                                            value={editingAssisterId}
                                            onChange={(e) => setEditingAssisterId(e.target.value)}
                                        >
                                            <option value="">Sin asistencia</option>

                                            {players
                                                .filter((player) =>
                                                    isEligibleAssister(
                                                        player.id,
                                                        event.team_id,
                                                        event.scorer_id
                                                    )
                                                )
                                                .map((player) => (
                                                    <option key={player.id} value={player.id}>
                                                        {player.name}
                                                    </option>
                                                ))}
                                        </select>

                                        <div className="live-edit-actions">
                                            <button
                                                type="button"
                                                onClick={() => saveAssistance(event.id)}
                                                disabled={saving}
                                            >
                                                Guardar
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => setEditingEventId(null)}
                                                disabled={saving}
                                            >
                                                Cancelar
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </article>
                        ))}
                    </div>
                )}
            </div>
        </section>
    )
}

export default MatchLive
