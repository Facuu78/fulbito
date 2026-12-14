
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Player = {
  id: string
  name: string
  is_active: boolean
}

function Players() {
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

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()

    const cleanName = name.trim()
    if (!cleanName) return

    setSaving(true)
    setError('')

    if (editingId) {
      const { error } = await supabase
        .from('players')
        .update({ name: cleanName })
        .eq('id', editingId)

      if (error) setError('No se pudo actualizar el jugador.')
    } else {
      const { error } = await supabase
        .from('players')
        .insert({ name: cleanName })

      if (error) setError('No se pudo crear el jugador.')
    }

    setSaving(false)
    setName('')
    setEditingId(null)

    await loadPlayers()
  }

  function handleEdit(player: Player) {
    setName(player.name)
    setEditingId(player.id)
  }

  async function toggleActive(player: Player) {
    const { error } = await supabase
      .from('players')
      .update({ is_active: !player.is_active })
      .eq('id', player.id)

    if (error) {
      setError('No se pudo cambiar el estado del jugador.')
      return
    }

    await loadPlayers()
  }

  function cancelEdit() {
    setName('')
    setEditingId(null)
  }

  return (
    <section>
      <h1>Jugadores</h1>

      <form onSubmit={handleSubmit}>
        <input
          type="text"
          placeholder="Nombre del jugador"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />

        <button type="submit" disabled={saving}>
          {saving
            ? 'Guardando...'
            : editingId
              ? 'Guardar cambios'
              : 'Agregar jugador'}
        </button>

        {editingId && (
          <button type="button" onClick={cancelEdit}>
            Cancelar
          </button>
        )}
      </form>

      {error && <p>{error}</p>}

      {loading ? (
        <p>Cargando jugadores...</p>
      ) : players.length === 0 ? (
        <p>Todavía no hay jugadores registrados.</p>
      ) : (
        <ul>
          {players.map((player) => (
            <li key={player.id}>
              <span>
                {player.name} {!player.is_active && '(Inactivo)'}
              </span>

              <button onClick={() => handleEdit(player)}>
                Editar
              </button>

              <button onClick={() => toggleActive(player)}>
                {player.is_active ? 'Desactivar' : 'Activar'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

export default Players
