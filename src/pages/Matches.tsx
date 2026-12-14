
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useNavigate } from 'react-router-dom'

type Match = {
  id: string
  played_at: string
  status: 'scheduled' | 'in_progress' | 'finished'
}

function Matches() {
  const navigate = useNavigate()
  const [matches, setMatches] = useState<Match[]>([])
  const [date, setDate] = useState(
    new Date().toLocaleDateString('en-CA')
  )
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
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
    } else {
      setMatches(data ?? [])
    }

    setLoading(false)
  }

  useEffect(() => {
    loadMatches()
  }, [])

  async function createMatch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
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

  const statusLabels = {
    scheduled: 'Programado',
    in_progress: 'En juego',
    finished: 'Finalizado',
  }

  return (
    <section>
      <h1>Partidos</h1>

      <form onSubmit={createMatch}>
        <label htmlFor="match-date">Fecha del partido</label>

        <input
          id="match-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          required
        />

        <button type="submit" disabled={saving}>
          {saving ? 'Creando...' : 'Crear partido'}
        </button>
      </form>

      {error && <p>{error}</p>}

      <h2>Historial</h2>

      {loading ? (
        <p>Cargando partidos...</p>
      ) : matches.length === 0 ? (
        <p>Todavía no hay partidos registrados.</p>
      ) : (
        <ul>
          {matches.map((match) => (
            <li key={match.id}>
                <strong>
                {new Date(`${match.played_at}T12:00:00`).toLocaleDateString('es-AR')}
                </strong>
                {' - '}
                {statusLabels[match.status]}
                {' '}
                <button onClick={() => navigate(`/partidos/${match.id}`)}>
                Ver partido
                </button>
            </li>
            ))}
        </ul>
      )}
    </section>
  )
}

export default Matches
