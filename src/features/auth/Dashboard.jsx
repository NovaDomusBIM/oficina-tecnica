import React, { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../../store/useStore'
import { Layout, PageWrap, Topbar, Kpi, Grid, Card, CardTitle, Btn, Avatar, DiscBadge, Chip, Segmented, Ranking, IconBtn, EmptyState, Sel } from '../../components'
import { StackedBarChart, DiscLegend } from '../../components/charts'
import { calcularHHm2, calcularOcupacion, formatTimer, agruparHHporFechaYDisc, hoy, fechaLocal, fmtFecha, num1 } from '../../utils'
import { Trash2, RefreshCw, Square, Play, Clock } from 'lucide-react'
import { FASES } from '../../data/mock'

function TimerBanner() {
  const { timerActivo, timerInicio, timerProyectoId, timerDisciplinaId, timerArea, timerFase, proyectos, disciplinas, stopTimer, cambiarTarea, areas } = useStore()
  const [elapsed, setElapsed] = useState(0)
  const [cambiando, setCambiando] = useState(false)
  const [form, setForm] = useState({ proyectoId: '', disciplinaId: '', area: '', fase: '' })
  const navigate = useNavigate()
  useEffect(() => {
    if (!timerActivo) { setElapsed(0); return }
    setElapsed(Date.now() - timerInicio)
    const id = setInterval(() => setElapsed(Date.now() - timerInicio), 1000)
    return () => clearInterval(id)
  }, [timerActivo, timerInicio])
  const proy = proyectos.find(p => p.id === timerProyectoId)
  const disc = disciplinas.find(d => d.id === timerDisciplinaId)
  const discSel = disciplinas.find(d => d.id === form.disciplinaId)
  const reqArea = discSel?.requiereArea !== false
  const canCambiar = form.proyectoId && form.disciplinaId && form.fase && (!reqArea || form.area)
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const activos = proyectos.filter(p => p.estado === 'activo')
  const caja = { background: 'var(--nd-dark)', color: '#fff', borderRadius: 'var(--r-3)', marginBottom: 16 }
  const selOscuro = { background: '#2a383b', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }

  if (!timerActivo) return (
    <div style={{ ...caja, padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.7)', display: 'flex', alignItems: 'center', gap: 8 }}><Clock size={15}/>No hay un timer corriendo.</span>
      <Btn variant="amber" onClick={() => navigate('/timer')}><Play size={13}/>Iniciar timer</Btn>
    </div>
  )
  return (
    <div style={caja}>
      <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
          <span title="Timer corriendo" style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--nd-amber)', animation: 'pulse 2s infinite', flexShrink: 0 }}/>
          <div style={{ minWidth: 0 }}>
            <p style={{ fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-title)' }}>{proy?.codigo} · {proy?.nombre}</p>
            <p style={{ fontSize: 12, marginTop: 2, color: 'rgba(255,255,255,0.7)' }}>
              <span style={{ borderLeft: `3px solid ${disc?.color || 'var(--nd-light)'}`, paddingLeft: 6, color: '#fff', fontWeight: 600 }}>{disc?.codigo || 'Sin disciplina'}</span>
              {timerArea && ` · ${timerArea}`}{timerFase && ` · ${timerFase}`}
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 26, fontWeight: 700, fontFamily: 'var(--font-title)', fontVariantNumeric: 'tabular-nums', marginRight: 6 }}>{formatTimer(elapsed)}</span>
          <Btn variant="ghost" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }} onClick={() => setCambiando(c => !c)} aria-expanded={cambiando}><RefreshCw size={13}/>Cambiar tarea</Btn>
          <Btn variant="amber" onClick={stopTimer}><Square size={12}/>Detener</Btn>
        </div>
      </div>
      {cambiando && (
        <div style={{ padding: '12px 16px 14px', borderTop: '0.5px solid rgba(255,255,255,0.16)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <Sel label="Proyecto" value={form.proyectoId} onChange={e => set('proyectoId', e.target.value)} style={selOscuro}>
            <option value="">Proyecto…</option>{activos.map(o => <option key={o.id} value={o.id}>{o.codigo} · {o.nombre}</option>)}
          </Sel>
          <Sel label="Disciplina" value={form.disciplinaId} onChange={e => set('disciplinaId', e.target.value)} style={selOscuro}>
            <option value="">Disciplina…</option>{disciplinas.map(o => <option key={o.id} value={o.id}>{o.codigo}</option>)}
          </Sel>
          {reqArea && <Sel label="Área" value={form.area} onChange={e => set('area', e.target.value)} style={selOscuro}>
            <option value="">Área…</option>{areas.map(a => <option key={a} value={a}>{a}</option>)}
          </Sel>}
          <Sel label="Fase" value={form.fase} onChange={e => set('fase', e.target.value)} style={selOscuro}>
            <option value="">Fase…</option>{FASES.map(f => <option key={f} value={f}>{f}</option>)}
          </Sel>
          <Btn variant="amber" disabled={!canCambiar} onClick={() => { if (canCambiar) { cambiarTarea(form.proyectoId, form.disciplinaId, reqArea ? form.area : null, form.fase); setCambiando(false) } }}>Confirmar cambio</Btn>
          <span style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.6)' }}>Guarda lo corrido hasta ahora y arranca la tarea nueva.</span>
        </div>
      )}
    </div>
  )
}

export function Dashboard() {
  const { usuarioActual, registros, proyectos, disciplinas, usuarios, tiempoLibre, eliminarRegistro, confirmar } = useStore()
  const isAdmin = usuarioActual?.rol === 'admin'
  const [modoGraf, setModoGraf] = useState('semana')
  const [filtroProy, setFiltroProy] = useState('todos')
  const [reparto, setReparto] = useState('mes')
  const navigate = useNavigate()

  const d = useMemo(() => {
    const mis = isAdmin ? registros : registros.filter(r => r.usuarioId === usuarioActual?.id)
    const regs = filtroProy === 'todos' ? mis : mis.filter(r => r.proyectoId === filtroProy)
    const h = hoy(), ahora = new Date()
    const sem = fechaLocal(new Date(Date.now() - 6 * 86400000))   // hoy + 6 días atrás = 7 días
    const mes = h.slice(0, 7)
    const prev = new Date(ahora.getFullYear(), ahora.getMonth() - 1, 1)
    const mesAnt = fechaLocal(prev).slice(0, 7)
    const diaAnt = `${mesAnt}-${h.slice(8, 10)}`   // mismo día del mes anterior, para comparar parejo
    const suma = (l) => l.reduce((a, r) => a + (+r.horas || 0), 0)
    const delMes = regs.filter(r => (r.fecha || '').startsWith(mes))
    const hhMes = suma(delMes)
    const hhMesAnt = suma(regs.filter(r => (r.fecha || '').startsWith(mesAnt) && r.fecha <= diaAnt))
    const base = reparto === 'mes' ? delMes : regs
    const porDisc = disciplinas.map(x => ({ label: x.codigo, title: x.nombre, color: x.color || '#7F8C8D', valor: suma(base.filter(r => r.disciplinaId === x.id)) }))
      .filter(x => x.valor > 0).sort((a, b) => b.valor - a.valor)
    // Ocupación del mes: horas cargadas / horas disponibles (días hábiles menos feriados y ausencias)
    const quienes = isAdmin ? usuarios.filter(u => u.rol !== 'visor' && registros.some(r => r.usuarioId === u.id)) : usuarios.filter(u => u.id === usuarioActual?.id)
    let disp = 0, real = 0
    quienes.forEach(u => { try { const o = calcularOcupacion(registros, u, tiempoLibre, `${mes}-01`, h); disp += o.hhDisp; real += o.hhReales } catch (e) { /* horario incompleto */ } })
    return {
      regs, hhHoy: suma(regs.filter(r => r.fecha === h)), hhSemana: suma(regs.filter(r => r.fecha >= sem)), hhMes, hhMesAnt,
      porDisc, ocupacion: disp > 0 ? Math.round(real / disp * 100) : null, disp, real,
      graf: agruparHHporFechaYDisc(regs, disciplinas, modoGraf), ultimos: regs.slice(0, 8),
    }
  }, [registros, proyectos, disciplinas, usuarios, tiempoLibre, usuarioActual, isAdmin, filtroProy, modoGraf, reparto])

  const proySel = filtroProy === 'todos' ? null : proyectos.find(p => p.id === filtroProy)
  const hhm2 = useMemo(() => proySel ? calcularHHm2(registros, proyectos, disciplinas)[proySel.id]?.hhm2Bruto : null, [proySel, registros, proyectos, disciplinas])
  const discMap = useMemo(() => Object.fromEntries(disciplinas.map(x => [x.id, x])), [disciplinas])
  const proyMap = useMemo(() => Object.fromEntries(proyectos.map(p => [p.id, `${p.codigo} · ${p.nombre}`])), [proyectos])
  const userMap = useMemo(() => Object.fromEntries(usuarios.map(u => [u.id, u])), [usuarios])
  const dif = d.hhMesAnt > 0 ? Math.round((d.hhMes - d.hhMesAnt) / d.hhMesAnt * 100) : null
  const fechaLarga = new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
  const mesNombre = new Date().toLocaleDateString('es-AR', { month: 'long' })

  const borrar = async (r) => {
    const ok = await confirmar({ titulo: 'Eliminar registro', peligro: true, textoOk: 'Eliminar', mensaje: `Se va a borrar el registro de ${r.horas} h del ${fmtFecha(r.fecha)}. Esta acción no se puede deshacer.` })
    if (ok) eliminarRegistro(r.id)
  }

  return (
    <Layout><PageWrap>
      <Topbar title="Resumen de horas" subtitle={`${isAdmin ? 'Todo el equipo' : 'Mis horas'} · ${fechaLarga}`}/>
      <TimerBanner/>

      <div style={{ display: 'flex', gap: 6, marginBottom: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span className="nd-card-title" style={{ marginBottom: 0, marginRight: 4 }}>Obra</span>
        <Chip active={filtroProy === 'todos'} onClick={() => setFiltroProy('todos')}>Todas</Chip>
        {proyectos.map(p => <Chip key={p.id} active={filtroProy === p.id} onClick={() => setFiltroProy(p.id)}>{p.codigo} · {p.nombre}</Chip>)}
      </div>

      <Grid cols={4} style={{ marginBottom: 12 }}>
        <Kpi label="Hoy" value={num1(d.hhHoy)} unit="h" sub={isAdmin ? 'Todo el equipo' : 'Mis horas'}/>
        <Kpi label="Últimos 7 días" value={num1(d.hhSemana)} unit="h" sub="Incluye hoy"/>
        <Kpi label={`Mes de ${mesNombre}`} value={num1(d.hhMes)} unit="h"
          sub={dif == null ? 'Sin horas el mes pasado para comparar' : `${dif >= 0 ? '+' : ''}${dif}% contra el mes pasado a esta altura`}/>
        {proySel
          ? <Kpi label="HH/m² bruto" value={hhm2 || '—'} sub={`${proySel.codigo} · ${(proySel.m2Bruto || 0).toLocaleString('es-AR')} m² · acumulado`}/>
          : <Kpi label="Ocupación del mes" value={d.ocupacion ?? '—'} unit={d.ocupacion != null ? '%' : ''} sub={d.disp > 0 ? `${num1(d.real)} h cargadas de ${num1(d.disp)} h disponibles` : 'Sin horario cargado'}
              title="Horas cargadas sobre horas disponibles (días hábiles del mes hasta hoy, menos feriados y ausencias). No depende del filtro de obra."/>}
      </Grid>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,3fr) minmax(0,2fr)', gap: 12, marginBottom: 12 }}>
        <Card>
          <CardTitle right={<Segmented label="Agrupar por" value={modoGraf} onChange={setModoGraf} options={[['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']]}/>}>Horas por disciplina</CardTitle>
          <StackedBarChart data={d.graf} disciplinas={disciplinas} height={220}/>
          <DiscLegend disciplinas={disciplinas} registros={d.regs}/>
        </Card>
        <Card>
          <CardTitle right={<Segmented label="Período" value={reparto} onChange={setReparto} options={[['mes', 'Este mes'], ['todo', 'Acumulado']]}/>}>Reparto por disciplina</CardTitle>
          <Ranking filas={d.porDisc} vacio={reparto === 'mes' ? 'Todavía no hay horas cargadas este mes.' : 'Sin horas cargadas.'}/>
        </Card>
      </div>

      <Card style={{ padding: 0 }}>
        <div style={{ padding: '14px 20px 0' }}><CardTitle right={<Btn variant="ghost" size="sm" onClick={() => navigate('/historial')}>Ver historial</Btn>}>Últimos registros</CardTitle></div>
        {d.ultimos.length === 0 ? <EmptyState icon={Clock} hint="Iniciá el timer o cargá horas a mano desde Timer.">Todavía no hay registros.</EmptyState> : (
          <table className="nd-table">
            <thead><tr>
              {isAdmin && <th style={{ paddingLeft: 20 }}>Persona</th>}
              <th style={isAdmin ? undefined : { paddingLeft: 20 }}>Obra</th><th>Disciplina</th><th>Área</th><th>Nota</th><th>Fecha</th><th className="num">Horas</th>
              {isAdmin && <th style={{ width: 44 }}/>}
            </tr></thead>
            <tbody>
              {d.ultimos.map(r => {
                const user = userMap[r.usuarioId]
                return (
                  <tr key={r.id}>
                    {isAdmin && <td style={{ paddingLeft: 20 }}><span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><Avatar iniciales={user?.iniciales} color={user?.color} size={20}/>{user?.nombre || '—'}</span></td>}
                    <td style={isAdmin ? undefined : { paddingLeft: 20 }}>{proyMap[r.proyectoId] || '—'}</td>
                    <td><DiscBadge disc={discMap[r.disciplinaId]}/></td>
                    <td className="dim">{r.area || '—'}</td>
                    <td className="dim" style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.nota || ''}</td>
                    <td className="dim">{fmtFecha(r.fecha)}</td>
                    <td className="num" style={{ fontWeight: 600 }}>{(+r.horas || 0).toFixed(2)}</td>
                    {isAdmin && <td className="acc" style={{ paddingRight: 12 }}><IconBtn icon={Trash2} title="Eliminar registro" danger onClick={() => borrar(r)}/></td>}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>
    </PageWrap></Layout>
  )
}
