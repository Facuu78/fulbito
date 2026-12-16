
import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useNavigate, Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import './App.css'
import Header from './components/Header'
import Matches from './pages/Matches'
import Players from './pages/Players'
import Statistics from './pages/Statistics'
import Login from './pages/Login'
import MatchDetail from './pages/MatchDetail'
import MatchLive from './pages/MatchLive'

import { supabase } from './lib/supabase'

type MatchSummary = {
    id: string
    played_at: string
    status: 'scheduled' | 'in_progress' | 'finished'
    teams: {
        id: string
        name: string
        score: number
    }[]
}

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, session) => {
        setSession(session)
        setLoading(false)
      })

    return () => subscription.unsubscribe()
  }, [])

  if (loading) return <p>Cargando...</p>

  return (
    <div className="app">
      <Header isAnnotator={Boolean(session)} />
      <main className="home">
        <Routes>
          <Route path="/" element={<Home isAnnotator={Boolean(session)} />} />
          <Route
            path="/partidos"
            element={<Matches isAnnotator={Boolean(session)} />}
          />
          <Route
            path="/jugadores"
            element={<Players isAnnotator={Boolean(session)} />}
          />
          <Route path="/estadisticas" element={<Statistics />} />
          <Route
            path="/login"
            element={session ? <Navigate to="/" replace /> : <Login />}
          />
          <Route
            path="/anotador"
            element={
              session ? <AnnotatorPanel /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/partidos/:id"
            element={<MatchDetail isAnnotator={Boolean(session)} />}
          />
          <Route
            path="/partidos/:id/durante"
            element={<MatchLive isAnnotator={Boolean(session)} />}
          />
        </Routes>
      </main>
    </div>
  )
}

function Home({ isAnnotator }: { isAnnotator: boolean }) {
    const navigate = useNavigate()
    const [creatingQuickMatch, setCreatingQuickMatch] = useState(false)
    const [matches, setMatches] = useState<MatchSummary[]>([])
    const [loadingMatches, setLoadingMatches] = useState(true)
    const [matchesError, setMatchesError] = useState('')

    async function createQuickMatch() {
        if (creatingQuickMatch) return

        setCreatingQuickMatch(true)

        const today = new Date()
        const playedAt = [
            today.getFullYear(),
            String(today.getMonth() + 1).padStart(2, '0'),
            String(today.getDate()).padStart(2, '0'),
        ].join('-')

        const { data: match, error: matchError } = await supabase
            .from('matches')
            .insert({ played_at: playedAt, status: 'in_progress' })
            .select('id')
            .single()

        if (matchError || !match) {
            window.alert('No se pudo crear el partido. Revisá que hayas iniciado sesión.')
            setCreatingQuickMatch(false)
            return
        }

        const { error: teamsError } = await supabase
            .from('teams')
            .insert([
                { match_id: match.id, name: 'Local' },
                { match_id: match.id, name: 'Visitante' },
            ])

        if (teamsError) {
            await supabase.from('matches').delete().eq('id', match.id)
            window.alert('No se pudieron crear los equipos del partido.')
            setCreatingQuickMatch(false)
            return
        }

        navigate(`/partidos/${match.id}/durante`)
    }

    useEffect(() => {
        let isCurrent = true

        async function loadRecentMatches() {
            setLoadingMatches(true)
            setMatchesError('')

            const { data: matchRows, error: matchError } = await supabase
                .from('matches')
                .select('id, played_at, status')
                .order('played_at', { ascending: false })
                .limit(3)

            if (matchError) {
                if (isCurrent) {
                    setMatchesError('No se pudieron cargar los últimos partidos.')
                    setLoadingMatches(false)
                }
                return
            }

            if (!matchRows?.length) {
                if (isCurrent) {
                    setMatches([])
                    setLoadingMatches(false)
                }
                return
            }

            const matchIds = matchRows.map((match) => match.id)
            const [teamsResult, eventsResult] = await Promise.all([
                supabase
                    .from('teams')
                    .select('id, match_id, name')
                    .in('match_id', matchIds)
                    .order('created_at'),
                supabase
                    .from('events')
                    .select('id, match_id, team_id')
                    .in('match_id', matchIds),
            ])

            if (teamsResult.error || eventsResult.error) {
                if (isCurrent) {
                    setMatchesError('No se pudieron cargar los resultados.')
                    setLoadingMatches(false)
                }
                return
            }

            const summaries = matchRows.map((match) => {
                const matchTeams = (teamsResult.data ?? [])
                    .filter((team) => team.match_id === match.id)
                    .map((team) => ({
                        id: team.id,
                        name: team.name,
                        score: (eventsResult.data ?? []).filter(
                            (event) =>
                                event.match_id === match.id &&
                                event.team_id === team.id
                        ).length,
                    }))

                return {
                    ...match,
                    teams: matchTeams,
                }
            })

            if (isCurrent) {
                setMatches(summaries)
                setLoadingMatches(false)
            }
        }

        loadRecentMatches()

        return () => {
            isCurrent = false
        }
    }, [])

    function getMatchStatus(match: MatchSummary) {
        if (match.status === 'in_progress') return 'En juego'
        if (match.status === 'finished' || match.played_at < new Date().toLocaleDateString('en-CA')) {
            return 'Jugado'
        }
        return 'Programado'
    }

    function getMatchStatusClass(match: MatchSummary) {
        return getMatchStatus(match) === 'Jugado' ? 'finished' : match.status
    }

    return (
        <div className="home-page">
            <section className="home-welcome">
                <h1>Fulbito</h1>
                {isAnnotator && (
                    <div className="home-welcome-actions">
                        <Link className="home-primary-link" to="/partidos">
                            + Cargar partido nuevo
                        </Link>
                        <button
                            type="button"
                            className="home-secondary-link home-quick-match-button"
                            onClick={createQuickMatch}
                            disabled={creatingQuickMatch}
                        >
                            {creatingQuickMatch ? 'Creando partido...' : '⚡ Partido sin preparación'}
                        </button>
                    </div>
                )}
            </section>

            <nav className="home-shortcuts" aria-label="Secciones de Fulbito">
                <Link className="home-shortcut" to="/partidos">
                    <span className="home-shortcut-icon" aria-hidden="true">⚽</span>
                    <span><strong>Partidos</strong><small>Resultados e historial</small></span>
                    <span className="home-shortcut-arrow" aria-hidden="true">→</span>
                </Link>
                <Link className="home-shortcut" to="/jugadores">
                    <span className="home-shortcut-icon" aria-hidden="true">♟</span>
                    <span><strong>Jugadores</strong><small>Los players</small></span>
                    <span className="home-shortcut-arrow" aria-hidden="true">→</span>
                </Link>
                <Link className="home-shortcut" to="/estadisticas">
                    <span className="home-shortcut-icon" aria-hidden="true">▥</span>
                    <span><strong>Estadísticas</strong><small>Datos, no opiniones</small></span>
                    <span className="home-shortcut-arrow" aria-hidden="true">→</span>
                </Link>
            </nav>

            <section className="home-recent">
                <div className="home-section-heading">
                    <div>
                        <span className="home-eyebrow">COPA GESTIÓN-HEREDERO 🏆</span>
                        <h2>Últimos partidos</h2>
                    </div>
                    <Link to="/partidos">Ver todos <span aria-hidden="true">→</span></Link>
                </div>

                {loadingMatches ? (
                    <p className="home-message">Cargando partidos...</p>
                ) : matchesError ? (
                    <p className="home-message home-message-error">{matchesError}</p>
                ) : matches.length === 0 ? (
                    <p className="home-message">Todavía no hay partidos registrados.</p>
                ) : (
                    <div className="home-match-list">
                        {matches.map((match) => {
                            const homeTeam = match.teams[0]
                            const awayTeam = match.teams[1]

                            return (
                                <Link
                                    className="home-match-card"
                                    key={match.id}
                                    to={`/partidos/${match.id}`}
                                >
                                    <div className="home-match-meta">
                                        <time dateTime={match.played_at}>
                                            {new Date(`${match.played_at}T12:00:00`).toLocaleDateString(
                                                'es-AR',
                                                { day: 'numeric', month: 'short', year: 'numeric' }
                                            )}
                                        </time>
                                        <span className={`home-match-status status-${getMatchStatusClass(match)}`}>
                                            {getMatchStatus(match)}
                                        </span>
                                    </div>
                                    {homeTeam && awayTeam ? (
                                        <div className="home-match-score">
                                            <strong>{homeTeam.name}</strong>
                                            <span className="home-score-numbers">
                                                {homeTeam.score}<i>:</i>{awayTeam.score}
                                            </span>
                                            <strong>{awayTeam.name}</strong>
                                        </div>
                                    ) : (
                                        <p className="home-match-pending">
                                            Los equipos todavía no están configurados.
                                        </p>
                                    )}
                                </Link>
                            )
                        })}
                    </div>
                )}
            </section>
        </div>
    )
}

function AnnotatorPanel() {
  const navigate = useNavigate()

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/')
  }

  return (
    <section>
      <h1>Panel del anotador</h1>
      <p>Sesión iniciada correctamente.</p>

      <button onClick={handleLogout}>
        Cerrar sesión
      </button>
    </section>
  )
}

export default App
