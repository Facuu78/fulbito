# Fulbito --- Contexto para continuar el proyecto con Codex

Este documento resume el contexto funcional y técnico de Fulbito para
retomar el trabajo desde Codex en Visual Studio Code.

## Cómo trabajar

-   El usuario desarrolla en Windows, con VS Code y PowerShell.
-   Prefiere avanzar rápido y obtener resultados concretos. Explicar
    conceptos cuando pregunte o cuando haya decisiones importantes;
    evitar teoría extensa.
-   Hablar en español rioplatense e informal.
-   Entregar cambios concretos y, cuando convenga, archivos completos.
-   **Usar indentación de 4 espacios** en todo código que se genere.
-   No rehacer ni reemplazar funcionalidades que ya funcionan sin
    necesidad.
-   Antes de cambios grandes, inspeccionar los archivos actuales del
    proyecto.
-   Mantener el alcance acotado: primero que la app funcione, después
    profundizar en aprendizaje y pulido.
-   El usuario quiere que la aplicación sea gratuita de publicar y
    mantener, al menos para un grupo pequeño.

## Objetivo de Fulbito

Aplicación web para registrar partidos de fútbol entre amigos. Juegan
normalmente los viernes a las 22:00. Actualmente anotan goles,
asistencias y marcador en una libreta. La aplicación debe guardar los
datos automáticamente y permitir consultar resultados e historial
durante la semana.

A futuro podría incluir estadísticas, rankings, armado de equipos y
perfiles, pero no son prioridad ahora.

## Stack acordado

-   React + TypeScript para frontend.
-   Vite para desarrollo y build.
-   Git + GitHub para control de versiones.
-   Vercel Hobby para publicar el frontend.
-   Supabase Free como backend: PostgreSQL, Auth y API.
-   No habrá backend Node propio en el MVP. Node.js se usa localmente
    para ejecutar herramientas como Vite/npm.
-   El usuario tiene Node `v26.15.0`, npm `11.21.3`, Git
    `2.56.1.windows.2`.
-   Proyecto local: `C:\Users\Facuu\fulbito`.
-   Ejecutar desarrollo con `npm run dev`; build con `npm run build`.

## Supabase

-   Proyecto Supabase llamado `fulbito`, región South America (São
    Paulo), plan Free.
-   `.env.local` en la raíz del proyecto:
    -   `VITE_SUPABASE_URL=https://TU-PROYECTO.supabase.co`
    -   `VITE_SUPABASE_ANON_KEY=TU_PUBLISHABLE_KEY`
-   `src/lib/supabase.ts` crea y exporta el cliente `supabase` con
    `createClient`.
-   Se usa la publishable key en frontend. Nunca exponer `service_role`
    o secret key.
-   La base de datos ya tiene tablas `players`, `matches`, `teams`,
    `match_players`, `events`.
-   RLS está habilitado en todas.
-   Lectura pública (`anon` y `authenticated`) habilitada.
-   Escritura solo para `authenticated`.
-   Los usuarios autorizados se crean manualmente en Supabase Auth; no
    debe haber registro público.
-   Todos los usuarios autenticados son anotadores, con permisos
    equivalentes.
-   Pendiente confirmar que el registro público esté deshabilitado y
    crear las cuentas de los anotadores autorizados.

### Esquema existente

-   `players`: `id uuid`, `name text`, `is_active bool`, `created_at`.
-   `matches`: `id uuid`, `played_at date`, `status` (`scheduled`,
    `in_progress`, `finished`), `created_at`.
-   `teams`: `id uuid`, `match_id uuid`, `name text`, `created_at`.
-   `match_players`: `id uuid`, `match_id uuid`, `player_id uuid`,
    `team_id uuid`, `created_at`; `UNIQUE(match_id, player_id)` y FK
    compuesta que asegura que el equipo pertenece al mismo partido.
-   `events`: `id uuid`, `match_id uuid`, `team_id uuid`,
    `scorer_id uuid`, `assister_id uuid nullable`,
    `minute integer nullable`, `created_at`.
-   Todos los registros de `events` representan goles. El marcador se
    calcula contando eventos por `team_id`; no se almacena un contador
    separado.
-   La columna `minute` sigue existiendo en DB, pero el usuario decidió
    no usar minutos en la app.

### Reglas funcionales de datos

-   Se pueden registrar goles aunque los participantes todavía no estén
    asignados a equipos.
-   Goleador y asistidor deben existir en `players`, pero no es
    obligatorio que estén en `match_players`.
-   Un gol se almacena en un único evento, con goleador y asistidor
    opcional.
-   Si el goleador está asignado en `match_players`, inferir su equipo.
    Si no, pedir selección manual.
-   La asistencia puede completarse, cambiarse o quitarse después.
-   Si se elimina un evento, el marcador se recalcula automáticamente al
    volver a cargar eventos.
-   Jugadores nuevos deben poder crearse desde la gestión de jugadores;
    más adelante se puede agregar alta rápida en pantalla de partido.
-   Evitar duplicados de jugadores.

## Roles

-   Visitante: sin login, puede consultar partidos, resultados e
    historial.
-   Anotador: inicia sesión por email/contraseña, puede crear/editar
    jugadores, partidos, equipos, asignaciones y goles.
-   No existe registro público.
-   La seguridad se impone con RLS, no solo ocultando botones en React.

## Estado de implementación

### Archivos principales

-   `src/main.tsx`: React StrictMode + BrowserRouter + App.
-   `src/App.tsx`: gestiona sesión Supabase, rutas y Header.
-   `src/components/Header.tsx`: marca Fulbito y enlace Anotador.
-   `src/pages/Login.tsx`: login con `supabase.auth.signInWithPassword`.
-   `src/pages/Players.tsx`: gestión de jugadores.
-   `src/pages/Matches.tsx`: crear partido y listar historial.
-   `src/pages/MatchDetail.tsx`: preparar partido, crear dos equipos,
    cambiar nombres, asignar/mover/quitar jugadores.
-   `src/pages/MatchLive.tsx`: pantalla durante el partido.
-   `src/pages/MatchLive.css`: estilos de la pantalla durante el
    partido.
-   `src/App.css`: estilos generales.

### Funcionalidades que ya se probaron

-   Login de anotador.
-   Crear, editar y activar/desactivar jugadores.
-   Crear partido.
-   Crear dos equipos.
-   Renombrar equipos.
-   Asignar jugadores a equipos, moverlos y quitarlos.
-   Entrar a la pantalla "Durante el partido".
-   Registrar goles.
-   Calcular marcador desde eventos.
-   Registrar asistencia.
-   Editar asistencia de un gol.
-   Quitar asistencia.
-   Eliminar goles.

### Rutas

-   `/`
-   `/partidos`
-   `/jugadores`
-   `/estadisticas`
-   `/login`
-   `/anotador`
-   `/partidos/:id`
-   `/partidos/:id/durante`

La ruta `/partidos/:id/durante` usa `MatchLive`.

## Pantalla "Durante el partido"

La primera versión funcional está implementada y el usuario confirmó que
funciona.

La versión visual actual usa: - Fondo verde oscuro. - Marcador con
tarjetas separadas para local y visitante. - Formulario con selectores
desplegables para goleador y asistidor. - Selección manual del equipo si
no se puede inferir. - Tarjetas de goles recientes. - Edición de
asistencia y eliminación de gol.

El usuario dijo que visualmente está mejor que la versión HTML básica,
pero **no cree que vaya a conservar este diseño final**. Por ahora está
bien como versión provisoria.

### Diseño original preferido por el usuario

Antes de implementar la pantalla se conversó una idea que le gustó mucho
más: - Pantalla optimizada para móvil. - Marcador grande arriba, equipos
enfrentados. - Selección de goleador y asistidor mediante
**burbujas/tarjetas tocables de jugadores**, en lugar de desplegables. -
Al tocar un jugador, queda seleccionado como goleador; luego se
selecciona asistidor o "Sin asistencia". - Equipo inferido
automáticamente si el goleador está asignado; de lo contrario, elegir
equipo. - Lista de últimos goles debajo. - Cada evento permite editar
(al menos asistencia) y eliminar. - Los nombres de equipos pueden
editarse por partido desde la pantalla de detalle. El usuario remarcó
que esta idea de burbujas le gustaba mucho más que los selectores
actuales. **No olvidar esta preferencia para el próximo rediseño.**

## Preferencias de diseño

-   Paleta verde bosque oscura:
    -   fondo `#101C16`
    -   superficie `#193323`
    -   primario `#285438`
    -   acento `#70A879`
    -   texto `#F2F5F2`
    -   texto secundario `#AAB8AD`
    -   borde `#304638`
-   Puede explorar negro + verde más adelante.
-   No pulir excesivamente pantallas que todavía pueden rediseñarse.
-   No incluir imágenes de referencia a menos que el usuario las pida.

## Roadmap

1.  MVP funcional: jugadores, partidos, equipos, participantes,
    goles/asistencias, marcador, historial, login y permisos.
2.  Publicar temprano en Vercel + Supabase para probar desde el celular.
3.  MVP 1.5: rediseñar la experiencia de carga y consulta, especialmente
    "Durante el partido" con burbujas de jugadores.
4.  MVP 2: estadísticas (goleadores, asistencias, partidos jugados,
    rankings, historial/perfiles).
5.  MVP 3: armado de equipos, comparativas y funciones adicionales.

## Próximas tareas recomendadas

Antes de modificar nada: 1. Inspeccionar los archivos actuales del
repositorio. 2. Ejecutar `npm run build` para comprobar que el estado
actual compila. 3. Verificar `MatchLive.tsx` y `MatchLive.css` actuales.

Luego, seguir con mejoras incrementales. La próxima mejora visual
importante debería ser recuperar el diseño original de **burbujas de
jugadores**, no seguir refinando los selectores desplegables actuales.

También quedan pendientes: - Completar la edición de evento para cambiar
goleador/equipo, si el usuario lo desea. - Corregir en `MatchDetail` el
caso de jugadores desactivados que ya están asignados: actualmente la
consulta de jugadores activos puede hacer que aparezcan como "Jugador no
disponible". - Implementar y probar actualización entre dispositivos en
vivo (por ejemplo, Supabase Realtime), si resulta necesaria. - Revisar
configuración de Auth y cuentas autorizadas. - Crear repositorio GitHub
y conectarlo a Vercel para deploy automático.

## Instrucción inicial sugerida para Codex

"Leé completo el archivo `FULBITO_CONTEXT.md` y explorá el proyecto
actual. No modifiques nada todavía. Compará el contexto con los archivos
existentes, ejecutá `npm run build` y devolveme un resumen breve del
estado real, cualquier diferencia con el documento y el próximo paso
recomendado. Respondé en español rioplatense y usá indentación de 4
espacios."
