import React, { useMemo, useState } from 'react'
import { useStore } from '../../store/useStore'
import { Layout, PageWrap, Topbar, Card, DiscBadge, Btn, Modal, ModalActions, Select, Input, Avatar, SearchInput, Segmented, Sel, IconBtn, EmptyState } from '../../components'
import { fmtFecha } from '../../utils'
import { FASES } from '../../data/mock'
import { Edit2, Trash2, ChevronDown, ChevronRight, List } from 'lucide-react'

// Normaliza horaInicio/horaFin a "HH:MM". Los registros del timer las guardan como
// timestamp numérico (Date.now()); los manuales como string "HH:MM" o vacío.
function aHHMM(v) {
  if (v === undefined || v === null || v === '') return ''
  const hhmm = (d) => isNaN(d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (typeof v === 'number') return hhmm(new Date(v))
  if (typeof v === 'string') {
    if (/^\d{1,2}:\d{2}$/.test(v)) return v
    const n = Number(v)
    if (!isNaN(n) && v.length > 5) return hhmm(new Date(n))
    return v
  }
  return ''
}
const horasDeRango = (ini, fin) => {
  const [hi, mi] = ini.split(':').map(Number), [hf, mf] = fin.split(':').map(Number)
  return parseFloat(((hf + mf / 60) - (hi + mi / 60)).toFixed(2))
}
const diaSemana = (f) => new Date(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)).toLocaleDateString('es-AR', { weekday: 'long' })

export function Historial() {
  const { usuarioActual, registros, proyectos, disciplinas, areas, usuarios, editarRegistro, eliminarRegistro, confirmar } = useStore()
  const isAdmin = usuarioActual?.rol === 'admin'
  const [editando, setEditando] = useState(null)
  const [filtroUser, setFiltroUser] = useState('')
  const [filtroProy, setFiltroProy] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [agrupar, setAgrupar] = useState('dia')
  const [expandidos, setExpandidos] = useState({})
  const [limite, setLimite] = useState(40)   // días (o filas) visibles; el resto se pide con "Ver más"

  // Los mapas van ANTES del filtro: el buscador los usa (declararlos después dejaba la pantalla en blanco al escribir).
  const discMap = useMemo(() => Object.fromEntries(disciplinas.map(d => [d.id, d])), [disciplinas])
  const proyMap = useMemo(() => Object.fromEntries(proyectos.map(p => [p.id, `${p.codigo} · ${p.nombre}`])), [proyectos])
  const userMap = useMemo(() => Object.fromEntries(usuarios.map(u => [u.id, u])), [usuarios])

  const { filtrados, dias, porDia, total } = useMemo(() => {
    const q = busqueda.toLowerCase().trim()
    const base = isAdmin ? registros : registros.filter(r => r.usuarioId === usuarioActual?.id)
    const filtrados = base
      .filter(r => (!filtroUser || r.usuarioId === filtroUser) && (!filtroProy || r.proyectoId === filtroProy))
      .filter(r => !q || [discMap[r.disciplinaId]?.codigo, discMap[r.disciplinaId]?.nombre, proyMap[r.proyectoId], r.area, r.fase, r.nota, userMap[r.usuarioId]?.nombre]
        .some(t => (t || '').toLowerCase().includes(q)))
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''))
    const porDia = {}
    filtrados.forEach(r => { (porDia[r.fecha] = porDia[r.fecha] || []).push(r) })
    return { filtrados, porDia, dias: Object.keys(porDia).sort((a, b) => b.localeCompare(a)), total: filtrados.reduce((a, r) => a + (+r.horas || 0), 0) }
  }, [registros, isAdmin, usuarioActual, filtroUser, filtroProy, busqueda, discMap, proyMap, userMap])

  const borrar = async (r) => {
    const ok = await confirmar({ titulo: 'Eliminar registro', peligro: true, textoOk: 'Eliminar', mensaje: `Se va a borrar el registro de ${r.horas} h del ${fmtFecha(r.fecha)}. Esta acción no se puede deshacer.` })
    if (ok) eliminarRegistro(r.id)
  }
  const abrirEdicion = (r) => {
    const ini = aHHMM(r.horaInicio), fin = aHHMM(r.horaFin)
    setEditando({ ...r, horaInicio: ini, horaFin: fin, _ini0: ini, _fin0: fin, _rawIni: r.horaInicio ?? null, _rawFin: r.horaFin ?? null })
  }
  const guardar = () => {
    const { _ini0, _fin0, _rawIni, _rawFin, ...reg } = editando
    const cambioRango = reg.horaInicio !== _ini0 || reg.horaFin !== _fin0
    if (cambioRango && reg.horaInicio && reg.horaFin) {
      reg.horas = horasDeRango(reg.horaInicio, reg.horaFin)
    } else if (!cambioRango) {
      // No se tocó el horario: se respetan las horas guardadas (el timer ya les descontó el
      // almuerzo) y el inicio/fin original. Antes, editar cualquier campo recalculaba fin − inicio.
      reg.horaInicio = _rawIni; reg.horaFin = _rawFin
    }
    if (isNaN(reg.horas) || reg.horas <= 0) return
    editarRegistro(reg.id, reg)
    setEditando(null)
  }
  const ed = (k, v) => setEditando(x => ({ ...x, [k]: v }))
  const rangoCambiado = editando && (editando.horaInicio !== editando._ini0 || editando.horaFin !== editando._fin0)
  const horasCalc = editando && rangoCambiado && editando.horaInicio && editando.horaFin ? horasDeRango(editando.horaInicio, editando.horaFin) : null

  const Tabla = ({ regs, conFecha }) => (
    <table className="nd-table">
      <thead><tr>
        {isAdmin && <th style={{ paddingLeft: 20 }}>Persona</th>}
        <th style={isAdmin ? undefined : { paddingLeft: 20 }}>Obra</th><th>Disciplina</th><th>Área</th><th>Fase</th>
        {conFecha && <th>Fecha</th>}<th>Nota</th><th className="num">Horas</th>
        {isAdmin && <th style={{ width: 64 }}/>}
      </tr></thead>
      <tbody>
        {regs.map(r => {
          const user = userMap[r.usuarioId]
          return (
            <tr key={r.id}>
              {isAdmin && <td style={{ paddingLeft: 20 }}><span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Avatar iniciales={user?.iniciales} color={user?.color} size={20}/>{user?.nombre || '—'}</span></td>}
              <td style={isAdmin ? undefined : { paddingLeft: 20 }}>{proyMap[r.proyectoId] || '—'}</td>
              <td><DiscBadge disc={discMap[r.disciplinaId]}/></td>
              <td className="dim">{r.area || '—'}</td>
              <td className="dim">{r.fase || '—'}</td>
              {conFecha && <td className="dim">{fmtFecha(r.fecha)}</td>}
              <td className="dim" style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={r.nota || undefined}>{r.nota || ''}</td>
              <td className="num" style={{ fontWeight: 600 }}>{(+r.horas || 0).toFixed(2)}</td>
              {isAdmin && <td className="acc" style={{ paddingRight: 12 }}>
                <IconBtn icon={Edit2} title="Editar registro" onClick={() => abrirEdicion(r)}/>
                <IconBtn icon={Trash2} title="Eliminar registro" danger onClick={() => borrar(r)}/>
              </td>}
            </tr>
          )
        })}
      </tbody>
    </table>
  )

  return (
    <Layout><PageWrap>
      <Topbar title="Historial" subtitle={`${filtrados.length} registros · ${total.toFixed(1)} h${dias.length ? ` · ${dias.length} días` : ''}`}/>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchInput value={busqueda} onChange={setBusqueda} placeholder="Buscar por disciplina, obra, nota, área…" style={{ flex: 1, minWidth: 220 }}/>
        {isAdmin && <Sel label="Persona" value={filtroUser} onChange={e => setFiltroUser(e.target.value)}>
          <option value="">Todas las personas</option>
          {usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
        </Sel>}
        <Sel label="Obra" value={filtroProy} onChange={e => setFiltroProy(e.target.value)}>
          <option value="">Todas las obras</option>
          {proyectos.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
        </Sel>
        <Segmented label="Vista" value={agrupar} onChange={setAgrupar} options={[['dia', 'Por día'], ['ninguno', 'Lista']]}/>
      </div>

      {filtrados.length === 0 ? <Card><EmptyState icon={List} hint={busqueda || filtroUser || filtroProy ? 'Probá con otro filtro.' : undefined}>Sin registros.</EmptyState></Card>
      : agrupar === 'dia' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {dias.slice(0, limite).map(dia => {
            const regs = porDia[dia]
            const totalDia = regs.reduce((a, r) => a + (+r.horas || 0), 0)
            const exp = expandidos[dia] !== false   // por defecto expandido
            return (
              <Card key={dia} style={{ padding: 0, overflow: 'hidden' }}>
                <button onClick={() => setExpandidos(e => ({ ...e, [dia]: !exp }))} aria-expanded={exp}
                  style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '10px 16px', background: 'var(--nd-bg)', border: 'none', borderBottom: exp ? '0.5px solid var(--nd-border)' : 'none', textAlign: 'left' }}>
                  {exp ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}
                  <span style={{ fontFamily: 'var(--font-title)', fontWeight: 700, fontSize: 13.5 }}>{fmtFecha(dia)}</span>
                  <span style={{ fontSize: 12, color: 'var(--nd-ink-3)', textTransform: 'capitalize' }}>{dia ? diaSemana(dia) : ''}</span>
                  <span style={{ fontSize: 12, color: 'var(--nd-ink-3)' }}>· {regs.length} registro{regs.length !== 1 ? 's' : ''}</span>
                  <span style={{ marginLeft: 'auto', fontFamily: 'var(--font-title)', fontWeight: 700, fontSize: 14 }}>{totalDia.toFixed(1)} h</span>
                </button>
                {exp && <Tabla regs={regs}/>}
              </Card>
            )
          })}
          {dias.length > limite && <Btn variant="secondary" onClick={() => setLimite(l => l + 60)} style={{ alignSelf: 'center' }}>Ver más días ({dias.length - limite} restantes)</Btn>}
        </div>
      ) : (
        <Card style={{ padding: 0 }}>
          <Tabla regs={filtrados.slice(0, limite * 5)} conFecha/>
          {filtrados.length > limite * 5 && <div style={{ padding: 12, textAlign: 'center' }}><Btn variant="secondary" onClick={() => setLimite(l => l + 60)}>Ver más ({filtrados.length - limite * 5} restantes)</Btn></div>}
        </Card>
      )}

      {editando && (
        <Modal title="Editar registro" onClose={() => setEditando(null)}>
          {isAdmin && (
            <Select label="Persona" value={editando.usuarioId} onChange={e => ed('usuarioId', e.target.value)}>
              {usuarios.map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}
            </Select>
          )}
          <Select label="Obra" value={editando.proyectoId} onChange={e => ed('proyectoId', e.target.value)}>
            {proyectos.map(p => <option key={p.id} value={p.id}>{p.codigo} · {p.nombre}</option>)}
          </Select>
          <Select label="Disciplina" value={editando.disciplinaId} onChange={e => ed('disciplinaId', e.target.value)}>
            {!discMap[editando.disciplinaId] && <option value={editando.disciplinaId || ''}>— Sin disciplina —</option>}
            {disciplinas.map(d => <option key={d.id} value={d.id}>{d.codigo} — {d.nombre}</option>)}
          </Select>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 12px' }}>
            <Select label="Área (opcional)" value={editando.area || ''} onChange={e => ed('area', e.target.value || null)}>
              <option value="">Sin área</option>
              {areas.map(a => <option key={a} value={a}>{a}</option>)}
            </Select>
            <Select label="Fase" value={editando.fase} onChange={e => ed('fase', e.target.value)}>
              {FASES.map(x => <option key={x} value={x}>{x}</option>)}
            </Select>
          </div>
          <Input label="Fecha" type="date" value={editando.fecha} onChange={e => ed('fecha', e.target.value)}/>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0 12px' }}>
            <Input label="Inicio (opcional)" type="time" value={editando.horaInicio || ''} onChange={e => ed('horaInicio', e.target.value)}/>
            <Input label="Fin (opcional)" type="time" value={editando.horaFin || ''} onChange={e => ed('horaFin', e.target.value)}/>
            <Input label="Horas" type="number" step="0.25" min="0" value={horasCalc ?? editando.horas} disabled={horasCalc != null}
              onChange={e => ed('horas', parseFloat(e.target.value))}/>
          </div>
          <p className="nd-hint" style={{ marginTop: -4, marginBottom: 12 }}>
            {horasCalc != null ? `Cambiaste el horario: las horas pasan a ser fin − inicio (${horasCalc} h, sin descontar almuerzo).`
              : 'Si no tocás el horario, se guardan las horas que figuran acá (el timer ya descontó el almuerzo).'}
          </p>
          <Input label="Nota (opcional)" placeholder="Descripción de la tarea…" value={editando.nota || ''} onChange={e => ed('nota', e.target.value || null)}/>
          <ModalActions>
            <Btn variant="secondary" onClick={() => setEditando(null)}>Cancelar</Btn>
            <Btn onClick={guardar}>Guardar</Btn>
          </ModalActions>
        </Modal>
      )}
    </PageWrap></Layout>
  )
}
