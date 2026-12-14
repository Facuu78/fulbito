
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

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

function MatchDetail() {
  const { id } = useParams()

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

  if (loading) return <p>Cargando partido...</p>

  function getPlayerName(playerId: string) {
    return players.find((player) => player.id === playerId)?.name
      ?? 'Jugador no disponible'
  }

  const assignedPlayerIds = assignments.map((a) => a.player_id)
  const availablePlayers = players.filter(
    (player) => !assignedPlayerIds.includes(player.id)
  )

  return (
    <section>
      <h1>Detalle del partido</h1>

      <p>
        Fecha:{' '}
        {matchDate
          ? new Date(`${matchDate}T12:00:00`).toLocaleDateString('es-AR')
          : 'No disponible'}
      </p>

      <h2>Equipos</h2>

      {teams.map((team) => {
        const teamAssignments = assignments.filter(
          (assignment) => assignment.team_id === team.id
        )

        const otherTeam = teams.find((t) => t.id !== team.id)

        return (
          <div key={team.id}>
            <h3>
              {team.name} ({teamAssignments.length})
            </h3>

            <button onClick={() => renameTeam(team)}>
              Cambiar nombre
            </button>

            {teamAssignments.length === 0 ? (
              <p>Sin jugadores asignados.</p>
            ) : (
              <ul>
                {teamAssignments.map((assignment) => (
                  <li key={assignment.id}>
                    {getPlayerName(assignment.player_id)}

                    {otherTeam && (
                      <button
                        disabled={saving}
                        onClick={() =>
                          movePlayer(assignment, otherTeam.id)
                        }
                      >
                        Pasar a {otherTeam.name}
                      </button>
                    )}

                    <button
                      disabled={saving}
                      onClick={() => removePlayer(assignment.id)}
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}

      {teams.length < 2 && (
        <button
          disabled={saving}
          onClick={() =>
            createTeam(teams.length === 0 ? 'Equipo 1' : 'Equipo 2')
          }
        >
          Crear equipo {teams.length + 1}
        </button>
      )}

      {teams.length === 2 && (
        <>
          <h2>Jugadores disponibles</h2>

          {availablePlayers.length === 0 ? (
            <p>No hay jugadores disponibles para agregar.</p>
          ) : (
            <ul>
              {availablePlayers.map((player) => (
                <li key={player.id}>
                  {player.name}

                  {teams.map((team) => (
                    <button
                      key={team.id}
                      disabled={saving}
                      onClick={() => assignPlayer(player.id, team.id)}
                    >
                      + {team.name}
                    </button>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {teams.length === 2 && (
        <button
          onClick={() => window.location.href = `/partidos/${id}/durante`}
        >
          ⚽ Durante el partido
        </button>
      )}

      {error && <p>{error}</p>}
    </section>
  )
}

export default MatchDetail
