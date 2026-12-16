import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import './MatchDetail.css'

type Team = {
    id: string
    name: string
    match_id: string
}

type Player = {
    id: string
    name: string
    is_active: boolean
}

type MatchPlayer = {
    id: string
    player_id: string
    team_id: string
}

function MatchDetail({ isAnnotator }: { isAnnotator: boolean }) {
    const { id } = useParams()
    const navigate = useNavigate()

    const [teams, setTeams] = useState<Team[]>([])
    const [players, setPlayers] = useState<Player[]>([])
    const [assignments, setAssignments] = useState<MatchPlayer[]>([])
    const [matchDate, setMatchDate] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')

    async function loadMatch() {
        if (!id) return

        setLoading(true)
        setError('')

        const [matchResult, teamsResult, playersResult, assignmentsResult] =
            await Promise.all([
                supabase
                    .from('matches')
                    .select('played_at')
                    .eq('id', id)
                    .single(),

                supabase
                    .from('teams')
                    .select('*')
                    .eq('match_id', id)
                    .order('created_at'),

                supabase
                    .from('players')
                    .select('*')
                    .eq('is_active', true)
                    .order('name'),

                supabase
                    .from('match_players')
                    .select('id, player_id, team_id')
                    .eq('match_id', id),
            ])

        if (
            matchResult.error ||
            teamsResult.error ||
            playersResult.error ||
            assignmentsResult.error
        ) {
            setError('No se pudo cargar toda la información del partido.')
        } else {
            setMatchDate(matchResult.data.played_at)
            setTeams(teamsResult.data ?? [])
            setPlayers(playersResult.data ?? [])
            setAssignments(assignmentsResult.data ?? [])
        }

        setLoading(false)
    }

    useEffect(() => {
        loadMatch()
    }, [id])

    async function createTeam(name: string) {
        if (!id || teams.length >= 2) return

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('teams')
            .insert({ match_id: id, name })

        if (error) {
            setError('No se pudo crear el equipo.')
        } else {
            await loadMatch()
        }

        setSaving(false)
    }

    async function renameTeam(team: Team) {
        const newName = window.prompt('Nuevo nombre del equipo:', team.name)

        if (!newName?.trim()) return

        const { error } = await supabase
            .from('teams')
            .update({ name: newName.trim() })
            .eq('id', team.id)

        if (error) {
            setError('No se pudo cambiar el nombre.')
        } else {
            await loadMatch()
        }
    }

    async function assignPlayer(playerId: string, teamId: string) {
        if (!id) return

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('match_players')
            .insert({
                match_id: id,
                player_id: playerId,
                team_id: teamId,
            })

        if (error) {
            setError('No se pudo asignar el jugador.')
        } else {
            await loadMatch()
        }

        setSaving(false)
    }

    async function movePlayer(assignment: MatchPlayer, teamId: string) {
        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('match_players')
            .update({ team_id: teamId })
            .eq('id', assignment.id)

        if (error) {
            setError('No se pudo cambiar al jugador de equipo.')
        } else {
            await loadMatch()
        }

        setSaving(false)
    }

    async function removePlayer(assignmentId: string) {
        if (!window.confirm('¿Quitar este jugador del partido?')) return

        setSaving(true)
        setError('')

        const { error } = await supabase
            .from('match_players')
            .delete()
            .eq('id', assignmentId)

        if (error) {
            setError('No se pudo quitar al jugador.')
        } else {
            await loadMatch()
        }

        setSaving(false)
    }

    function getPlayerName(playerId: string) {
        return players.find((player) => player.id === playerId)?.name
            ?? 'Jugador no disponible'
    }

    if (loading) {
        return <p className="match-detail-message">Cargando partido...</p>
    }

    const assignedPlayerIds = assignments.map((assignment) => assignment.player_id)
    const availablePlayers = players.filter(
        (player) => !assignedPlayerIds.includes(player.id)
    )

    return (
        <section className="match-detail-page">
            <header className="match-detail-header">
                <span className="match-detail-eyebrow">PREPARACIÓN DEL FULBITO</span>
                <h1>Fulbito - Fulbo</h1>
                <p>
                    Fecha:{' '}
                    {matchDate
                        ? new Date(`${matchDate}T12:00:00`).toLocaleDateString('es-AR')
                        : 'No disponible'}
                </p>
            </header>

            <section className="match-teams-section">
                <div className="match-teams-heading">
                    <h2>Equipos</h2>
                    <span className="match-detail-count">
                        {assignments.length} {assignments.length === 1 ? 'jugador' : 'jugadores'}
                    </span>
                </div>

                <div className="match-teams-grid">
                    {teams.map((team, index) => {
                        const teamAssignments = assignments.filter(
                            (assignment) => assignment.team_id === team.id
                        )
                        const otherTeam = teams.find((candidate) => candidate.id !== team.id)

                        return (
                            <article className="match-team-card" key={team.id}>
                                <div className="match-team-header">
                                    <div>
                                        <span className="match-team-label">
                                            {index === 0 ? 'LOCAL' : 'VISITANTE'}
                                        </span>
                                        <h3>{team.name}</h3>
                                    </div>
                                    <span className="match-team-count">
                                        {teamAssignments.length}
                                    </span>
                                </div>

                                {isAnnotator && (
                                    <button
                                        type="button"
                                        className="match-rename-button"
                                        onClick={() => renameTeam(team)}
                                        disabled={saving}
                                    >
                                        Cambiar nombre
                                    </button>
                                )}

                                {teamAssignments.length === 0 ? (
                                    <p className="match-no-players">Todavía no hay jugadores asignados.</p>
                                ) : (
                                    <div className="match-team-players">
                                        {teamAssignments.map((assignment) => {
                                            const playerName = getPlayerName(assignment.player_id)

                                            return (
                                                <div className="match-player-chip" key={assignment.id}>
                                                    <span className="match-player-avatar">
                                                        {playerName.charAt(0).toUpperCase()}
                                                    </span>
                                                    <span className="match-player-name">{playerName}</span>

                                                    {isAnnotator && (
                                                        <div className="match-player-actions">
                                                            {otherTeam && (
                                                                <button
                                                                    type="button"
                                                                    title={`Pasar a ${otherTeam.name}`}
                                                                    aria-label={`Pasar a ${otherTeam.name}`}
                                                                    disabled={saving}
                                                                    onClick={() => movePlayer(assignment, otherTeam.id)}
                                                                >
                                                                    ⇄
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                title="Quitar del partido"
                                                                aria-label="Quitar del partido"
                                                                disabled={saving}
                                                                onClick={() => removePlayer(assignment.id)}
                                                            >
                                                                ×
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            )
                                        })}
                                    </div>
                                )}
                            </article>
                        )
                    })}
                </div>

                {isAnnotator && teams.length < 2 && (
                    <button
                        type="button"
                        className="match-add-team-button"
                        disabled={saving}
                        onClick={() => createTeam(teams.length === 0 ? 'Equipo 1' : 'Equipo 2')}
                    >
                        + Crear equipo {teams.length + 1}
                    </button>
                )}
            </section>

            {isAnnotator && teams.length === 2 && (
                <section className="match-available-section">
                    <div className="match-available-heading">
                        <h2>Jugadores disponibles</h2>
                    </div>

                    {availablePlayers.length === 0 ? (
                        <div className="match-available-empty">
                            No hay jugadores disponibles para agregar.
                        </div>
                    ) : (
                        <div className="match-available-list">
                            {availablePlayers.map((player) => (
                                <div className="match-available-player" key={player.id}>
                                    <div className="match-available-name">
                                        <span className="match-player-avatar">
                                            {player.name.charAt(0).toUpperCase()}
                                        </span>
                                        <strong>{player.name}</strong>
                                    </div>
                                    <div className="match-assign-actions">
                                        {teams.map((team, index) => (
                                            <button
                                                type="button"
                                                key={team.id}
                                                className={index === 0 ? 'match-assign-local' : 'match-assign-visitor'}
                                                disabled={saving}
                                                onClick={() => assignPlayer(player.id, team.id)}
                                            >
                                                + {team.name}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            )}

            {teams.length === 2 && (
                <button
                    type="button"
                    className="match-live-button"
                    onClick={() => navigate(`/partidos/${id}/durante`)}
                >
                    <span>⚽</span>
                    <span>Durante el partido</span>
                    <span className="match-live-arrow">→</span>
                </button>
            )}

            {error && <p className="match-detail-error">{error}</p>}
        </section>
    )
}

export default MatchDetail
