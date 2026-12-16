
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import './Statistics.css'

type Player = {
    id: string
    name: string
}

type Match = {
    id: string
    played_at: string
}

type Team = {
    id: string
    match_id: string
    name: string
}

type GoalEvent = {
    id: string
    match_id: string
    team_id: string
    scorer_id: string
    assister_id: string | null
}

type RankingEntry = {
    playerId: string
    name: string
    count: number
    matchesPlayed: number
}

function Statistics() {
    const [players, setPlayers] = useState<Player[]>([])
    const [matches, setMatches] = useState<Match[]>([])
    const [teams, setTeams] = useState<Team[]>([])
    const [events, setEvents] = useState<GoalEvent[]>([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const currentYear = new Date().getFullYear()

    useEffect(() => {
        async function loadStatistics() {
            setLoading(true)
            setError('')

            const [
                playersResult,
                matchesResult,
                teamsResult,
                eventsResult,
            ] = await Promise.all([
                supabase.from('players').select('id, name'),
                supabase.from('matches').select('id, played_at').order('played_at', { ascending: false }),
                supabase.from('teams').select('id, match_id, name'),
                supabase.from('events').select('id, match_id, team_id, scorer_id, assister_id'),
            ])

            if (
                playersResult.error ||
                matchesResult.error ||
                teamsResult.error ||
                eventsResult.error
            ) {
                setError('No se pudieron cargar las estadísticas.')
                setLoading(false)
                return
            }

            setPlayers(playersResult.data ?? [])
            setMatches(matchesResult.data ?? [])
            setTeams(teamsResult.data ?? [])
            setEvents(eventsResult.data ?? [])
            setLoading(false)
        }

        loadStatistics()
    }, [])

    const playerName = (playerId: string | null) => {
        if (!playerId) return 'Desconocido'

        return players.find((player) => player.id === playerId)?.name ?? 'Desconocido'
    }

    const seasonEvents = useMemo(() => {
        const seasonMatchIds = new Set(
            matches
                .filter((match) => new Date(`${match.played_at}T12:00:00`).getFullYear() === currentYear)
                .map((match) => match.id)
        )

        return events.filter((event) => seasonMatchIds.has(event.match_id))
    }, [matches, events, currentYear])

    function buildRanking(
        sourceEvents: GoalEvent[],
        field: 'scorer_id' | 'assister_id'
    ): RankingEntry[] {
        const counts = new Map<string, number>()
        const matchIds = new Map<string, Set<string>>()

        sourceEvents.forEach((event) => {
            const playerId = event[field]

            if (playerId) {
                counts.set(playerId, (counts.get(playerId) ?? 0) + 1)

                if (!matchIds.has(playerId)) {
                    matchIds.set(playerId, new Set())
                }

                matchIds.get(playerId)?.add(event.match_id)
            }
        })

        return Array.from(counts.entries())
            .map(([playerId, count]) => ({
                playerId,
                name: playerName(playerId),
                count,
                matchesPlayed: matchIds.get(playerId)?.size ?? 0,
            }))
            .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    }

    const seasonScorers = buildRanking(seasonEvents, 'scorer_id')
    const seasonAssisters = buildRanking(seasonEvents, 'assister_id')

    const lastMatch = useMemo(() => {
        const matchesWithEvents = matches.filter((match) =>
            events.some((event) => event.match_id === match.id)
        )

        return matchesWithEvents[0] ?? null
    }, [matches, events])

    const lastMatchEvents = lastMatch
        ? events.filter((event) => event.match_id === lastMatch.id)
        : []

    const lastMatchScorers = buildRanking(lastMatchEvents, 'scorer_id')
    const lastMatchAssisters = buildRanking(lastMatchEvents, 'assister_id')

    const lastMatchTeams = lastMatch
        ? teams.filter((team) => team.match_id === lastMatch.id)
        : []

    const lastMatchScore = lastMatchTeams.map((team) => ({
        ...team,
        goals: lastMatchEvents.filter((event) => event.team_id === team.id).length,
    }))

    function formatDate(date: string) {
        return new Date(`${date}T12:00:00`).toLocaleDateString('es-AR', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        })
    }

    function renderTopPlayer(ranking: RankingEntry[],
                             label: string,
                             icon: string,
                             isSeason = false) 
    {
        const leaders = ranking.length > 0
            ? ranking.filter((entry) => entry.count === ranking[0].count)
            : []

        return (
            <article className="stats-feature-card">
                <span className="stats-feature-label">{label}</span>

                {leaders.length === 0 ? (
                    <p className="stats-empty">Todavía no hay registros.</p>
                ) : (
                    <div className="stats-leaders">
                        {leaders.map((player) => (
                            <div className="stats-leader" key={player.playerId}>
                              <div className="stats-leader-info">
                                  <span className="stats-feature-icon">
                                      {isSeason ? '🏆 ' : ''}{icon} {player.count}
                                  </span>

                                  <strong>{player.name}</strong>
                              </div>

                              <span className="stats-player-matches">
                                  En {player.matchesPlayed}{' '}
                                  {player.matchesPlayed === 1 ? 'partido' : 'partidos'}
                              </span>
                          </div>
                        ))}
                    </div>
                )}
            </article>
        )
    }

    function renderRanking(ranking: RankingEntry[], unit: string) {
        if (ranking.length === 0) {
            return <p className="stats-empty">Todavía no hay registros.</p>
        }

        return (
            <div className="stats-ranking-list">
                {ranking.map((player, index) => (
                    <div className="stats-ranking-row" key={player.playerId}>
                        <span className="stats-ranking-position">{index + 1}</span>
                        <strong>{player.name}</strong>
                        <span className="stats-ranking-count">
                            {player.count} {unit}
                        </span>
                    </div>
                ))}
            </div>
        )
    }

    if (loading) {
        return <p className="stats-message">Cargando estadísticas...</p>
    }

    if (error) {
        return <p className="stats-error">{error}</p>
    }

    return (
        <section className="stats-page">
            <header className="stats-header">
                <span className="stats-eyebrow">FULBITO · NÚMEROS DEL POTRERO</span>
                <h1>Estadísticas</h1>
                <p>Los números para las fijinis.</p>
            </header>

            <section className="stats-section">
                <div className="stats-section-heading">
                    <div>
                        <span className="stats-eyebrow">SEASON</span>
                        <h2>{currentYear}</h2>
                    </div>
                    <span className="stats-period">Año calendario</span>
                </div>

                <div className="stats-feature-grid">
                    {renderTopPlayer(seasonScorers, 'GOLEADOR', '⚽', true)}
                    {renderTopPlayer(seasonAssisters, 'ASISTIDOR', '👟', true)}
                </div>
            </section>

            <section className="stats-section">
                <div className="stats-section-heading">
                    <div>
                        <span className="stats-eyebrow">EL ÚLTIMO MATCH</span>
                        <h2>Último partido</h2>
                    </div>
                </div>

                {!lastMatch ? (
                    <div className="stats-empty-card">
                        Todavía no hay partidos con goles registrados.
                    </div>
                ) : (
                    <>
                        <div className="stats-last-match">
                            <span className="stats-last-match-date">
                                {formatDate(lastMatch.played_at)}
                            </span>

                            <div className="stats-score">
                                {lastMatchScore.map((team) => (
                                    <div className="stats-score-team" key={team.id}>
                                        <strong>{team.name}</strong>
                                        <span>{team.goals}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="stats-feature-grid">
                            {renderTopPlayer(lastMatchScorers, 'GOLEADOR DEL PARTIDO', '⚽')}
                            {renderTopPlayer(lastMatchAssisters, 'ASISTIDOR DEL PARTIDO', '👟')}
                        </div>
                    </>
                )}
            </section>

            <section className="stats-section">
                <div className="stats-section-heading">
                    <div>
                        <span className="stats-eyebrow">SEASON {currentYear}</span>
                        <h2>Rankings</h2>
                    </div>
                </div>

                <div className="stats-ranking-grid">
                    <article className="stats-ranking-card">
                        <h3>⚽ Goleadores</h3>
                        {renderRanking(seasonScorers, 'goles')}
                    </article>

                    <article className="stats-ranking-card">
                        <h3>👟 Asistencias</h3>
                        {renderRanking(seasonAssisters, 'asistencias')}
                    </article>
                </div>
            </section>
        </section>
    )
}

export default Statistics
