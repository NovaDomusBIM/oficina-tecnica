import React, { useState, useMemo, useEffect } from 'react'
import { Layout, PageWrap, Topbar, Card, Select } from '../../components'
import { useProdStore } from '../../store/useProdStore'
import { useStore } from '../../store/useStore'
import { FileText, Layers, Printer, TrendingUp, CalendarClock, Search, User, Filter } from 'lucide-react'

// Ícono + color por tipo de evento
const ACT_ICONO = {
  plano:     { Icon: FileText,     color: '#3d657b', label: 'Plano' },
  revision:  { Icon: Layers,       color: 'var(--nd-ok)', label: 'Revisión' },
  impresion: { Icon: Printer,      color: '#60a2ca', label: 'Impresión' },
  avance:    { Icon: TrendingUp,   color: 'var(--nd-amber-ink)', label: 'Avance' },
  tarea:     { Icon: CalendarClock, color: '#3d657b', label: 'Tarea' },
}
const ACT_VERBO = {
  crear: 'Creó', editar: 'Editó', borrar: 'Borró',
  emitir: 'Emitió', avance: 'Avance', completar: 'Completó',
}
const COLOR_ACCION = {
  crear: 'var(--nd-ok)', editar: '#3d657b', borrar: '#dc2626',
  emitir: 'var(--nd-ok)', avance: '#ff6e42', completar: 'var(--nd-ok)',
}

function fechaHora(ts) {
  if (!ts) return { fecha: '', hora: '', dia: '' }
  const d = new Date(ts)
  if (isNaN(d)) return { fecha: '', hora: '', dia: '' }
  return {
    dia: d.toLocaleDateString('es-AR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }),
    hora: d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }),
  }
}

export function ProdActividad() {
  const { usuarioActual, proyectos } = useStore()
  const { actividad, revisiones, impresiones, planos, initProd } = useProdStore()

  // Obra elegida: compartida entre las pantallas de Producción
  const proyectoId = useProdStore(s => s.proyectoId)
  const setProyectoId = useProdStore(s => s.setProyectoId)
  const [fTipo, setFTipo]     = useState('TODOS')
  const [fAccion, setFAccion] = useState('TODOS')
  const [fUsuario, setFUsuario] = useState('TODOS')
  const [busqueda, setBusqueda] = useState('')

  useEffect(() => { initProd() }, [])

  // Eventos del audit trail real
  const eventos = useMemo(() => {
    const log = actividad
      .filter(a => !a.proyectoId || a.proyectoId === proyectoId)
      .map(a => ({
        tipo: a.entidad, accion: a.accion, ts: a.creadoEl || 0,
        texto: a.texto || '', usuario: a.usuario || 'desconocido', refId: a.refId || '',
      }))

    // Fallback para proyectos pre-V6.9 (sin log): reconstruye revs + impresiones
    if (log.length === 0) {
      const planosById = {}
      planos.filter(p => p.proyectoId === proyectoId).forEach(p => { planosById[p.id] = p })
      const revs = revisiones.filter(r => planosById[r.planoId]).map(r => ({
        tipo: 'revision', accion: 'emitir', ts: r.creadoEl || 0,
        texto: `Rev ${r.rev} · ${planosById[r.planoId]?.titulo || r.planoId}`, usuario: '—', refId: r.planoId,
      }))
      const imps = impresiones.filter(i => planosById[i.planoId] || i.proyectoId === proyectoId).map(i => ({
        tipo: 'impresion', accion: 'crear', ts: i.creadoEl || 0,
        texto: `Impresión ${i.registro || ''} · ${i.titulo || i.planoId}`, usuario: '—', refId: i.planoId,
      }))
      return [...revs, ...imps]
    }
    return log
  }, [actividad, revisiones, impresiones, planos, proyectoId])

  // Lista de usuarios presentes en el log (para el filtro)
  const usuariosLog = useMemo(() => {
    const set = new Set(eventos.map(e => e.usuario).filter(u => u && u !== '—'))
    return [...set].sort()
  }, [eventos])

  // Aplicar filtros + búsqueda + orden descendente
  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return eventos
      .filter(e => fTipo === 'TODOS' || e.tipo === fTipo)
      .filter(e => fAccion === 'TODOS' || e.accion === fAccion)
      .filter(e => fUsuario === 'TODOS' || e.usuario === fUsuario)
      .filter(e => !q || e.texto.toLowerCase().includes(q) || e.usuario.toLowerCase().includes(q))
      .sort((a, b) => b.ts - a.ts)
  }, [eventos, fTipo, fAccion, fUsuario, busqueda])

  // Agrupar por día
  const porDia = useMemo(() => {
    const grupos = []
    let actual = null
    filtrados.forEach(e => {
      const { dia } = fechaHora(e.ts)
      if (!actual || actual.dia !== dia) { actual = { dia, items: [] }; grupos.push(actual) }
      actual.items.push(e)
    })
    return grupos
  }, [filtrados])

  const inputStyle = { height: 34, padding: '0 10px', border: '0.5px solid var(--nd-border2)', borderRadius: 3, fontSize: 13, background: '#fff', boxSizing: 'border-box' }

  return (
    <Layout><PageWrap>
      <Topbar title="Actividad" subtitle="Historial completo de cambios — quién, qué y cuándo">
        <Select value={proyectoId} onChange={e => setProyectoId(e.target.value)} style={{ marginBottom: 0 }}>
          {proyectos.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
        </Select>
      </Topbar>

      {/* Filtros */}
      <Card style={{ padding: '14px 16px', marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <Filter size={15} color="var(--nd-ink-3)" />
        <select value={fTipo} onChange={e => setFTipo(e.target.value)} style={inputStyle}>
          <option value="TODOS">Todos los tipos</option>
          <option value="plano">Planos</option>
          <option value="revision">Revisiones</option>
          <option value="impresion">Impresiones</option>
          <option value="avance">Avance</option>
          <option value="tarea">Tareas</option>
        </select>
        <select value={fAccion} onChange={e => setFAccion(e.target.value)} style={inputStyle}>
          <option value="TODOS">Todas las acciones</option>
          <option value="crear">Creó</option>
          <option value="editar">Editó</option>
          <option value="borrar">Borró</option>
          <option value="emitir">Emitió</option>
          <option value="avance">Avance</option>
          <option value="completar">Completó</option>
        </select>
        <select value={fUsuario} onChange={e => setFUsuario(e.target.value)} style={inputStyle}>
          <option value="TODOS">Todos los usuarios</option>
          {usuariosLog.map(u => <option key={u} value={u}>{u}</option>)}
        </select>
        <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
          <Search size={14} color="var(--nd-ink-4)" style={{ position: 'absolute', left: 10, top: 10 }} />
          <input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder="Buscar en la actividad…"
            style={{ ...inputStyle, width: '100%', paddingLeft: 30 }} />
        </div>
        <span style={{ fontSize: 12, color: 'var(--nd-ink-3)' }}>{filtrados.length} evento{filtrados.length === 1 ? '' : 's'}</span>
      </Card>

      {porDia.length === 0 ? (
        <Card style={{ padding: '40px 20px', textAlign: 'center' }}>
          <p style={{ fontSize: 13, color: 'var(--nd-ink-4)' }}>Sin actividad para los filtros seleccionados.</p>
        </Card>
      ) : (
        porDia.map((grupo, gi) => (
          <div key={gi} style={{ marginBottom: 20 }}>
            <p style={{ fontFamily: 'var(--font-title)', fontSize: 12, fontWeight: 700, color: 'var(--nd-mid)', textTransform: 'capitalize', margin: '0 0 8px 4px' }}>{grupo.dia}</p>
            <Card style={{ padding: '4px 0' }}>
              {grupo.items.map((e, i) => {
                const ic = ACT_ICONO[e.tipo] || ACT_ICONO.plano
                const Icon = ic.Icon
                const esBorrar = e.accion === 'borrar'
                const { hora } = fechaHora(e.ts)
                return (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 16px', borderTop: i ? '0.5px solid var(--nd-border)' : 'none', background: i % 2 ? 'rgba(28,38,40,0.045)' : 'transparent' }}>
                    <div style={{ width: 34, height: 34, borderRadius: 4, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: `${ic.color}1a` }}>
                      <Icon size={16} color={esBorrar ? 'var(--nd-danger-ink)' : ic.color} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, color: 'var(--nd-black)', lineHeight: 1.35 }}>{e.texto}</div>
                      <div style={{ fontSize: 11, color: 'var(--nd-ink-3)', display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <span style={{ fontWeight: 600, color: COLOR_ACCION[e.accion] || '#999' }}>{ACT_VERBO[e.accion] || e.accion}</span>
                        <span style={{ color: 'var(--nd-ink-4)' }}>·</span>
                        <span style={{ padding: '1px 7px', borderRadius: 4, background: `${ic.color}14`, color: ic.color, fontWeight: 600, fontSize: 10 }}>{ic.label}</span>
                        {e.usuario && e.usuario !== '—' && (<>
                          <span style={{ color: 'var(--nd-ink-4)' }}>·</span>
                          <User size={11} color="var(--nd-ink-4)" /><span>{e.usuario}</span>
                        </>)}
                      </div>
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--nd-ink-4)', flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>{hora}</span>
                  </div>
                )
              })}
            </Card>
          </div>
        ))
      )}
    </PageWrap></Layout>
  )
}
